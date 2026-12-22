// Must match the server's lists in server/src/utils/constants.js.
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const URGENCY_LEVELS = ['low', 'medium', 'high', 'critical'];

export const URGENCY_TONE = { low: '', medium: 'badge-amber', high: 'badge-red', critical: 'badge-red' };
export const STATUS_TONE = { open: 'badge-amber', fulfilled: 'badge-green', cancelled: '' };

// Today's date in this browser, like 2026-12-31, for date inputs.
export function todayInputValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
