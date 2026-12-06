/** Formatting helpers (Pakistan locale, Karachi time). */
export const pkr = (n) => `PKR ${Number(n || 0).toLocaleString('en-PK')}`;

export const dateTime = (d) =>
  d ? new Date(d).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }) : '-';

export const dateOnly = (d) =>
  d ? new Date(d).toLocaleDateString('en-PK', { dateStyle: 'medium', timeZone: 'Asia/Karachi' }) : '-';

/** Tomorrow as YYYY-MM-DD (minimum date for new bookings). */
export const tomorrow = () => {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};
