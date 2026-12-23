const KIGALI_TZ = 'Africa/Kigali';

/**
 * Returns today's YYYY-MM-DD date string in Africa/Kigali timezone.
 */
export function todayKigali(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KIGALI_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Returns YYYY-MM-01 for the current month in Africa/Kigali timezone.
 */
export function currentMonthKigali(): string {
  return `${todayKigali().slice(0, 7)}-01`;
}

/**
 * Returns YYYY-MM-01 for the most recently completed month in Africa/Kigali timezone.
 */
export function lastCompletedMonthKigali(): string {
  const [y, m] = todayKigali().split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 2, 1));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

/**
 * Shifts a YYYY-MM-01 month string by deltaMonths (e.g. -1 or +1).
 */
export function shiftMonth(monthStr: string, deltaMonths: number): string {
  const [y, m] = monthStr.slice(0, 7).split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

/**
 * Converts an ISO timestamp to YYYY-MM-DD in Africa/Kigali timezone.
 */
export function isoToKigaliDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KIGALI_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

/**
 * Formats an integer/decimal amount as `1,180,000 RWF`.
 */
export function formatRWF(amount: number): string {
  const rounded = Math.round(amount);
  return `${new Intl.NumberFormat('en-US').format(rounded)} RWF`;
}

/**
 * Formats a YYYY-MM-DD date string as `Dec 14, 2026`.
 */
export function formatDate(dateStr: string, includeWeekday = false): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: KIGALI_TZ,
    ...(includeWeekday ? { weekday: 'long' } : {}),
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats a YYYY-MM-01 month string as `November 2026` or `November`.
 */
export function formatMonthLabel(monthStr: string, includeYear = true): string {
  const [y, m] = monthStr.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, 1, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: KIGALI_TZ,
    month: 'long',
    ...(includeYear ? { year: 'numeric' } : {}),
  }).format(date);
}

/**
 * Normalizes Rwandan phone input (`07XXXXXXXX`, `2507XXXXXXXX`, `+250 7XX XXX XXX`)
 * into canonical `+2507XXXXXXXX` format. Returns null if invalid.
 */
export function normalizeRwandaPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('07')) {
    return `+250${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('2507')) {
    return `+${digits}`;
  }
  return null;
}

/**
 * Formats `+250788412390` as `+250 788 412 390` for display.
 */
export function formatPhoneDisplay(phone: string): string {
  const normalized = normalizeRwandaPhone(phone);
  if (!normalized) return phone;
  const local = normalized.slice(4); // 7XXXXXXXX
  return `+250 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 9)}`;
}
