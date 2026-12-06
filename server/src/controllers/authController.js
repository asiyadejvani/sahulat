/**
 * Auth controller: register, login, current user.
 */
import crypto from 'crypto';
import { User, ProviderProfile } from '../models/index.js';
import { ROLES, ROLE_LIST } from '../constants/index.js';
import { env } from '../config/env.js';
import { signToken } from '../utils/jwt.js';
import { uploadFile, deleteFile } from '../config/cloudinary.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Compare two strings in constant time, so an attacker cannot guess the
 * invite code character by character from response times.
 */
function safeEqual(a = '', b = '') {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/** Response shape shared by register and login. */
const authResponse = (res, status, user) =>
  res.status(status).json({ success: true, token: signToken(user), user });

/**
 * POST /api/auth/register
 * Body: { name, email, password, phone?, area?, role?, inviteCode? }
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, area, inviteCode } = req.body;
  const role = req.body.role || ROLES.CUSTOMER;

  if (!name || !email || !password) throw new AppError('Name, email and password are required', 400);
  if (!ROLE_LIST.includes(role)) throw new AppError('Invalid role', 400);

  // Admin accounts need the secret invite code from the server's .env
  if (role === ROLES.ADMIN && !safeEqual(inviteCode, env.adminInviteCode)) {
    throw new AppError('A valid admin invite code is required', 403);
  }

  const exists = await User.exists({ email: String(email).toLowerCase() });
  if (exists) throw new AppError('Email is already registered', 409);

  // Whitelist fields: the client can never set walletBalance, isActive, etc.
  const user = await User.create({ name, email, password, phone, area, role });

  authResponse(res, 201, user);
});

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Same message for "no such email" and "wrong password" so attackers
 * cannot find out which emails are registered.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required', 400);

  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) throw new AppError('Account is deactivated', 403);

  authResponse(res, 200, user);
});

/**
 * GET /api/auth/me  (protected)
 * Returns the logged-in user; providers also get their profile
 * (so the frontend knows whether to show "apply" or the job panel).
 */
export const getMe = asyncHandler(async (req, res) => {
  let providerProfile = null;
  if (req.user.role === ROLES.PROVIDER) {
    providerProfile = await ProviderProfile.findOne({ user: req.user._id }).populate('service', 'name category minPrice maxPrice');
  }
  res.json({ success: true, user: req.user, providerProfile });
});

/**
 * PATCH /api/auth/me  (protected) - update own profile.
 * Whitelist: only name, phone, area. Role, email, wallet can never be changed here.
 */
export const updateMe = asyncHandler(async (req, res) => {
  const allowed = ['name', 'phone', 'area'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) req.user[key] = req.body[key];
  }
  await req.user.save(); // runs schema validation (phone format, area enum)
  res.json({ success: true, user: req.user });
});

/**
 * PATCH /api/auth/me/avatar  (protected, multipart field "avatar")
 * Uploads a new profile picture to Cloudinary (folder sahulat/avatars),
 * saves it on the logged-in user only, and deletes the previous picture.
 */
export const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Please choose an image', 400);

  const oldPublicId = req.user.avatar?.publicId;
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const { url, publicId } = await uploadFile(req.file, baseUrl, 'sahulat/avatars');

  req.user.avatar = { url, publicId };
  await req.user.save();
  await deleteFile(oldPublicId); // clean up after the new one is safely saved

  res.json({ success: true, user: req.user });
});

/** DELETE /api/auth/me/avatar  - remove own profile picture */
export const removeAvatar = asyncHandler(async (req, res) => {
  const oldPublicId = req.user.avatar?.publicId;
  req.user.avatar = undefined;
  await req.user.save();
  await deleteFile(oldPublicId);
  res.json({ success: true, user: req.user });
});
