/**
 * JWT helpers - used by the HTTP auth middleware AND the Socket.IO
 * auth middleware (Phase 4), so both verify tokens the same way.
 */
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Create a signed token. The payload is kept small: only the user id and role.
 * We never put the password or other private data in a JWT (it is only base64, not encrypted).
 */
export function signToken(user) {
  return jwt.sign({ id: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/** Verify signature + expiry. Throws JsonWebTokenError / TokenExpiredError if invalid. */
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}
