/**
 * Suggestions: numbered ideas with one up/down vote per member and a status
 * set by staff. Stored in DATA_DIR/suggestions.json.
 */
const { openStore } = require('../bot/store');

const STATUSES = {
  open: { label: 'Open for votes', color: 0x62a0ea, emoji: '💡' },
  review: { label: 'Under review', color: 0xf6d32d, emoji: '🔎' },
  planned: { label: 'Planned', color: 0x9141ac, emoji: '🗓️' },
  approved: { label: 'Approved', color: 0x33d17a, emoji: '✅' },
  done: { label: 'Done', color: 0x26a269, emoji: '🎉' },
  declined: { label: 'Declined', color: 0xe01b24, emoji: '❌' },
};

/**
 * Apply a vote. Voting the same way again removes the vote; voting the
 * other way switches it. Returns a new votes object.
 * @param {{up: string[], down: string[]}} votes
 * @param {string} userId
 * @param {'up'|'down'} direction
 */
function applyVote(votes, userId, direction) {
  const other = direction === 'up' ? 'down' : 'up';
  const next = {
    up: votes.up.filter((id) => id !== userId),
    down: votes.down.filter((id) => id !== userId),
  };
  const already = votes[direction].includes(userId);
  if (!already) next[direction].push(userId);
  next[other] = next[other].filter((id) => id !== userId);
  return next;
}

const score = (votes) => votes.up.length - votes.down.length;

class SuggestionStore {
  constructor(store = openStore('suggestions', { counter: 0, items: {} })) {
    this.store = store;
  }

  create({ authorId, text, now = Date.now() }) {
    return this.store.update((data) => {
      data.counter += 1;
      const item = {
        number: data.counter,
        authorId,
        text,
        status: 'open',
        note: '',
        votes: { up: [], down: [] },
        createdAt: now,
      };
      data.items[item.number] = item;
      return item;
    });
  }

  get(number) {
    return this.store.read().items[number] ?? null;
  }

  /** Change one suggestion with fn(item); returns the item or null. */
  change(number, fn) {
    return this.store.update((data) => {
      const item = data.items[number];
      if (!item) return null;
      fn(item);
      return item;
    });
  }

  vote(number, userId, direction) {
    return this.change(number, (item) => {
      item.votes = applyVote(item.votes, userId, direction);
    });
  }

  setStatus(number, status, note, staffId) {
    return this.change(number, (item) => {
      Object.assign(item, { status, note: note ?? '', reviewedBy: staffId });
    });
  }
}

module.exports = { STATUSES, applyVote, score, SuggestionStore };
