/**
 * Seed script:  npm run seed
 *
 * 1. Wipes the Sahulat database (development only).
 * 2. Imports the synthetic Sahulat Data Pack:
 *    17 services, 1200 customers, 180 providers, 8073 historical bookings (+ payments).
 * 3. Creates 4 demo accounts for the live demo (printed at the end).
 *
 * Data Pack -> task paper status mapping:
 *    Pending -> Requested,  No-show -> Cancelled  (others are identical)
 */
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { User, Service, ProviderProfile, Booking, Counter } from '../models/index.js';
import { DEFAULT_AVATAR_BASE } from '../models/User.js';
import * as models from '../models/index.js';
import { ROLES, BOOKING_STATUS, VERIFICATION_STATUS, PAYMENT_STATUS } from '../constants/index.js';
import { readCsv } from './csv.js';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const dataFile = (name) => path.join(DATA_DIR, name);

// Passwords for demo accounts (documented in README - synthetic, not real secrets)
export const DEMO = {
  admin: { name: 'Sahulat Admin', email: 'admin@sahulat.pk', password: 'Admin@123', role: ROLES.ADMIN },
  customer: { name: 'Ayesha Khan', email: 'customer@sahulat.pk', password: 'Customer@123', role: ROLES.CUSTOMER, phone: '0300-1234567', area: 'DHA' },
  provider: { name: 'Bilal Ahmed', email: 'provider@sahulat.pk', password: 'Provider@123', role: ROLES.PROVIDER, phone: '0321-7654321', area: 'Clifton' },
  pendingProvider: { name: 'Hina Raza', email: 'pending.provider@sahulat.pk', password: 'Provider@123', role: ROLES.PROVIDER, phone: '0333-1112223', area: 'Gulshan-e-Iqbal' },
};
// Imported Data Pack users all share one password so any of them can log in for testing
const IMPORTED_PASSWORD = 'Sahulat@123';

const STATUS_MAP = {
  Pending: BOOKING_STATUS.REQUESTED,
  'No-show': BOOKING_STATUS.CANCELLED,
};
// The full happy path; used to rebuild a realistic history for imported bookings
const HAPPY_PATH = [
  BOOKING_STATUS.REQUESTED,
  BOOKING_STATUS.ACCEPTED,
  BOOKING_STATUS.ON_THE_WAY,
  BOOKING_STATUS.IN_PROGRESS,
  BOOKING_STATUS.COMPLETED,
];

/** Data Pack timestamps are Karachi local time (UTC+05:00). */
const pkDate = (s, defaultTime = '10:00:00') => new Date(`${s.includes(' ') ? s.replace(' ', 'T') : `${s}T${defaultTime}`}+05:00`);

