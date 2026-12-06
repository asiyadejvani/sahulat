/**
 * ProviderProfile - extra data for users whose role is "Provider".
 * One profile per provider user (1:1 through the unique `user` field).
 *
 * Verification flow:
 *   provider uploads CNIC/certificate -> status "Pending"
 *   admin reviews -> "Verified" (badge shown to customers) or "Rejected" (with reason)
 */
import mongoose from 'mongoose';
import { AREAS, CATEGORIES, VERIFICATION_STATUS, DOCUMENT_TYPES } from '../constants/index.js';

// A single uploaded verification document (stored on Cloudinary, not in MongoDB)
const documentSchema = new mongoose.Schema(
  {
    docType: { type: String, enum: DOCUMENT_TYPES, required: true },
    url: { type: String, required: true }, // Cloudinary secure_url
    publicId: { type: String, required: true }, // Cloudinary public_id, needed to delete/replace the file
    originalName: { type: String },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const providerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // enforces one profile per provider
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Provider must offer a service'],
    },
    // Copied from the service so search/analytics need no extra lookup
    category: {
      type: String,
      enum: CATEGORIES,
      required: true,
    },
    areasServed: {
      type: [{ type: String, enum: AREAS }],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Select at least one area served',
      },
    },
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    bio: { type: String, trim: true, maxlength: 500 },

    documents: { type: [documentSchema], default: [] },

    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // admin who decided
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true, maxlength: 300 },

    // Rating summary (updated from reviews - stretch goal); seeded from Data Pack
    ratingAvg: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },

    isAvailable: { type: Boolean, default: true }, // provider can pause new jobs
  },
  {
    timestamps: true,
    toJSON: { virtuals: true }, // include `isVerified` in API responses
    toObject: { virtuals: true },
  }
);

/**
 * Virtual (computed, not stored) field used by the frontend to show the
 * "Verified" badge. Derived from verificationStatus so the two can never disagree.
 */
providerProfileSchema.virtual('isVerified').get(function isVerified() {
  return this.verificationStatus === VERIFICATION_STATUS.VERIFIED;
});

// Customer search: "verified plumbers in DHA"
providerProfileSchema.index({ service: 1, areasServed: 1, verificationStatus: 1 });
// Admin queue: list all pending applications
providerProfileSchema.index({ verificationStatus: 1, createdAt: -1 });

export const ProviderProfile = mongoose.model('ProviderProfile', providerProfileSchema);
