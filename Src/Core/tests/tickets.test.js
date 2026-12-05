const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JsonStore } = require('../../../Utils/bot/store');
const {
  ticketName,
  formatTranscript,
  TicketStore,
  canClose,
} = require('../../../Utils/community/tickets');

const tempStore = () =>
  new TicketStore(
    new JsonStore(
      path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tk-')), 't.json'),
      { counter: 0, items: {} },
    ),
  );

test('ticket names are safe thread names', () => {
  assert.equal(ticketName(3, 'Prarambha.369'), 'ticket-3-prarambha369');
  assert.ok(ticketName(1, 'x'.repeat(200)).length <= 100);
});

test('one open ticket per member; closing frees the slot', () => {
  const s = tempStore();
  const t = s.create({ threadId: 'th1', openerId: 'u', topic: 'help' });
  assert.equal(t.number, 1);
  assert.equal(s.openFor('u').threadId, 'th1');
  assert.equal(s.nextNumber(), 2);
  assert.equal(s.close('th1', 'mod', 'solved').status, 'closed');
  assert.equal(s.openFor('u'), null);
  assert.equal(s.close('th1', 'mod'), null, 'cannot close twice');
});

test('only the opener or staff can close', () => {
  const ticket = { openerId: 'u' };
  assert.ok(canClose(ticket, 'u', false));
  assert.ok(canClose(ticket, 'mod', true));
  assert.ok(!canClose(ticket, 'other', false));
  assert.ok(!canClose(null, 'u', true));
});

test('transcript lists messages oldest first with attachments', () => {
  const text = formatTranscript(
    [
      {
        createdAt: Date.UTC(2026, 0, 1, 10, 5),
        author: { tag: 'mod' },
        content: 'How can I help?',
      },
      {
        createdAt: Date.UTC(2026, 0, 1, 10, 0),
        author: { tag: 'bot', bot: true },
        content: '[embed]',
      },
      {
        createdAt: Date.UTC(2026, 0, 1, 10, 7),
        author: { tag: 'user' },
        content: 'Screenshot',
        attachments: ['https://cdn/x.png'],
      },
    ],
    { title: 'Ticket #1: help' },
  );
  const lines = text.split('\n');
  assert.equal(lines[0], 'Ticket #1: help');
  assert.match(lines[3], /bot \(bot\)/);
  assert.match(lines[4], /2026-01-01 10:05 UTC\] mod: How can I help\?/);
  assert.match(lines[5], /attachments: https:\/\/cdn\/x.png/);
});
