/**
 * GitHub feed
 * ===========
 * Turns the org's public events into feed items: published releases and
 * issues that are opened with, or later given, the feed label
 * ("good first issue" by default).
 *
 * One request per poll (GET /orgs/:org/events) with an ETag, so a poll with
 * nothing new returns 304 and does not count against the rate limit.
 * Seen item IDs are stored so nothing is posted twice, even after a restart.
 */
const { openStore } = require('../bot/store');

const MAX_SEEN = 1000;

const hasLabel = (labels = [], label) =>
  labels.some((l) => (l.name ?? l).toLowerCase() === label.toLowerCase());

/**
 * @param {Array} events - GitHub event objects, newest first (API order)
 * @param {string} label - issue label to watch
 * @returns {Array} feed items, oldest first, one per release/issue
 */
function extractFeedItems(events, label) {
  const items = new Map();
  for (const event of [...events].reverse()) {
    const repo = event.repo?.name ?? '';
    const p = event.payload ?? {};

    if (
      event.type === 'ReleaseEvent' &&
      p.action === 'published' &&
      p.release
    ) {
      if (p.release.draft) continue;
      const tag = p.release.tag_name ?? '';
      items.set(`release:${p.release.id}`, {
        id: `release:${p.release.id}`,
        kind: 'release',
        repo,
        title: p.release.name || tag,
        tag,
        url:
          p.release.html_url ??
          `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`,
        author: p.release.author?.login ?? event.actor?.login,
        body: p.release.body ?? '',
        prerelease: Boolean(p.release.prerelease),
        createdAt: p.release.published_at ?? event.created_at,
      });
    }

    if (event.type === 'IssuesEvent' && p.issue && !p.issue.pull_request) {
      // Labeled events carry the label at the top level (`label`, `labels`);
      // some payloads are trimmed, so check every place a label can be.
      const labels = [...(p.issue.labels ?? []), ...(p.labels ?? [])];
      const labelled =
        (p.action === 'opened' && hasLabel(labels, label)) ||
        (p.action === 'labeled' && hasLabel([p.label ?? {}], label));
      if (!labelled || p.issue.state === 'closed') continue;
      items.set(`issue:${p.issue.id}`, {
        id: `issue:${p.issue.id}`,
        kind: 'issue',
        repo,
        title: p.issue.title ?? `Issue #${p.issue.number}`,
        number: p.issue.number,
        url:
          p.issue.html_url ??
          `https://github.com/${repo}/issues/${p.issue.number}`,
        author: p.issue.user?.login,
        body: p.issue.body ?? '',
        labels: [...new Set(labels.map((l) => l.name ?? l))],
        createdAt: p.issue.created_at ?? event.created_at,
      });
    }
  }
  return [...items.values()];
}

/** Items whose IDs are not in `seen`. */
const selectNew = (items, seen) => {
  const known = new Set(seen);
  return items.filter((item) => !known.has(item.id));
};

/** Add IDs to the seen list, keeping only the most recent MAX_SEEN. */
const rememberSeen = (seen, ids) => [...seen, ...ids].slice(-MAX_SEEN);

class FeedState {
  constructor(
    store = openStore('github-feed', {
      etag: null,
      seen: [],
      initialized: false,
    }),
  ) {
    this.store = store;
  }
  get() {
    return this.store.read();
  }
  save(changes) {
    this.store.update((data) => Object.assign(data, changes));
  }
}

/**
 * Poll once. On the very first poll everything already there is marked
 * seen without posting, so the channel is not flooded with old items.
 * @returns {Promise<Array>} items that were posted
 */
async function pollFeed({ github, org, label, state, post }) {
  const current = state.get();
  const res = await github.listOrgEvents(org, current.etag);
  if (res.status === 304 || !res.data) return [];

  const items = extractFeedItems(res.data, label);
  const fresh = current.initialized ? selectNew(items, current.seen) : [];

  const posted = [];
  for (const item of fresh) {
    try {
      await post(item);
      posted.push(item.id);
    } catch (error) {
      console.warn(
        `[WARN] GitHub feed: could not post ${item.id}: ${error.message}`,
      );
    }
  }

  const skipped = current.initialized ? [] : items.map((i) => i.id);
  // If a post failed, keep the old ETag so the next poll gets the events
  // again (instead of a 304) and retries the unposted item.
  const allPosted = posted.length === fresh.length;
  state.save({
    etag: allPosted ? (res.etag ?? null) : current.etag,
    initialized: true,
    seen: rememberSeen(current.seen, [...skipped, ...posted]),
  });
  return fresh.filter((i) => posted.includes(i.id));
}

module.exports = {
  extractFeedItems,
  selectNew,
  rememberSeen,
  pollFeed,
  FeedState,
  MAX_SEEN,
};
