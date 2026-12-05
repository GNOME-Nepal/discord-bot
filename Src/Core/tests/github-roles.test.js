const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { JsonStore } = require('../../../Utils/bot/store');
const {
  isValidLogin,
  createCode,
  proofFound,
  decideRoles,
  rolesToAdd,
  fetchFacts,
  LinkStore,
  CODE_TTL,
  SYNC_COOLDOWN,
} = require('../../../Utils/github/roleSync');
const {
  GitHubClient,
  RateLimitError,
} = require('../../../Utils/github/client');

const tempLinks = () =>
  new LinkStore(
    new JsonStore(
      path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'links-')), 'l.json'),
      {
        links: {},
        pending: {},
      },
    ),
  );

test('no merged PRs and not a member: no roles', () => {
  const d = decideRoles({
    mergedPrs: 0,
    isOrgMember: false,
    hasWriteAccess: false,
  });
  assert.equal(d.contributor, false);
  assert.equal(d.maintainer, false);
});

test('a merged PR earns Contributor', () => {
  const d = decideRoles({
    mergedPrs: 3,
    isOrgMember: false,
    hasWriteAccess: false,
  });
  assert.deepEqual([d.contributor, d.maintainer], [true, false]);
});

test('org member with write access earns Maintainer and Contributor', () => {
  const d = decideRoles({
    mergedPrs: 0,
    isOrgMember: true,
    hasWriteAccess: true,
  });
  assert.deepEqual([d.contributor, d.maintainer], [true, true]);
});

test('org member without write access is not a Maintainer', () => {
  const d = decideRoles({
    mergedPrs: 1,
    isOrgMember: true,
    hasWriteAccess: false,
  });
  assert.equal(d.maintainer, false);
});

test('unknown write access (no token) never grants Maintainer and says why', () => {
  const d = decideRoles({
    mergedPrs: 1,
    isOrgMember: true,
    hasWriteAccess: null,
  });
  assert.equal(d.maintainer, false);
  assert.match(d.notes.join(), /GITHUB_TOKEN/);
});

test('write access without org membership is not enough', () => {
  const d = decideRoles({
    mergedPrs: 0,
    isOrgMember: false,
    hasWriteAccess: true,
  });
  assert.equal(d.maintainer, false);
});

test('only adds missing, configured roles', () => {
  const ids = { contributor: 'C', maintainer: 'M' };
  const both = { contributor: true, maintainer: true };
  assert.deepEqual(rolesToAdd(both, new Set(), ids), ['C', 'M']);
  assert.deepEqual(rolesToAdd(both, new Set(['C']), ids), ['M']);
  assert.deepEqual(
    rolesToAdd(both, new Set(), { contributor: 'C', maintainer: '' }),
    ['C'],
  );
  assert.deepEqual(
    rolesToAdd({ contributor: false, maintainer: false }, new Set(), ids),
    [],
  );
});

test('proof is found in the bio or a gist description', () => {
  const code = createCode();
  assert.match(code, /^gnome-nepal-[0-9a-f]{8}$/);
  assert.ok(proofFound({ bio: `hi ${code}` }, code));
  assert.ok(proofFound({ bio: '', gists: [{ description: code }] }, code));
  assert.ok(
    !proofFound({ bio: 'nothing', gists: [{ description: null }] }, code),
  );
  assert.ok(!proofFound({ bio: 'x' }, ''));
});

test('validates GitHub usernames', () => {
  assert.ok(isValidLogin('Prarambha369'));
  assert.ok(isValidLogin('a-b'));
  assert.ok(!isValidLogin('-bad'));
  assert.ok(!isValidLogin('bad--name'));
  assert.ok(!isValidLogin('has space'));
});

test('link store: codes expire, logins are unique, sync has a cooldown', () => {
  const links = tempLinks();
  const t0 = 1_000_000;
  links.start('d1', 'octo', t0);
  assert.equal(links.pending('d1', t0 + 1000).login, 'octo');
  assert.equal(links.pending('d1', t0 + CODE_TTL + 1), null);

  links.link('d1', 'Octo', t0);
  assert.equal(links.ownerOf('octo'), 'd1');
  assert.equal(links.pending('d1', t0), null);

  assert.equal(links.cooldownLeft('d1', t0), 0);
  links.markSynced('d1', {}, t0);
  assert.equal(links.cooldownLeft('d1', t0 + 1000), SYNC_COOLDOWN - 1000);
  assert.equal(links.cooldownLeft('d1', t0 + SYNC_COOLDOWN), 0);

  assert.equal(links.unlink('d1'), true);
  assert.equal(links.ownerOf('octo'), null);
});

/** Fake fetch answering from a path → { status, body, headers } table. */
const fakeFetch =
  (routes, calls = []) =>
  async (url, { headers }) => {
    const path = url.replace('https://api.github.com', '');
    calls.push({ path, headers });
    const route = routes[path] ?? { status: 404 };
    const h = new Map(Object.entries(route.headers ?? {}));
    return {
      status: route.status ?? 200,
      ok: (route.status ?? 200) < 400,
      headers: { get: (k) => h.get(k.toLowerCase()) ?? null },
      json: async () => {
        if ((route.status ?? 200) === 204)
          throw new SyntaxError('Unexpected end of JSON input');
        return route.body;
      },
    };
  };

test('fetchFacts checks merged PRs, membership and write access', async () => {
  const q = encodeURIComponent('is:pr is:merged org:GNOME-Nepal author:octo');
  const github = new GitHubClient({
    token: 't',
    fetch: fakeFetch({
      [`/search/issues?q=${q}&per_page=1`]: { body: { total_count: 2 } },
      '/orgs/GNOME-Nepal/members/octo': { status: 204 },
      '/orgs/GNOME-Nepal/repos?per_page=100&type=public': {
        body: [
          { name: 'website', archived: false },
          { name: 'old', archived: true },
        ],
      },
      '/repos/GNOME-Nepal/website/collaborators/octo/permission': {
        body: { permission: 'write', role_name: 'write' },
      },
    }),
  });
  const facts = await fetchFacts(github, 'GNOME-Nepal', 'octo');
  assert.deepEqual(facts, {
    mergedPrs: 2,
    isOrgMember: true,
    hasWriteAccess: true,
  });
});

test('without a token write access is unknown and costs no requests', async () => {
  const calls = [];
  const github = new GitHubClient({ fetch: fakeFetch({}, calls) });
  assert.equal(await github.hasWriteAccess('GNOME-Nepal', 'octo'), null);
  assert.equal(calls.length, 0);
});

test('stops calling GitHub once the rate limit is used up', async () => {
  const calls = [];
  const reset = Math.floor(Date.now() / 1000) + 600;
  const github = new GitHubClient({
    fetch: fakeFetch(
      {
        '/users/octo': {
          status: 403,
          headers: {
            'x-ratelimit-remaining': '0',
            'x-ratelimit-reset': String(reset),
          },
        },
      },
      calls,
    ),
  });
  await assert.rejects(github.getUser('octo'), RateLimitError);
  await assert.rejects(github.getUser('octo'), RateLimitError);
  assert.equal(calls.length, 1);
});
