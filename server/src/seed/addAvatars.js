/**
 * npm run avatars
 * Gives every existing user without a photo a generated avatar (no data is wiped).
 */
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User, DEFAULT_AVATAR_BASE } from '../models/User.js';

await connectDB();
const result = await User.updateMany({ 'avatar.url': { $exists: false } }, [
  { $set: { avatar: { url: { $concat: [DEFAULT_AVATAR_BASE, { $toString: '$_id' }] } } } },
]);
console.log(`[avatars] ${result.modifiedCount} users now have an avatar`);
await mongoose.disconnect();
