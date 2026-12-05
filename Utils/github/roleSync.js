/**
 * GitHub role sync
 * ================
 * Links a Discord member to a GitHub account and decides which roles the
 * account earns in the GitHub org:
 *   Contributor  at least one merged pull request in an org repository
 *   Maintainer   org member with write access to an org repository
 *
 * Verification needs no OAuth: the member puts a one-time code in their
 * GitHub bio or in the description of a public gist, and the bot reads it
 * through the public API.
 *
 * Roles are only ever added, never removed, so roles given by hand stay.
 */
const crypto = require('crypto');
const { openStore } = require('../bot/store');

const CODE_TTL = 60 * 60 * 1000; // a code is valid for one hour
const SYNC_COOLDOWN = 10 * 60 * 1000; // one GitHub check per member per 10 min
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

const isValidLogin = (login) => LOGIN.test(login ?? '');
const createCode = () => `gnome-nepal-${crypto.randomBytes(4).toString('hex')}`;

/** Is the code in the bio or in a public gist's description? */
function proofFound({ bio, gists = [] }, code) {
  if (!code) return false;
  if (bio && bio.includes(code)) return true;
  return gists.some((g) => (g.description ?? '').includes(code));
}

/**
 * Decide the roles for a GitHub account.
 * @param {object} facts
 * @param {number} facts.mergedPrs
 * @param {boolean} facts.isOrgMember
 * @param {boolean|null} facts.hasWriteAccess - null when unknown (no token)
 */
function decideRoles({ mergedPrs, isOrgMember, hasWriteAccess }) {
  const maintainer = Boolean(isOrgMember && hasWriteAccess === true);
  const contributor = maintainer || mergedPrs > 0;
  const notes = [];
  if (!contributor) notes.push('no merged pull requests in the org yet');
  if (isOrgMember && hasWriteAccess === null) {
    notes.push('write access could not be checked (needs GITHUB_TOKEN)');
  }
  return { contributor, maintainer, notes };
}

/** Role IDs to add given a decision and what the member already has. */
function rolesToAdd(decision, currentRoleIds, roleIds) {
  const wanted = [];
  if (decision.contributor && roleIds.contributor)
    wanted.push(roleIds.contributor);
  if (decision.maintainer && roleIds.maintainer)
    wanted.push(roleIds.maintainer);
  return wanted.filter((id) => !currentRoleIds.has(id));
}

class LinkStore {
  constructor(store = openStore('github-links', { links: {}, pending: {} })) {
    this.store = store;
  }

  /** Start verification: remember the login and a new code. */
  start(discordId, login, now = Date.now()) {
    return this.store.update((data) => {
      const code = createCode();
      data.pending[discordId] = { login, code, createdAt: now };
      return code;
    });
  }

  pending(discordId, now = Date.now()) {
    const entry = this.store.read().pending[discordId];
    if (!entry || now - entry.createdAt > CODE_TTL) return null;
    return entry;
  }

  get(discordId) {
    return this.store.read().links[discordId] ?? null;
  }

  /** Discord ID already linked to this GitHub login, if any. */
  ownerOf(login) {
    const lower = login.toLowerCase();
    const found = Object.entries(this.store.read().links).find(
      ([, link]) => link.login.toLowerCase() === lower,
    );
    return found?.[0] ?? null;
  }

  link(discordId, login, now = Date.now()) {
    this.store.update((data) => {
      delete data.pending[discordId];
      data.links[discordId] = { login, verifiedAt: now, lastSync: 0 };
    });
  }

  unlink(discordId) {
    return this.store.update((data) => {
      const had = Boolean(data.links[discordId]);
      delete data.links[discordId];
      delete data.pending[discordId];
      return had;
    });
  }

  /** Milliseconds until this member may sync again (0 = now). */
  cooldownLeft(discordId, now = Date.now()) {
    const link = this.get(discordId);
    if (!link?.lastSync) return 0;
    return Math.max(0, link.lastSync + SYNC_COOLDOWN - now);
  }

  markSynced(discordId, result, now = Date.now()) {
    this.store.update((data) => {
      const link = data.links[discordId];
      if (link) Object.assign(link, { lastSync: now, lastResult: result });
    });
  }
}

/** Gather the facts for a login from GitHub. */
async function fetchFacts(github, org, login) {
  const mergedPrs = await github.countMergedPrs(org, login);
  const isOrgMember = await github.isOrgMember(org, login);
  const hasWriteAccess = isOrgMember
    ? await github.hasWriteAccess(org, login)
    : false;
  return { mergedPrs, isOrgMember, hasWriteAccess };
}

module.exports = {
  CODE_TTL,
  SYNC_COOLDOWN,
  isValidLogin,
  createCode,
  proofFound,
  decideRoles,
  rolesToAdd,
  fetchFacts,
  LinkStore,
};
