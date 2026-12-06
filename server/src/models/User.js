/**
 * User model - one collection for all three roles (Customer, Provider, Admin).
 * Provider-only details (documents, verification) live in ProviderProfile,
 * so this model stays small and every role shares the same login logic.
 */
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLE_LIST, ROLES, AREAS } from '../constants/index.js';
import { env } from '../config/env.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // creates a unique index -> no two accounts with same email
      lowercase: true, // "Ali@X.pk" and "ali@x.pk" are the same user
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false, // never returned by queries unless explicitly asked: .select('+password')
    },
    role: {
      type: String,
      enum: ROLE_LIST,
      default: ROLES.CUSTOMER,
    },
    phone: {
      type: String,
      trim: true,
      // Pakistani mobile format used in the Data Pack, e.g. 0348-2721960 (dash optional)
      match: [/^03\d{2}-?\d{7}$/, 'Phone must look like 03XX-XXXXXXX'],
    },
    area: {
      type: String,
      enum: AREAS,
    },
    // Simulated Sahulat Wallet balance in PKR. min: 0 makes a negative balance invalid.
    walletBalance: {
      type: Number,
      default: 0,
      min: [0, 'Wallet balance cannot be negative'],
    },
    // Profile picture stored on Cloudinary (publicId lets us delete the old one)
    avatar: {
      url: { type: String },
      publicId: { type: String },
    },
    isActive: {
      type: Boolean,
      default: true, // admin can deactivate an account without deleting it
    },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

/**
 * Hash the password before saving.
 * Runs only when the password field was set or changed, so updating
 * e.g. the phone number does not re-hash an already hashed password.
 */
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(env.bcryptSaltRounds);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

/**
 * Every new user gets a generated illustrated avatar (DiceBear, seeded by the user id)
 * until they upload their own photo on the Profile page.
 */
export const DEFAULT_AVATAR_BASE = 'https://api.dicebear.com/9.x/notionists/svg?backgroundColor=ebeae6,d8d6d1,c3c0ba&seed=';
userSchema.pre('save', function setDefaultAvatar(next) {
  if (this.isNew && !this.avatar?.url) this.avatar = { url: `${DEFAULT_AVATAR_BASE}${this._id}` };
  next();
});

/**
 * Give new customers a starting wallet balance (simulated money).
 * Only on creation and only for customers.
 */
userSchema.pre('save', function setStartingBalance(next) {
  if (this.isNew && this.role === ROLES.CUSTOMER && this.walletBalance === 0) {
    this.walletBalance = env.defaultWalletBalance;
  }
  next();
});

/**
 * Compare a plain-text password with the stored hash (used at login).
 * The query must have used .select('+password') for this.password to exist.
 */
userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

/**
 * Remove sensitive/internal fields whenever a user is sent as JSON.
 * Even if a controller forgets, the hash never leaves the server.
 */
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
