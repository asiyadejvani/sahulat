/**
 * Admin analytics for the dashboard (Admin only).
 */
import { Booking, User, ProviderProfile, Transaction } from '../models/index.js';
import { ROLES, PAYMENT_STATUS, VERIFICATION_STATUS, TRANSACTION_TYPES } from '../constants/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * GET /api/admin/analytics?from=2026-01-01&to=2026-12-31&category=Health&area=DHA
 * One $facet aggregation = one database round trip for every chart.
 * Revenue (simulated) = sum of prices of paid bookings.
 */
export const getAnalytics = asyncHandler(async (req, res) => {
  const { from, to, category, area } = req.query;
  const match = {};
  if (category) match.category = category;
  if (area) match.area = area;
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(`${to}T23:59:59+05:00`);
  }

  const paid = { $cond: [{ $eq: ['$paymentStatus', PAYMENT_STATUS.PAID] }, '$price', 0] };

  const [facets] = await Booking.aggregate([
    { $match: match },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byCategory: [
          { $group: { _id: '$category', count: { $sum: 1 }, revenue: { $sum: paid } } },
          { $sort: { count: -1 } },
        ],
        byArea: [{ $group: { _id: '$area', count: { $sum: 1 }, revenue: { $sum: paid } } }, { $sort: { count: -1 } }],
        byMonth: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: '+05:00' } },
              count: { $sum: 1 },
              revenue: { $sum: paid },
            },
          },
          { $sort: { _id: 1 } },
        ],
        totals: [{ $group: { _id: null, bookings: { $sum: 1 }, revenue: { $sum: paid } } }],
      },
    },
  ]);

  // Live wallet money actually moved through the API (payments minus refunds)
  const walletAgg = await Transaction.aggregate([
    { $match: { type: { $in: [TRANSACTION_TYPES.PAYMENT, TRANSACTION_TYPES.REFUND] }, status: 'Success' } },
    { $group: { _id: '$type', total: { $sum: '$amount' } } },
  ]);
  const walletTotal = (type) => walletAgg.find((w) => w._id === type)?.total || 0;

  const [customers, providers, pendingVerifications] = await Promise.all([
    User.countDocuments({ role: ROLES.CUSTOMER }),
    User.countDocuments({ role: ROLES.PROVIDER }),
    ProviderProfile.countDocuments({ verificationStatus: VERIFICATION_STATUS.PENDING }),
  ]);

  // Rename _id -> label so the frontend charts read cleanly
  const label = (rows) => rows.map(({ _id, ...rest }) => ({ label: _id, ...rest }));

  res.json({
    success: true,
    totals: {
      bookings: facets.totals[0]?.bookings || 0,
      revenue: facets.totals[0]?.revenue || 0,
      walletRevenue: walletTotal(TRANSACTION_TYPES.PAYMENT) - walletTotal(TRANSACTION_TYPES.REFUND),
      customers,
      providers,
      pendingVerifications,
    },
    byStatus: label(facets.byStatus),
    byCategory: label(facets.byCategory),
    byArea: label(facets.byArea),
    byMonth: label(facets.byMonth),
  });
});

/**
 * PATCH /api/admin/users/:id/active   Body: { isActive }
 * Deactivate/reactivate an account (protect middleware blocks inactive users).
 */
export const setUserActive = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) {
    return res.status(400).json({ success: false, message: 'You cannot deactivate yourself' });
  }
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: Boolean(req.body.isActive) }, { new: true });
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.json({ success: true, user });
});
