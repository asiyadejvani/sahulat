/** Same values as server/src/constants - kept in sync by hand. */
export const AREAS = [
  'Clifton', 'DHA', 'FB Area', 'Gulistan-e-Johar', 'Gulshan-e-Iqbal', 'Korangi',
  'Lyari', 'Malir', 'Nazimabad', 'North Nazimabad', 'PECHS', 'Saddar',
];

export const CATEGORIES = ['Home Services', 'Health', 'Bills & Top-ups', 'Education'];

export const STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

/** The happy path, used to draw the progress tracker. */
export const STATUS_FLOW = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];

/** Next forward action a provider can take from each status (button label + target). */
export const PROVIDER_NEXT = {
  Requested: { to: 'Accepted', label: 'Accept job' },
  Accepted: { to: 'On the way', label: 'Start travelling' },
  'On the way': { to: 'In Progress', label: 'Start work' },
  'In Progress': { to: 'Completed', label: 'Mark completed' },
};

/** Time slots offered in the booking form (Data Pack availability uses these hours). */
export const TIME_SLOTS = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'];

export const homeFor = (role) => ({ Customer: '/services', Provider: '/provider/jobs', Admin: '/admin' })[role] || '/';