/** "Mahnoor Javed", "P0001" -> "mahnoor.javed.p0001@sahulat.pk" */
const providerEmail = (name, id) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}.${id.toLowerCase()}@sahulat.pk`;

/**
 * Rebuild statusHistory for an imported booking:
 * Requested at booking time, then each step up to the final status.
 * Cancelled bookings go straight from Requested to Cancelled.
 */
function buildHistory(finalStatus, bookedAt, scheduledFor, customerId, providerId) {
  const note = 'Imported from Sahulat Data Pack';
  const history = [{ status: BOOKING_STATUS.REQUESTED, updatedBy: customerId, role: ROLES.CUSTOMER, note, timestamp: bookedAt }];
  if (finalStatus === BOOKING_STATUS.REQUESTED) return history;

  const later = new Date(Math.max(scheduledFor.getTime(), bookedAt.getTime() + 60 * 60 * 1000));
  if (finalStatus === BOOKING_STATUS.CANCELLED) {
    history.push({ status: finalStatus, updatedBy: customerId, role: ROLES.CUSTOMER, note, timestamp: later });
    return history;
  }
  const steps = HAPPY_PATH.slice(1, HAPPY_PATH.indexOf(finalStatus) + 1);
  steps.forEach((status, i) => {
    history.push({ status, updatedBy: providerId, role: ROLES.PROVIDER, note, timestamp: new Date(later.getTime() + i * 30 * 60 * 1000) });
  });
  return history;
}

async function seed() {
  if (env.nodeEnv === 'production') {
    console.error('Refusing to seed: NODE_ENV is production.');
    process.exit(1);
  }

  await connectDB();

  // ---- 1. Clean slate, then rebuild indexes (unique email, idempotency key, ...) ----
  // Empty every collection (works on MongoDB Atlas, where normal users may not drop a database).
  // M.collection is the raw driver collection, so model guards (e.g. the immutable ledger) do not apply here.
  for (const M of Object.values(models)) {
    await M.createCollection().catch(() => {}); // make sure it exists
    await M.collection.deleteMany({});
  }
  await Promise.all(Object.values(models).map((M) => M.syncIndexes()));
  console.log('[seed] Database cleared');

  // Hash once and reuse: insertMany skips the pre('save') hook, so we hash ourselves
  const importedHash = await bcrypt.hash(IMPORTED_PASSWORD, env.bcryptSaltRounds);

  // ---- 2. Services ----
  const serviceRows = readCsv(dataFile('services.csv'));
  const services = await Service.insertMany(
    serviceRows.map((r) => ({
      code: r.service_id,
      name: r.service_name,
      category: r.category,
      minPrice: Number(r.min_price_pkr),
      maxPrice: Number(r.max_price_pkr),
      description: `${r.service_name} (${r.category}) - price confirmed by the provider before work starts.`,
    }))
  );
  const serviceByCode = new Map(services.map((s) => [s.code, s]));
  console.log(`[seed] ${services.length} services`);

  // ---- 3. Demo accounts (User.create -> runs hashing + starting wallet hooks) ----
  const admin = await User.create(DEMO.admin);
  const demoCustomer = await User.create(DEMO.customer);
  const demoProvider = await User.create(DEMO.provider);
  const pendingProvider = await User.create(DEMO.pendingProvider);

  await ProviderProfile.create({
    user: demoProvider._id,
    service: serviceByCode.get('S001')._id, // AC Repair
    category: 'Home Services',
    areasServed: ['DHA', 'Clifton', 'PECHS', 'Gulshan-e-Iqbal'],
    experienceYears: 6,
    bio: 'Split and window AC repair, gas refill and servicing.',
    verificationStatus: VERIFICATION_STATUS.VERIFIED,
    verifiedBy: admin._id,
    verifiedAt: new Date(),
    ratingAvg: 4.7,
    ratingCount: 38,
  });
  // Pending provider: no documents yet -> uploads documents in the demo, admin verifies
  await ProviderProfile.create({
    user: pendingProvider._id,
    service: serviceByCode.get('S003')._id, // Plumber
    category: 'Home Services',
    areasServed: ['Gulshan-e-Iqbal', 'Gulistan-e-Johar'],
    experienceYears: 3,
    bio: 'Leak repair, fittings and bathroom plumbing.',
  });
  console.log('[seed] 4 demo accounts');

  // ---- 4. Data Pack customers ----
  const customerRows = readCsv(dataFile('customers.csv'));
  const customers = await User.insertMany(
    customerRows.map((r) => ({
      name: r.full_name,
      email: r.email,
      password: importedHash,
      role: ROLES.CUSTOMER,
      phone: r.phone,
      area: r.area,
      walletBalance: env.defaultWalletBalance,
      createdAt: pkDate(r.signup_date),
    }))
  );
  const customerIdByCode = new Map(customerRows.map((r, i) => [r.customer_id, customers[i]._id]));
  console.log(`[seed] ${customers.length} customers`);

  // ---- 5. Data Pack providers (user + profile) ----
  const providerRows = JSON.parse(fs.readFileSync(dataFile('providers.json'), 'utf8'));
  const providerUsers = await User.insertMany(
    providerRows.map((r) => ({
      name: r.provider_name,
      email: providerEmail(r.provider_name, r.provider_id),
      password: importedHash,
      role: ROLES.PROVIDER,
      area: r.areas_served.split(';')[0],
      createdAt: pkDate(r.joined_date),
    }))
  );
  await ProviderProfile.insertMany(
    providerRows.map((r, i) => ({
      user: providerUsers[i]._id,
      service: serviceByCode.get(r.service_id)._id,
      category: r.category,
      areasServed: r.areas_served.split(';'),
      experienceYears: r.years_experience,
      verificationStatus: r.verified ? VERIFICATION_STATUS.VERIFIED : VERIFICATION_STATUS.PENDING,
      verifiedBy: r.verified ? admin._id : undefined,
      verifiedAt: r.verified ? pkDate(r.joined_date) : undefined,
      ratingAvg: r.rating_avg,
    }))
  );
  const providerIdByCode = new Map(providerRows.map((r, i) => [r.provider_id, providerUsers[i]._id]));
  console.log(`[seed] ${providerUsers.length} providers`);

  // insertMany skips save hooks, so give imported users their generated avatar here
  await User.updateMany({ 'avatar.url': { $exists: false } }, [
    { $set: { avatar: { url: { $concat: [DEFAULT_AVATAR_BASE, { $toString: '$_id' }] } } } },
  ]);

  // ---- 6. Historical bookings + payments ----
  const payments = new Map(readCsv(dataFile('payments.csv')).map((p) => [p.booking_id, p]));
  const bookingRows = readCsv(dataFile('bookings.csv')).sort((a, b) => a.booked_at.localeCompare(b.booked_at));

  const seqByYear = {}; // tracking numbers in booking-time order, one sequence per year
  const bookingDocs = [];
  for (const r of bookingRows) {
    const customerId = customerIdByCode.get(r.customer_id);
    const providerId = providerIdByCode.get(r.provider_id);
    const service = serviceByCode.get(r.service_id);
    if (!customerId || !providerId || !service) continue; // skip orphan rows (none expected in clean data)

    const bookedAt = pkDate(r.booked_at);
    const scheduledFor = pkDate(r.scheduled_for);
    const status = STATUS_MAP[r.status] || r.status;
    const year = bookedAt.getFullYear();
    seqByYear[year] = (seqByYear[year] || 0) + 1;

    const payment = payments.get(r.booking_id);
    bookingDocs.push({
      trackingNumber: `SH-${year}-${String(seqByYear[year]).padStart(4, '0')}`,
      customer: customerId,
      provider: providerId,
      service: service._id,
      category: service.category,
      area: r.area,
      address: `House ${(bookingDocs.length % 200) + 1}, ${r.area}, Karachi`,
      scheduledFor,
      price: Number(r.quoted_price_pkr),
      status,
      statusHistory: buildHistory(status, bookedAt, scheduledFor, customerId, providerId),
      completedAt: status === BOOKING_STATUS.COMPLETED ? scheduledFor : undefined,
      paymentStatus: payment ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.UNPAID,
      paymentMethod: payment ? payment.method : undefined,
      paidAt: payment ? pkDate(payment.paid_at) : undefined,
      channel: r.channel,
      createdAt: bookedAt,
    });
  }

  // Insert in chunks to keep memory and request size small
  for (let i = 0; i < bookingDocs.length; i += 1000) {
    await Booking.insertMany(bookingDocs.slice(i, i + 1000));
  }

  // Continue numbering after the imported bookings: next live booking gets the next number
  await Promise.all(
    Object.entries(seqByYear).map(([year, seq]) => Counter.create({ _id: `booking-${year}`, seq }))
  );
  console.log(`[seed] ${bookingDocs.length} bookings (${payments.size} with payments)`);

  // ---- Summary ----
  console.log('\n=== Demo accounts ===');
  console.table(
    Object.values(DEMO).map(({ role, email, password }) => ({ role, email, password }))
  );
  console.log(`Imported Data Pack users: password "${IMPORTED_PASSWORD}"`);
  console.log(`Demo customer wallet: PKR ${demoCustomer.walletBalance}`);

  await mongoose.disconnect();
  console.log('[seed] Done');
}

seed().catch(async (err) => {
  console.error('[seed] Failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
