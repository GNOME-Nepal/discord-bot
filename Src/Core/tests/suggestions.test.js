const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JsonStore } = require('../../../Utils/bot/store');
const {
  applyVote,
  score,
  SuggestionStore,
} = require('../../../Utils/community/suggestions');
const { buildSuggestionMessage } = require('../../Community/suggest');
const { parseAnswers } = require('../../Community/poll');

const empty = { up: [], down: [] };

test('a member has at most one vote; voting again removes it', () => {
  let v = applyVote(empty, 'a', 'up');
  assert.deepEqual(v, { up: ['a'], down: [] });
  v = applyVote(v, 'a', 'up');
  assert.deepEqual(v, { up: [], down: [] });
});

test('voting the other way switches the vote', () => {
  let v = applyVote(empty, 'a', 'up');
  v = applyVote(v, 'b', 'up');
  v = applyVote(v, 'a', 'down');
  assert.deepEqual(v, { up: ['b'], down: ['a'] });
  assert.equal(score(v), 0);
});

const tempStore = () =>
  new SuggestionStore(
    new JsonStore(
      path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sug-')), 's.json'),
      { counter: 0, items: {} },
    ),
  );

test('suggestions are numbered and keep votes and status', () => {
  const s = tempStore();
  assert.equal(
    s.create({ authorId: 'u', text: 'More GTK workshops' }).number,
    1,
  );
  assert.equal(
    s.create({ authorId: 'u', text: 'Translation sprint' }).number,
    2,
  );
  s.vote(1, 'x', 'up');
  s.vote(1, 'y', 'down');
  s.setStatus(1, 'planned', 'Next month', 'staff');
  const item = s.get(1);
  assert.equal(score(item.votes), 0);
  assert.equal(item.status, 'planned');
  assert.equal(item.note, 'Next month');
  assert.equal(s.setStatus(99, 'done'), null);
});

test('the suggestion message shows status and disables votes when closed', () => {
  const item = {
    number: 3,
    text: 'idea',
    status: 'open',
    note: '',
    votes: { up: ['a'], down: [] },
    createdAt: Date.now(),
  };
  const open = buildSuggestionMessage(item);
  assert.equal(open.components[0].components[0].data.custom_id, 'suggest:up:3');
  assert.equal(open.components[0].components[0].data.label, '1');
  assert.equal(open.components[0].components[0].data.disabled, false);
  const done = buildSuggestionMessage({
    ...item,
    status: 'done',
    note: 'Shipped',
  });
  assert.equal(done.components[0].components[1].data.disabled, true);
  assert.ok(done.embeds[0].data.fields.some((f) => f.value === 'Shipped'));
});

test('poll answers are split, trimmed, deduped and capped at 10', () => {
  assert.deepEqual(parseAnswers('GTK, Translation | docs\nDocs, '), [
    'GTK',
    'Translation',
    'docs',
  ]);
  assert.equal(
    parseAnswers(Array.from({ length: 15 }, (_, i) => `a${i}`).join(','))
      .length,
    10,
  );
  assert.deepEqual(parseAnswers(''), []);
});
