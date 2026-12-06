/**
 * Security middlewares used on every protected route:
 *
 *   protect             -> who are you?           (authentication, JWT)
 *   authorize(...roles) -> is your ROLE allowed?  (RBAC)
 *   loadAndAuthorize()  -> is this YOUR record?   (ownership)
 *
 * Order on a route: protect -> authorize -> loadAndAuthorize -> controller
 */
import { User } from '../models/index.js';
import { ROLES } from '../constants/index.js';
import { verifyToken } from '../utils/jwt.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * 1) Authentication.
 * Reads "Authorization: Bearer <token>", verifies it, and loads the user
 * FROM THE DATABASE. We do not trust the role inside the token alone:
 * if an admin deactivated the user or changed the role, the DB is the truth.
 */
export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('Not logged in: token missing', 401);

  const payload = verifyToken(token); // throws 401 via errorHandler if bad/expired

  const user = await User.findById(payload.id);
  if (!user) throw new AppError('User for this token no longer exists', 401);
  if (!user.isActive) throw new AppError('Account is deactivated', 403);

  req.user = user; // available to every later middleware/controller
  next();
});

/**
 * 2) Role-based access control.
 *   router.patch('/:id/verify', protect, authorize('Admin'), handler)
 * 401 = not logged in, 403 = logged in but not allowed.
 */
export const authorize =
  (...allowedRoles) =>
  (req, _res, next) => {
    if (!req.user) return next(new AppError('Not logged in', 401));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(`Role "${req.user.role}" is not allowed to do this`, 403));
    }
    next();
  };

/** True if `id` (ObjectId or populated doc) belongs to the logged-in user. */
export const isSameUser = (id, user) => id && String(id._id || id) === String(user._id);

/**
 * 3) Ownership check (generic, reusable for any model).
 * Loads the document from req.params[param], then checks that the logged-in
 * user is one of its owners. Admins pass automatically.
 * The loaded document is saved on req.resource so the controller does not
 * query it again.
 *
 * Example: a booking may be seen by its customer, its provider, or an admin:
 *   loadAndAuthorize(Booking, (b) => [b.customer, b.provider])
 *
 * @param {mongoose.Model} Model
 * @param {(doc) => Array} getOwnerIds  returns the user ids allowed to access doc
 * @param {string} [param='id']         route param that holds the document id
 */
export const loadAndAuthorize = (Model, getOwnerIds, param = 'id') =>
  asyncHandler(async (req, _res, next) => {
    const doc = await Model.findById(req.params[param]);
    // 404 (not 403) when missing, so we never confirm that an id exists
    if (!doc) throw new AppError(`${Model.modelName} not found`, 404);

    const isAdmin = req.user.role === ROLES.ADMIN;
    const isOwner = getOwnerIds(doc).some((ownerId) => isSameUser(ownerId, req.user));

    if (!isAdmin && !isOwner) {
      throw new AppError(`You do not have access to this ${Model.modelName.toLowerCase()}`, 403);
    }

    req.resource = doc;
    next();
  });
