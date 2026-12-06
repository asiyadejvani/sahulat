/**
 * Shared constants for the whole backend.
 * Keeping enums in ONE place means models, validators, controllers and the
 * seed script can never disagree about allowed values.
 */

// ---- User roles (RBAC) ----
export const ROLES = Object.freeze({
  CUSTOMER: 'Customer',
  PROVIDER: 'Provider',
  ADMIN: 'Admin',
});
export const ROLE_LIST = Object.values(ROLES);

// ---- Karachi areas (from Sahulat Data Pack: bookings.csv / customers.csv) ----
export const AREAS = Object.freeze([
  'Clifton',
  'DHA',
  'FB Area',
  'Gulistan-e-Johar',
  'Gulshan-e-Iqbal',
  'Korangi',
  'Lyari',
  'Malir',
  'Nazimabad',
  'North Nazimabad',
  'PECHS',
  'Saddar',
]);

// ---- Service categories (from Data Pack: services.csv) ----
export const CATEGORIES = Object.freeze([
  'Home Services',
  'Health',
  'Bills & Top-ups',
  'Education',
]);

// ---- Booking statuses (exactly as listed in the task paper) ----
export const BOOKING_STATUS = Object.freeze({
  REQUESTED: 'Requested',
  ACCEPTED: 'Accepted',
  ON_THE_WAY: 'On the way',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
});
export const BOOKING_STATUS_LIST = Object.values(BOOKING_STATUS);

/**
 * Allowed status transitions (a small state machine).
 * Key = current status, value = statuses it may move to next.
 * Completed and Cancelled are final: nothing can follow them.
 * WHO may make each move (customer/provider/admin) is checked in the
 * booking controller (Phase 3); this map only says WHICH moves are legal.
 */
export const ALLOWED_TRANSITIONS = Object.freeze({
  [BOOKING_STATUS.REQUESTED]: [BOOKING_STATUS.ACCEPTED, BOOKING_STATUS.CANCELLED],
  [BOOKING_STATUS.ACCEPTED]: [BOOKING_STATUS.ON_THE_WAY, BOOKING_STATUS.CANCELLED],
  [BOOKING_STATUS.ON_THE_WAY]: [BOOKING_STATUS.IN_PROGRESS, BOOKING_STATUS.CANCELLED],
  [BOOKING_STATUS.IN_PROGRESS]: [BOOKING_STATUS.COMPLETED],
  [BOOKING_STATUS.COMPLETED]: [],
  [BOOKING_STATUS.CANCELLED]: [],
});

// ---- Payment status of a booking ----
export const PAYMENT_STATUS = Object.freeze({
  UNPAID: 'Unpaid',
  PROCESSING: 'Processing', // short-lived lock while a payment request is running
  PAID: 'Paid',
  REFUNDED: 'Refunded',
});

// ---- Provider verification ----
export const VERIFICATION_STATUS = Object.freeze({
  PENDING: 'Pending',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
});
export const DOCUMENT_TYPES = Object.freeze(['CNIC', 'Certificate']);

// ---- Wallet transactions ----
export const TRANSACTION_TYPES = Object.freeze({
  TOPUP: 'TopUp',
  PAYMENT: 'Payment',
  REFUND: 'Refund',
});

// ---- Notifications ----
export const NOTIFICATION_TYPES = Object.freeze({
  NEW_JOB: 'NewJob', // provider: a customer booked you
  STATUS_UPDATE: 'StatusUpdate', // customer/provider: booking status changed
  PAYMENT: 'Payment', // customer paid / provider got paid
  VERIFICATION: 'Verification', // provider verified or rejected by admin
  SYSTEM: 'System',
});
