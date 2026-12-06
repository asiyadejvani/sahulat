/**
 * Service catalogue (e.g. "AC Repair", "GP Consultation").
 * Seeded from the Sahulat Data Pack services.csv (17 services, 4 categories).
 * Prices are a RANGE: the provider confirms the final quote (policy FAQ).
 */
import mongoose from 'mongoose';
import { CATEGORIES } from '../constants/index.js';

const serviceSchema = new mongoose.Schema(
  {
    // Business code from the Data Pack, e.g. "S001" - handy for seeding and debugging
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    minPrice: {
      type: Number,
      required: true,
      min: [0, 'Price cannot be negative'],
    },
    maxPrice: {
      type: Number,
      required: true,
      // Custom validator: max must not be below min
      validate: {
        validator(value) {
          return value >= this.minPrice;
        },
        message: 'maxPrice must be greater than or equal to minPrice',
      },
    },
    isActive: {
      type: Boolean,
      default: true, // admin can hide a service without deleting old bookings that use it
    },
  },
  { timestamps: true }
);

// Fast filtering by category on the customer browse page
serviceSchema.index({ category: 1, isActive: 1 });

export const Service = mongoose.model('Service', serviceSchema);
