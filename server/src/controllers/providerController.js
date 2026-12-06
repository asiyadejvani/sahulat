/**
 * Provider onboarding (provider side) and verification (admin side).
 */
import { ProviderProfile, Service, User } from '../models/index.js';
import { AREAS, ROLES, VERIFICATION_STATUS, NOTIFICATION_TYPES } from '../constants/index.js';
import { uploadFile } from '../config/cloudinary.js';
import { notify } from '../services/notificationService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/** Multipart forms send arrays as text: accept '["DHA","Clifton"]' or 'DHA,Clifton'. */
function parseAreas(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    /* not JSON, fall through to comma split */
  }
  return String(value).split(',').map((a) => a.trim()).filter(Boolean);
}

/**
 * POST /api/providers/apply   (Provider only, multipart/form-data)
 * Fields: serviceId, areasServed, experienceYears, bio
 * Files:  cnic (required on first application), certificate (optional)
 * Re-applying after a rejection replaces documents and resets status to Pending.
 */
export const applyAsProvider = asyncHandler(async (req, res) => {
  const { serviceId, experienceYears, bio } = req.body;
  const areasServed = parseAreas(req.body.areasServed);

  const service = await Service.findById(serviceId);
  if (!service) throw new AppError('Please choose a valid service', 400);
  if (!areasServed.length || areasServed.some((a) => !AREAS.includes(a))) {
    throw new AppError(`areasServed must be from: ${AREAS.join(', ')}`, 400);
  }

  let profile = await ProviderProfile.findOne({ user: req.user._id });
  const files = req.files || {};
  const hasCnic = files.cnic?.[0] || profile?.documents.some((d) => d.docType === 'CNIC');
  if (!hasCnic) throw new AppError('CNIC document is required', 400);

  // A verified provider changing details goes back to review only if new documents are uploaded
  if (!profile) profile = new ProviderProfile({ user: req.user._id });

  profile.service = service._id;
  profile.category = service.category;
  profile.areasServed = areasServed;
  if (experienceYears !== undefined) profile.experienceYears = Number(experienceYears);
  if (bio !== undefined) profile.bio = bio;

  // Upload each new file and replace any old document of the same type
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  for (const [field, docType] of [['cnic', 'CNIC'], ['certificate', 'Certificate']]) {
    const file = files[field]?.[0];
    if (!file) continue;
    const { url, publicId } = await uploadFile(file, baseUrl);
    profile.documents = profile.documents.filter((d) => d.docType !== docType);
    profile.documents.push({ docType, url, publicId, originalName: file.originalname });
  }

  const uploadedSomething = Boolean(files.cnic || files.certificate);
  if (uploadedSomething || profile.isNew || profile.verificationStatus === VERIFICATION_STATUS.REJECTED) {
    profile.verificationStatus = VERIFICATION_STATUS.PENDING;
    profile.rejectionReason = undefined;
    profile.verifiedBy = undefined;
    profile.verifiedAt = undefined;
  }

  await profile.save();

  // Tell every admin there is a new application to review
  if (profile.verificationStatus === VERIFICATION_STATUS.PENDING) {
    const admins = await User.find({ role: ROLES.ADMIN, isActive: true }).select('_id');
    await Promise.all(
      admins.map((a) =>
        notify(a._id, {
          type: NOTIFICATION_TYPES.VERIFICATION,
          title: 'New provider application',
          message: `${req.user.name} applied as ${service.name} provider.`,
        })
      )
    );
  }

  res.status(201).json({ success: true, profile });
});

/** GET /api/providers/me   (Provider only) - own profile incl. documents */
export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await ProviderProfile.findOne({ user: req.user._id }).populate('service');
  res.json({ success: true, profile });
});

/** PATCH /api/providers/me/availability  (Provider) body: { isAvailable } */
export const setAvailability = asyncHandler(async (req, res) => {
  const profile = await ProviderProfile.findOneAndUpdate(
    { user: req.user._id },
    { isAvailable: Boolean(req.body.isAvailable) },
    { new: true }
  );
  if (!profile) throw new AppError('Apply as a provider first', 404);
  res.json({ success: true, profile });
});

// ---------------------------------------------------------------- admin side

/**
 * GET /api/admin/providers?status=Pending&category=Health&area=DHA&search=ali&page=1&limit=20
 * Search matches provider name or email; all filters can be combined.
 */
export const adminListProviders = asyncHandler(async (req, res) => {
  const { status, category, area, search, serviceId } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);

  const filter = {};
  if (status) filter.verificationStatus = status;
  if (category) filter.category = category;
  if (area) filter.areasServed = area;
  if (serviceId) filter.service = serviceId;
  if (search) {
    // Escape regex special characters so user input cannot break the query
    const safe = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const users = await User.find({
      role: ROLES.PROVIDER,
      $or: [{ name: new RegExp(safe, 'i') }, { email: new RegExp(safe, 'i') }],
    }).select('_id');
    filter.user = { $in: users.map((u) => u._id) };
  }

  const [providers, total] = await Promise.all([
    ProviderProfile.find(filter)
      .populate('user', 'name email phone area isActive avatar')
      .populate('service', 'name category')
      // Pending first (alphabetical status order), newest application / re-submission on top
      .sort({ verificationStatus: 1, updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ProviderProfile.countDocuments(filter),
  ]);

  res.json({ success: true, total, page, pages: Math.ceil(total / limit), providers });
});

/**
 * PATCH /api/admin/providers/:id/verify   (Admin only)
 * Body: { decision: 'Verified' | 'Rejected', reason? }   (reason required for Rejected)
 */
export const adminVerifyProvider = asyncHandler(async (req, res) => {
  const { decision, reason } = req.body;
  if (![VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.REJECTED].includes(decision)) {
    throw new AppError('decision must be "Verified" or "Rejected"', 400);
  }
  if (decision === VERIFICATION_STATUS.REJECTED && !reason) {
    throw new AppError('Please give a reason for rejection', 400);
  }

  const profile = await ProviderProfile.findById(req.params.id).populate('user', 'name');
  if (!profile) throw new AppError('Provider profile not found', 404);
  if (decision === VERIFICATION_STATUS.VERIFIED && !profile.documents.length) {
    throw new AppError('Cannot verify a provider without documents', 400);
  }

  profile.verificationStatus = decision;
  profile.verifiedBy = req.user._id;
  profile.verifiedAt = new Date();
  profile.rejectionReason = decision === VERIFICATION_STATUS.REJECTED ? reason : undefined;
  await profile.save();

  await notify(profile.user._id, {
    type: NOTIFICATION_TYPES.VERIFICATION,
    title: decision === VERIFICATION_STATUS.VERIFIED ? 'You are verified!' : 'Application rejected',
    message:
      decision === VERIFICATION_STATUS.VERIFIED
        ? 'Your documents were approved. Customers now see your Verified badge.'
        : `Reason: ${reason}. You can upload new documents and apply again.`,
  });

  res.json({ success: true, profile });
});
