/**
 * Minimal GitHub REST client for role sync and the feed.
 *
 * - Works without a token (60 requests/hour per IP). GITHUB_TOKEN raises the
 *   limit to 5000/hour and is needed to check write access.
 * - Remembers the rate limit and refuses to call GitHub while it is used up,
 *   instead of hammering the API.
 * - Supports ETags, so unchanged polls return 304 and do not count against
 *   the limit.
 */
const API = 'https://api.github.com';

class RateLimitError extends Error {
  constructor(resetAt) {
    super(
      `GitHub rate limit reached; resets <t:${Math.ceil(resetAt / 1000)}:R>`,
    );
    this.resetAt = resetAt;
  }
}

class GitHubClient {
  /**
   * @param {object} [options]
   * @param {string} [options.token]
   * @param {Function} [options.fetch] - injectable for tests
   */
  constructor({ token = '', fetch: fetchImpl = globalThis.fetch } = {}) {
    this.token = token;
    this.fetch = fetchImpl;
    this.resetAt = 0;
    this.repoCache = new Map(); // org -> { at, repos }
  }

  get hasToken() {
    return Boolean(this.token);
  }

  /**
   * GET a path. Returns { status, data, etag }. 404 returns data null.
   * @param {string} path - e.g. /users/octocat
   * @param {object} [options]
   * @param {string} [options.etag] - send If-None-Match
   */
  async get(path, { etag } = {}) {
    if (Date.now() < this.resetAt) throw new RateLimitError(this.resetAt);
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'gnome-nepal-discord-bot',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (etag) headers['If-None-Match'] = etag;

    const res = await this.fetch(`${API}${path}`, { headers });
    const remaining = Number(res.headers.get('x-ratelimit-remaining'));
    const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
    if (remaining === 0 && reset) this.resetAt = reset;

    if (res.status === 304) return { status: 304, data: null, etag };
    if (res.status === 404) return { status: 404, data: null };
    if ((res.status === 403 || res.status === 429) && remaining === 0) {
      throw new RateLimitError(this.resetAt);
    }
    if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
    if (res.status === 204) return { status: 204, data: null }; // no body
    return {
      status: res.status,
      data: await res.json(),
      etag: res.headers.get('etag') ?? undefined,
    };
  }

  async getUser(login) {
    return (await this.get(`/users/${encodeURIComponent(login)}`)).data;
  }

  async listGists(login) {
    const { data } = await this.get(
      `/users/${encodeURIComponent(login)}/gists?per_page=30`,
    );
    return data ?? [];
  }

  /** Number of merged pull requests by `login` in any repo of `org`. */
  async countMergedPrs(org, login) {
    const q = encodeURIComponent(`is:pr is:merged org:${org} author:${login}`);
    const { data } = await this.get(`/search/issues?q=${q}&per_page=1`);
    return data?.total_count ?? 0;
  }

  /**
   * Is `login` a member of `org`? Without a token only public members are
   * visible; with an org member's token private members are visible too.
   */
  async isOrgMember(org, login) {
    const { status } = await this.get(
      `/orgs/${encodeURIComponent(org)}/members/${encodeURIComponent(login)}`,
    );
    return status === 204;
  }

  /** Non-archived repositories of the org, cached for 6 hours. */
  async listOrgRepos(org) {
    const cached = this.repoCache.get(org);
    if (cached && Date.now() - cached.at < 6 * 3600 * 1000) return cached.repos;
    const { data } = await this.get(
      `/orgs/${encodeURIComponent(org)}/repos?per_page=100&type=public`,
    );
    const repos = (data ?? []).filter((r) => !r.archived).map((r) => r.name);
    this.repoCache.set(org, { at: Date.now(), repos });
    return repos;
  }

  /**
   * Does `login` have write (or higher) access to any org repo?
   * Needs a token with push access to the org's repositories; returns null
   * (unknown) without one.
   */
  async hasWriteAccess(org, login) {
    if (!this.token) return null;
    for (const repo of await this.listOrgRepos(org)) {
      try {
        const { data } = await this.get(
          `/repos/${encodeURIComponent(org)}/${encodeURIComponent(repo)}/collaborators/${encodeURIComponent(login)}/permission`,
        );
        if (
          ['admin', 'maintain', 'write'].includes(
            data?.role_name ?? data?.permission,
          )
        ) {
          return true;
        }
      } catch (error) {
        if (error instanceof RateLimitError) throw error;
        return null; // token cannot read permissions
      }
    }
    return false;
  }

  /** Public events of the org (for the feed). Pass the last ETag. */
  async listOrgEvents(org, etag) {
    return this.get(`/orgs/${encodeURIComponent(org)}/events?per_page=100`, {
      etag,
    });
  }
}

let shared;
/** The client used by the bot, configured from GITHUB_TOKEN. */
const getGitHub = () =>
  (shared ??= new GitHubClient({
    token: require('../bot/config-global').GITHUB_TOKEN,
  }));

module.exports = { GitHubClient, RateLimitError, getGitHub };
