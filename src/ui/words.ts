/** How times, money and stored values are said to people. */

const IST = 'Asia/Kolkata';
const write = (options: Intl.DateTimeFormatOptions) => (iso: string | Date) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: IST, ...options });

/** Sat, 2 Jan */
export const day = write({ weekday: 'short', day: 'numeric', month: 'short' });
/** 2 Jan 2027 */
export const date = write({ day: 'numeric', month: 'short', year: 'numeric' });
/** 4:30 pm */
export const time = write({ hour: 'numeric', minute: '2-digit' });
export const span = (from: string, to: string) => `${time(from)} to ${time(to)}`;

const DAY_MS = 86_400_000;
/** 2027-01-02, in Indian time. */
export const dayKey = (at: string | Date = new Date()) =>
  new Date(new Date(at).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
export const addDays = (key: string, days: number) =>
  new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** Today, Tomorrow, or the day. */
export function when(iso: string): string {
  const key = dayKey(iso);
  if (key === dayKey()) return 'Today';
  if (key === addDays(dayKey(), 1)) return 'Tomorrow';
  return day(iso);
}

/** For lists of messages: the time today, otherwise the day. */
export const recent = (iso: string) => (dayKey(iso) === dayKey() ? time(iso) : day(iso));

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Minutes from midnight as "4:30 pm". */
export function clock(minute: number): string {
  const hours = Math.floor(minute / 60) % 24;
  return `${hours % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${hours >= 12 ? 'pm' : 'am'}`;
}

interface Slot {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

/** "Mon, Wed, 4:30 pm to 6:00 pm". Days at other times follow on their own. */
export function timetable(slots: Slot[]): string {
  const byTime = new Map<string, string[]>();
  // The week starts on Monday.
  for (const slot of [...slots].sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7))) {
    const hours = `${clock(slot.startMinute)} to ${clock(slot.endMinute)}`;
    byTime.set(hours, [...(byTime.get(hours) ?? []), DAYS[slot.dayOfWeek] ?? '']);
  }
  return [...byTime].map(([hours, days]) => `${days.join(', ')}, ${hours}`).join('\n') || 'Times to be confirmed';
}

/** Money is whole paise everywhere. */
export function inr(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export const MODES = { ACADEMY: 'Regular training', CREDITS: 'Pay per session' };
export const LEVELS = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced', ELITE: 'Elite' };
export const BATCH_TYPES = { GENERAL: 'Open to all', SQUAD: 'Squad', ELITE: 'Elite' };
export const BILLING = { MONTHLY: 'a month', TERM: 'a term', CREDIT_PACK: 'a pack', PER_SESSION: 'a session' };
export const MEMBERSHIP = {
  PENDING_APPROVAL: 'Waiting for the club',
  PENDING_PAYMENT: 'Waiting for payment',
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  WAITLISTED: 'On the waitlist',
  CANCELLED: 'Ended',
  EXPIRED: 'Ended',
};
export const MARKS = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent', EXCUSED: 'Excused' };
export const PERIODS = {
  SESSION: 'After a session',
  MONTHLY: 'Monthly report',
  QUARTERLY: 'Quarterly report',
  ANNUAL: 'Yearly report',
};
export const PAUSE_REASONS = { INJURY: 'Injury', ILLNESS: 'Illness', TRAVEL: 'Travel', OTHER: 'Other' };
export const FEET = { RIGHT: 'Right', LEFT: 'Left', BOTH: 'Both' };
export const GENDERS = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other', UNDISCLOSED: 'Prefer not to say' };
export const POSITIONS = ['Goalkeeper', 'Defender', 'Midfielder', 'Winger', 'Forward'];
export const SURFACES = {
  ARTIFICIAL_TURF: 'Artificial turf',
  NATURAL_GRASS: 'Natural grass',
  HYBRID: 'Hybrid grass',
  INDOOR_COURT: 'Indoor court',
  CONCRETE: 'Concrete',
};
export const METHODS = {
  UPI: 'UPI',
  CARD: 'Card',
  NETBANKING: 'Netbanking',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  WALLET: 'Wallet',
};
export const PAYMENT_TYPES = {
  MEMBERSHIP_FEE: 'Membership fee',
  INSTALMENT: 'Instalment',
  RENEWAL: 'Renewal',
  UPGRADE: 'Package change',
  CREDIT_PACK: 'More sessions',
  TURF_BOOKING: 'Turf',
  DEMO_FEE: 'Demo session',
  WALLET_TOPUP: 'Wallet',
  REFUND: 'Refund',
  ADD_ON: 'Extra',
};
export const SKILLS = [
  'Dribbling',
  'Passing',
  'Shooting',
  'First touch',
  'Defending',
  'Positioning',
  'Fitness',
  'Attitude',
];
export const RATINGS = ['Starting', 'Developing', 'Good', 'Very good', 'Excellent'];

/** Looks a stored value up, and shows something readable even for a new one. */
export const say = (words: Record<string, string>, value: string | null | undefined): string =>
  value ? (words[value] ?? value.toLowerCase().replaceAll('_', ' ')) : '';

/** Options for `Chips`. */
export const choices = <K extends string>(words: Record<K, string>) =>
  (Object.entries(words) as Array<[K, string]>).map(([value, label]) => ({ value, label }));
