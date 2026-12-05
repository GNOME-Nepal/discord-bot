const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JsonStore } = require('../../../Utils/bot/store');
const {
  extractFeedItems,
  selectNew,
  rememberSeen,
  pollFeed,
  FeedState,
  MAX_SEEN,
} = require('../../../Utils/github/feed');
const { buildFeedEmbed } = require('../../System-Admin/github-feed');

const LABEL = 'good first issue';
const release = (id, extra = {}) => ({
  type: 'ReleaseEvent',
  repo: { name: 'GNOME-Nepal/website' },
  payload: {
    action: 'published',
    release: {
      id,
      name: `v${id}`,
      tag_name: `v${id}`,
      html_url: `https://gh/r/${id}`,
      body: 'notes',
      ...extra,
    },
  },
});
const issue = (id, action, labels, extra = {}) => ({
  type: 'IssuesEvent',
  repo: { name: 'GNOME-Nepal/discord-bot' },
  payload: {
    action,
    label:
      action === 'labeled' ? { name: labels[labels.length - 1] } : undefined,
    issue: {
      id,
      number: id,
      title: `Issue ${id}`,
      html_url: `https://gh/i/${id}`,
      state: 'open',
      labels: labels.map((name) => ({ name })),
      user: { login: 'dev' },
      ...extra,
    },
  },
});

test('extracts releases and good first issues, oldest first', () => {
  const events = [
    issue(3, 'opened', ['Good First Issue']), // newest
    release(2),
    issue(1, 'opened', ['bug']),
  ];
  const items = extractFeedItems(events, LABEL);
  assert.deepEqual(
    items.map((i) => i.id),
    ['release:2', 'issue:3'],
  );
});

test('an issue labelled later is included once', () => {
  const events = [
    issue(5, 'labeled', ['bug', LABEL]),
    issue(5, 'opened', ['bug']),
  ];
  const items = extractFeedItems(events, LABEL);
  assert.deepEqual(
    items.map((i) => i.id),
    ['issue:5'],
  );
});

test('ignores drafts, other labels, pull requests and closed issues', () => {
  const events = [
    release(1, { draft: true }),
    issue(2, 'labeled', ['help wanted']),
    issue(3, 'opened', [LABEL], { pull_request: {} }),
    issue(4, 'labeled', [LABEL], { state: 'closed' }),
    { type: 'PushEvent', repo: { name: 'x' }, payload: {} },
  ];
  assert.deepEqual(extractFeedItems(events, LABEL), []);
});

test('dedupes against seen IDs and caps the seen list', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(
    selectNew(items, ['a', 'c']).map((i) => i.id),
    ['b'],
  );
  const seen = rememberSeen(
    Array.from({ length: MAX_SEEN }, (_, i) => `x${i}`),
    ['new'],
  );
  assert.equal(seen.length, MAX_SEEN);
  assert.equal(seen.at(-1), 'new');
});

const tempState = () =>
  new FeedState(
    new JsonStore(
      path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'feed-')), 'f.json'),
      {
        etag: null,
        seen: [],
        initialized: false,
      },
    ),
  );

test('first poll posts nothing, later polls post only new items once', async () => {
  const state = tempState();
  const posted = [];
  let events = [release(1), issue(2, 'opened', [LABEL])];
  const github = {
    listOrgEvents: async () => ({ status: 200, data: events, etag: 'e1' }),
  };
  const poll = () =>
    pollFeed({
      github,
      org: 'GNOME-Nepal',
      label: LABEL,
      state,
      post: async (i) => posted.push(i.id),
    });

  await poll();
  assert.deepEqual(posted, []);

  events = [release(3), ...events];
  await poll();
  assert.deepEqual(posted, ['release:3']);

  await poll(); // same events again
  assert.deepEqual(posted, ['release:3']);
  assert.equal(state.get().etag, 'e1');
});

test('a 304 response posts nothing and keeps state', async () => {
  const state = tempState();
  state.save({ initialized: true, etag: 'e1', seen: ['release:1'] });
  let sentEtag;
  const github = {
    listOrgEvents: async (org, etag) => ((sentEtag = etag), { status: 304 }),
  };
  const posted = await pollFeed({
    github,
    org: 'o',
    label: LABEL,
    state,
    post: async () => assert.fail(),
  });
  assert.deepEqual(posted, []);
  assert.equal(sentEtag, 'e1');
});

test('an item that fails to post is retried on the next poll', async () => {
  const state = tempState();
  state.save({ initialized: true, seen: [] });
  const github = {
    listOrgEvents: async () => ({ status: 200, data: [release(9)], etag: 'e' }),
  };
  let fail = true;
  const posted = [];
  const post = async (i) => {
    if (fail) throw new Error('missing access');
    posted.push(i.id);
  };
  const warn = console.warn;
  console.warn = () => {};
  await pollFeed({ github, org: 'o', label: LABEL, state, post });
  console.warn = warn;
  fail = false;
  await pollFeed({ github, org: 'o', label: LABEL, state, post });
  assert.deepEqual(posted, ['release:9']);
});

test('reads trimmed labeled payloads and builds fallback URLs', () => {
  const event = {
    type: 'IssuesEvent',
    repo: { name: 'GNOME-Nepal/website' },
    payload: {
      action: 'labeled',
      label: { name: LABEL },
      labels: [{ name: LABEL }],
      issue: { id: 77, number: 12, state: 'open' },
    },
  };
  const [item] = extractFeedItems([event], LABEL);
  assert.equal(item.url, 'https://github.com/GNOME-Nepal/website/issues/12');
  assert.deepEqual(item.labels, [LABEL]);
});

test('builds embeds for releases and issues', () => {
  const [rel, iss] = extractFeedItems(
    [issue(2, 'opened', [LABEL]), release(1)],
    LABEL,
  );
  assert.match(buildFeedEmbed(rel).data.title, /website v1/);
  assert.match(buildFeedEmbed(iss).data.title, /discord-bot#2/);
});
