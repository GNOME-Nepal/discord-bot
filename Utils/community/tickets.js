/**
 * Help tickets: one private thread per request. Stored in
 * DATA_DIR/tickets.json, keyed by thread ID.
 */
const { openStore } = require('../bot/store');

/** Thread name such as "ticket-12-prarambha". */
const ticketName = (number, username) =>
  `ticket-${number}-${(username || 'member').toLowerCase().replace(/[^a-z0-9_-]/g, '')}`.slice(
    0,
    100,
  );

/**
 * Plain text transcript, oldest message first.
 * @param {Array<{createdAt: Date, author: {tag: string, bot?: boolean}, content: string, attachments?: string[]}>} messages
 */
function formatTranscript(messages, { title = 'Ticket transcript' } = {}) {
  const lines = [`${title}`, `${messages.length} messages`, ''];
  for (const m of [...messages].sort((a, b) => a.createdAt - b.createdAt)) {
    const time = new Date(m.createdAt)
      .toISOString()
      .replace('T', ' ')
      .slice(0, 16);
    const files = m.attachments?.length
      ? ` [attachments: ${m.attachments.join(' ')}]`
      : '';
    lines.push(
      `[${time} UTC] ${m.author.tag}${m.author.bot ? ' (bot)' : ''}: ${m.content}${files}`,
    );
  }
  return lines.join('\n');
}

class TicketStore {
  constructor(store = openStore('tickets', { counter: 0, items: {} })) {
    this.store = store;
  }

  /** The open ticket of a member, if any. */
  openFor(userId) {
    return (
      Object.values(this.store.read().items).find(
        (t) => t.openerId === userId && t.status === 'open',
      ) ?? null
    );
  }

  nextNumber() {
    return this.store.read().counter + 1;
  }

  create({ threadId, openerId, topic, now = Date.now() }) {
    return this.store.update((data) => {
      data.counter += 1;
      const ticket = {
        number: data.counter,
        threadId,
        openerId,
        topic,
        status: 'open',
        createdAt: now,
      };
      data.items[threadId] = ticket;
      return ticket;
    });
  }

  get(threadId) {
    return this.store.read().items[threadId] ?? null;
  }

  close(threadId, closedBy, reason, now = Date.now()) {
    return this.store.update((data) => {
      const ticket = data.items[threadId];
      if (!ticket || ticket.status !== 'open') return null;
      Object.assign(ticket, {
        status: 'closed',
        closedBy,
        reason: reason ?? '',
        closedAt: now,
      });
      return ticket;
    });
  }
}

/** May this member close the ticket? The opener or staff. */
const canClose = (ticket, userId, staff) =>
  Boolean(ticket && (ticket.openerId === userId || staff));

module.exports = { ticketName, formatTranscript, TicketStore, canClose };
