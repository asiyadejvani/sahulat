/**
 * Service catalogue + provider search (public, read-only for customers).
 */
import { Service, ProviderProfile } from '../models/index.js';
import { VERIFICATION_STATUS } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/** GET /api/services?category=Health  -> active services, optional category filter */
export const listServices = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) filter.category = req.query.category;
  const services = await Service.find(filter).sort({ category: 1, name: 1 });
  res.json({ success: true, count: services.length, services });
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
    .populate('user', 'name area')
    .sort({ verificationStatus: -1, ratingAvg: -1 }) // "Verified" sorts before "Pending"
    .limit(50);

  res.json({ success: true, service, count: providers.length, providers });
});
