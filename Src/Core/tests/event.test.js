const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseEventTime } = require('../../../Utils/bot/eventTime');

test('parses Nepal time (+05:45) into UTC', () => {
  const { date } = parseEventTime('2026-12-20', '18:30');
  assert.equal(date.toISOString(), '2026-12-20T12:45:00.000Z');
});

test('accepts single digit hours and other offsets', () => {
  assert.equal(
    parseEventTime('2026-01-05', '9:05', '+00:00').date.toISOString(),
    '2026-01-05T09:05:00.000Z',
  );
  assert.equal(
    parseEventTime('2026-01-05', '23:00', '-05:00').date.toISOString(),
    '2026-01-06T04:00:00.000Z',
  );
});

test('rejects bad formats and impossible dates', () => {
  assert.match(parseEventTime('20/12/2026', '18:30').error, /YYYY-MM-DD/);
  assert.match(parseEventTime('2026-12-20', '6pm').error, /HH:MM/);
  assert.match(parseEventTime('2026-12-20', '24:00').error, /HH:MM/);
  assert.match(parseEventTime('2026-02-30', '10:00').error, /does not exist/);
  assert.match(parseEventTime('2026-12-20', '10:00', 'NPT').error, /offset/);
});
