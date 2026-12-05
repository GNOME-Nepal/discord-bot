/**
 * Parse a date and time typed by an organiser into a Date, using a fixed
 * UTC offset (EVENT_TIMEZONE_OFFSET, +05:45 for Nepal).
 */
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const OFFSET = /^[+-](0\d|1[0-4]):[0-5]\d$/;

/**
 * @returns {{ date: Date } | { error: string }}
 */
function parseEventTime(date, time, offset = '+05:45') {
  const d = DATE.exec((date || '').trim());
  if (!d) return { error: 'Use the date format YYYY-MM-DD, e.g. 2026-12-20.' };
  const t = TIME.exec((time || '').trim());
  if (!t) return { error: 'Use the 24 hour time format HH:MM, e.g. 18:30.' };
  if (!OFFSET.test(offset))
    return { error: `Invalid time zone offset ${offset}.` };

  const hh = t[1].padStart(2, '0');
  const parsed = new Date(`${d[1]}-${d[2]}-${d[3]}T${hh}:${t[2]}:00${offset}`);
  // Reject dates JavaScript silently rolls over, such as 2026-02-30.
  const check = new Date(parsed.getTime() + offsetMinutes(offset) * 60000);
  if (
    Number.isNaN(parsed.getTime()) ||
    check.getUTCDate() !== Number(d[3]) ||
    check.getUTCMonth() + 1 !== Number(d[2])
  ) {
    return { error: 'That date does not exist.' };
  }
  return { date: parsed };
}

function offsetMinutes(offset) {
  const sign = offset.startsWith('-') ? -1 : 1;
  const [h, m] = offset.slice(1).split(':').map(Number);
  return sign * (h * 60 + m);
}

module.exports = { parseEventTime, offsetMinutes };
