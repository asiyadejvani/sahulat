/**
 * Counter - generates sequential numbers safely (e.g. SH-2026-0001, SH-2026-0002).
 *
 * Why not "count bookings + 1"? If two customers book at the same moment, both
 * would read the same count and get the SAME tracking number.
 * findOneAndUpdate with $inc is ATOMIC in MongoDB: the increment and the read
 * happen as one operation, so every caller gets a different number.
 */
import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // counter name, e.g. "booking-2026"
  seq: { type: Number, default: 0 },
});

/**
 * Atomically increment and return the next value of a named counter.
 * upsert: true creates the counter the first time it is used.
 */
counterSchema.statics.next = async function next(name) {
  const counter = await this.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return counter.seq;
};

export const Counter = mongoose.model('Counter', counterSchema);
