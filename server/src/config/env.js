/**
 * Loads .env once and exposes typed config values.
 * Every other file imports from here instead of reading process.env directly,
 * so a missing variable is caught at startup, not in the middle of a request.
 */
import dotenv from 'dotenv';

dotenv.config();

// Variables the server cannot run without
const REQUIRED = ['MONGO_URI', 'JWT_SECRET', 'ADMIN_INVITE_CODE'];

const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`[env] Missing required variables: ${missing.join(', ')}. Copy .env.example to .env.`);
  process.exit(1);
}

export const env = Object.freeze({
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',

  mongoUri: process.env.MONGO_URI,

  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 10,
  adminInviteCode: process.env.ADMIN_INVITE_CODE,

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
    folder: process.env.CLOUDINARY_FOLDER || 'sahulat/provider-docs',
  },

  defaultWalletBalance: Number(process.env.DEFAULT_WALLET_BALANCE) || 20000,
  lateCancelFee: Number(process.env.LATE_CANCEL_FEE_PKR) || 200,
});
