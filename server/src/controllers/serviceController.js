/**
 * Service catalogue + provider search (public, read-only for customers).
 */
import { Service, ProviderProfile, User } from '../models/index.js';
import { VERIFICATION_STATUS } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * GET /api/services?category=Health
 * Active services, each with its number of verified providers and the top 3
 * (by rating) so customers see WHO offers it, e.g. "AC Repair - Bilal Ahmed".
 */
export const listServices = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) filter.category = req.query.category;
  const services = await Service.find(filter).sort({ category: 1, name: 1 }).lean();

  // One aggregation for all services: verified + available providers grouped by service
  const groups = await ProviderProfile.aggregate([
    { $match: { verificationStatus: VERIFICATION_STATUS.VERIFIED, isAvailable: true, service: { $in: services.map((s) => s._id) } } },
    { $sort: { ratingAvg: -1 } },
    { $group: { _id: '$service', count: { $sum: 1 }, top: { $push: { user: '$user', rating: '$ratingAvg' } } } },
    { $project: { count: 1, top: { $slice: ['$top', 3] } } },
  ]);

  // Load names + photos of the top providers in one query (public fields only)
  const userIds = groups.flatMap((g) => g.top.map((t) => t.user));
  const users = await User.find({ _id: { $in: userIds } }).select('name avatar').lean();
  const userById = new Map(users.map((u) => [String(u._id), u]));

  const byService = new Map(groups.map((g) => [String(g._id), g]));
  const result = services.map((s) => {
    const g = byService.get(String(s._id));
    return {
      ...s,
      providerCount: g?.count || 0,
      topProviders: (g?.top || [])
        .map((t) => ({ ...userById.get(String(t.user)), rating: t.rating }))
        .filter((p) => p.name),
    };
  });

  res.json({ success: true, count: result.length, services: result });
});

/**
 * GET /api/services/:id/providers?area=DHA&verifiedOnly=true
 * Providers offering this service (optionally in one area).
 * Only safe public fields are returned (no documents, no phone).
 */
export const listProvidersForService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw new AppError('Service not found', 404);

  const filter = { service: service._id, isAvailable: true, verificationStatus: { $ne: VERIFICATION_STATUS.REJECTED } };
  if (req.query.area) filter.areasServed = req.query.area;
  if (req.query.verifiedOnly === 'true') filter.verificationStatus = VERIFICATION_STATUS.VERIFIED;

  const providers = await ProviderProfile.find(filter)
    .select('-documents -verifiedBy -rejectionReason')
    .populate('user', 'name area avatar')
    .sort({ verificationStatus: -1, ratingAvg: -1 }) // "Verified" sorts before "Pending"
    .limit(50);

  res.json({ success: true, service, count: providers.length, providers });
});
