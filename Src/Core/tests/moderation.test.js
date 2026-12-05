const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JsonStore } = require('../../../Utils/bot/store');
const { CaseLog } = require('../../../Utils/moderation/cases');
const {
  parseDuration,
  formatDuration,
  hierarchyError,
  caseEmbed,
} = require('../../../Utils/moderation/mod');
const { createAutoModRelay } = require('../../System-Admin/automod-log');

const tempStore = () =>
  new JsonStore(
    path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cases-')), 'cases.json'),
    { guilds: {} },
  );

const base = { moderatorId: 'mod', reason: 'spam' };

test('case numbers count up per server', () => {
  const log = new CaseLog(tempStore());
  assert.equal(
    log.add({ ...base, guildId: 'g1', userId: 'a', type: 'warn' }).case,
    1,
  );
  assert.equal(
    log.add({ ...base, guildId: 'g1', userId: 'b', type: 'kick' }).case,
    2,
  );
  assert.equal(
    log.add({ ...base, guildId: 'g2', userId: 'a', type: 'warn' }).case,
    1,
  );
  assert.equal(
    log.add({ ...base, guildId: 'g1', userId: 'a', type: 'ban' }).case,
    3,
  );
});

test('case numbers survive a restart and are never reused', () => {
  const store = tempStore();
  new CaseLog(store).add({ ...base, guildId: 'g', userId: 'a', type: 'warn' });
  new CaseLog(store).add({ ...base, guildId: 'g', userId: 'a', type: 'warn' });
  const reopened = new CaseLog(new JsonStore(store.file, { guilds: {} }));
  assert.equal(
    reopened.add({ ...base, guildId: 'g', userId: 'b', type: 'kick' }).case,
    3,
  );
});

test('looks up cases by number, member and recency', () => {
  const log = new CaseLog(tempStore());
  log.add({ ...base, guildId: 'g', userId: 'a', type: 'warn' });
  log.add({ ...base, guildId: 'g', userId: 'b', type: 'warn' });
  log.add({
    ...base,
    guildId: 'g',
    userId: 'a',
    type: 'timeout',
    duration: 600000,
  });
  assert.equal(log.get('g', 2).userId, 'b');
  assert.equal(log.get('g', 9), null);
  assert.deepEqual(
    log.forUser('g', 'a').map((c) => c.case),
    [3, 1],
  );
  assert.deepEqual(
    log.recent('g', 2).map((c) => c.case),
    [3, 2],
  );
  assert.equal(log.get('g', 3).duration, 600000);
});

test('reasons default and are capped at 500 characters', () => {
  const log = new CaseLog(tempStore());
  assert.equal(
    log.add({ guildId: 'g', userId: 'a', moderatorId: 'm', type: 'warn' })
      .reason,
    'No reason provided',
  );
  const long = log.add({
    ...base,
    guildId: 'g',
    userId: 'a',
    type: 'warn',
    reason: 'x'.repeat(900),
  });
  assert.equal(long.reason.length, 500);
});

test('parses and formats durations', () => {
  assert.equal(parseDuration('10m'), 600000);
  assert.equal(parseDuration('1h30m'), 5400000);
  assert.equal(parseDuration('2d'), 172800000);
  assert.equal(parseDuration('soon'), null);
  assert.equal(parseDuration('0m'), null);
  assert.equal(formatDuration(5400000), '1h 30m');
});

const member = (id, position) => ({ id, roles: { highest: { position } } });
const ctx = (callerPos, botPos) => ({
  guild: { ownerId: 'owner' },
  caller: member('caller', callerPos),
  me: member('bot', botPos),
});

test('both the caller and the bot must outrank the target', () => {
  assert.equal(hierarchyError(ctx(10, 10), member('t', 5)), null);
  assert.match(hierarchyError(ctx(5, 10), member('t', 5)), /above yours/);
  assert.match(hierarchyError(ctx(10, 5), member('t', 5)), /above mine/);
});

test('blocks self, the bot and the owner; the owner bypasses the role check', () => {
  assert.match(hierarchyError(ctx(10, 10), member('caller', 1)), /yourself/);
  assert.match(hierarchyError(ctx(10, 10), member('bot', 1)), /myself/);
  assert.match(hierarchyError(ctx(10, 10), member('owner', 1)), /owner/);
  const ownerCtx = { ...ctx(1, 10), caller: member('owner', 1) };
  assert.equal(hierarchyError(ownerCtx, member('t', 5)), null);
});

test('case embed shows the number, member and duration', () => {
  const { data } = caseEmbed({
    case: 7,
    type: 'timeout',
    userId: '1',
    moderatorId: '2',
    reason: 'spam',
    duration: 600000,
    createdAt: new Date().toISOString(),
  });
  assert.match(data.title, /Case #7/);
  assert.ok(
    data.fields.some((f) => f.name === 'Duration' && f.value === '10m'),
  );
});

test('AutoMod actions of one trigger are merged into one log entry', async () => {
  const flushed = [];
  const relay = createAutoModRelay(
    (execution, actions) => flushed.push(actions),
    20,
  );
  const exec = (type, messageId = 'm1') => ({
    guild: { id: 'g' },
    ruleId: 'r',
    userId: 'u',
    messageId,
    action: { type },
  });
  relay(exec(1));
  relay(exec(2));
  relay(exec(3));
  relay(exec(1, 'm2'));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(flushed.length, 2);
  assert.deepEqual(flushed[0], ['Blocked message', 'Sent alert', 'Timed out']);
});
