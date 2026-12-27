import type { Timestamp } from 'firebase/firestore';

const KIGALI_TZ = 'Africa/Kigali';

const kigaliDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: KIGALI_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const kigaliTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: KIGALI_TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function getKigaliTodayKey(): string {
  return kigaliDateFormatter.format(new Date());
}

export function shiftKigaliDateKey(dateKey: string, deltaDays: number): string {
  const parsed = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return getKigaliTodayKey();
  parsed.setUTCDate(parsed.getUTCDate() + deltaDays);
  return kigaliDateFormatter.format(parsed);
}

export function toKigaliDateKey(value?: Timestamp | string | null): string {
  if (!value) return '';
  try {
    const date = typeof value === 'string' ? new Date(value) : value.toDate();
    if (Number.isNaN(date.getTime())) return '';
    return kigaliDateFormatter.format(date);
  } catch {
    return '';
  }
}

export function formatKigaliTime(value?: Timestamp | string | null): string {
  if (!value) return '';
  try {
    const date = typeof value === 'string' ? new Date(value) : value.toDate();
    if (Number.isNaN(date.getTime())) return '';
    return `${kigaliTimeFormatter.format(date)} CAT`;
  } catch {
    return '';
  }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n));
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function hasAppointmentOverlap(
  aStart: string,
  aDuration: number,
  bStart: string,
  bDuration: number,
): boolean {
  const startA = toMinutes(aStart);
  const startB = toMinutes(bStart);
  if (startA < 0 || startB < 0) return false;
  const endA = startA + Math.max(5, aDuration);
  const endB = startB + Math.max(5, bDuration);
  return startA < endB && startB < endA;
}

export function normalizeStaffKey(staffName?: string): string {
  const clean = (staffName || 'any')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24);
  return clean || 'any';
}

export function minutesToHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Returns deterministic 30-minute bucket labels covered by [startTime, startTime + duration).
 * Used to generate collision-proof Firestore slot lock document IDs.
 */
export function getSlotBuckets(startTime: string, durationMinutes: number): string[] {
  const start = toMinutes(startTime);
  if (start < 0) return [];
  const duration = Math.max(5, Math.min(600, durationMinutes));
  const end = start + duration;
  const firstBucket = Math.floor(start / 30) * 30;
  const buckets: string[] = [];
  for (let b = firstBucket; b < end && buckets.length < 24; b += 30) {
    buckets.push(minutesToHHMM(b));
  }
  return buckets;
}

export function makeSlotLockId(
  businessId: string,
  branchId: string,
  staffName: string,
  scheduledDate: string,
  bucketTime: string,
): string {
  const biz = businessId.replace(/[^a-zA-Z0-9]/g, '').slice(-16);
  const br = branchId.replace(/[^a-zA-Z0-9]/g, '').slice(-12);
  const staff = normalizeStaffKey(staffName).slice(0, 18);
  const date = scheduledDate.replace(/[^0-9]/g, '').slice(0, 8);
  const time = bucketTime.replace(/[^0-9]/g, '').slice(0, 4);
  return `lk_${biz}_${br}_${staff}_${date}_${time}`.slice(0, 120);
}

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export function getWeekdayKey(dateStr: string): (typeof WEEKDAY_KEYS)[number] {
  const parsed = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 'mon';
  return WEEKDAY_KEYS[parsed.getUTCDay()];
}

export function generateAvailableSlots(
  openTime = '08:00',
  closeTime = '20:00',
  intervalMinutes = 30,
  serviceDurationMinutes = 30,
): string[] {
  const open = toMinutes(openTime);
  const close = toMinutes(closeTime);
  const step = Math.max(15, Math.min(120, intervalMinutes || 30));
  const dur = Math.max(15, serviceDurationMinutes || 30);
  if (open < 0 || close <= open) return [];
  const slots: string[] = [];
  for (let t = open; t + dur <= close && slots.length < 64; t += step) {
    slots.push(minutesToHHMM(t));
  }
  return slots;
}

