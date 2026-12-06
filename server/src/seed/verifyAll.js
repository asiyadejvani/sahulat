/**
 * npm run verify-all
 * Demo helper: marks every Pending provider as Verified by the seeded admin
 * (imported Data Pack providers have no uploaded documents, so the admin UI
 * cannot verify them one by one). Run from the server folder.
 */
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User, ProviderProfile } from '../models/index.js';

await connectDB();
const admin = await User.findOne({ role: 'Admin' });
const result = await ProviderProfile.updateMany(
  { verificationStatus: 'Pending' },
  { $set: { verificationStatus: 'Verified', verifiedBy: admin?._id, verifiedAt: new Date() }, $unset: { rejectionReason: 1 } }
);
console.log(`[verify-all] ${result.modifiedCount} providers verified`);
await mongoose.disconnect();
