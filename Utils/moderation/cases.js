/**
 * Moderation cases
 * ================
 * Every moderation action gets a case number that counts up per server and
 * is never reused. Stored in DATA_DIR/cases.json.
 */
const { openStore } = require('../bot/store');

const MAX_REASON = 500;
const cleanReason = (reason) =>
  (reason || 'No reason provided').toString().slice(0, MAX_REASON);

class CaseLog {
  /** @param {import('../bot/store').JsonStore} store */
  constructor(store = openStore('cases', { guilds: {} })) {
    this.store = store;
  }

  /**
   * Record an action and return the new case.
   * @param {object} entry
   * @param {string} entry.guildId
   * @param {string} entry.userId - the member acted on
   * @param {string} entry.moderatorId
   * @param {string} entry.type - warn, timeout, kick, ban, unban
   * @param {string} [entry.reason]
   * @param {number} [entry.duration] - milliseconds, for timeouts
   */
  add({ guildId, userId, moderatorId, type, reason, duration }) {
    return this.store.update((data) => {
      data.guilds ??= {};
      const guild = (data.guilds[guildId] ??= { counter: 0, cases: [] });
      guild.counter += 1;
      const entry = {
        case: guild.counter,
        type,
        userId,
        moderatorId,
        reason: cleanReason(reason),
        createdAt: new Date().toISOString(),
      };
      if (duration) entry.duration = duration;
      guild.cases.push(entry);
      return entry;
    });
  }

  get(guildId, number) {
    const guild = this.store.read().guilds?.[guildId];
    return guild?.cases.find((c) => c.case === number) ?? null;
  }

  /** Cases for one member, newest first. */
  forUser(guildId, userId) {
    const guild = this.store.read().guilds?.[guildId];
    return (guild?.cases ?? []).filter((c) => c.userId === userId).reverse();
  }

  /** Most recent cases in the server, newest first. */
  recent(guildId, limit = 10) {
    const guild = this.store.read().guilds?.[guildId];
    return (guild?.cases ?? []).slice(-limit).reverse();
  }
}

module.exports = { CaseLog, cleanReason, MAX_REASON };
