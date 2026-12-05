/**
 * Moderation helpers: durations, role hierarchy checks and embeds.
 */
const { EmbedBuilder } = require('discord.js');
const { cleanReason } = require('./cases');

const MAX_TIMEOUT = 28 * 24 * 60 * 60 * 1000; // Discord's limit
const UNITS = { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000 };

/** Parse "10m", "1h30m", "2d", "1w" into milliseconds, or null. */
function parseDuration(input) {
  if (!input) return null;
  const text = input.toLowerCase().replace(/\s+/g, '');
  if (!/^(\d+[smhdw])+$/.test(text)) return null;
  let total = 0;
  for (const [, amount, unit] of text.matchAll(/(\d+)([smhdw])/g)) {
    total += Number(amount) * UNITS[unit];
  }
  return total > 0 ? total : null;
}

function formatDuration(ms) {
  const parts = [];
  for (const unit of ['d', 'h', 'm', 's']) {
    const value = Math.floor(ms / UNITS[unit]);
    if (value) parts.push(`${value}${unit}`);
    ms -= value * UNITS[unit];
  }
  return parts.join(' ') || '0s';
}

/**
 * Why `target` cannot be moderated by the caller or the bot, or null.
 * Both the caller and the bot must have a higher top role than the target.
 * @param {object} ctx - { guild, caller: GuildMember, me: GuildMember }
 * @param {object} target - GuildMember
 */
function hierarchyError({ guild, caller, me }, target) {
  if (target.id === caller.id) return "You can't use this on yourself.";
  if (target.id === me.id) return "I can't use this on myself.";
  if (target.id === guild.ownerId)
    return "The server owner can't be moderated.";

  const targetTop = target.roles.highest.position;
  if (
    caller.id !== guild.ownerId &&
    targetTop >= caller.roles.highest.position
  ) {
    return "That member's highest role is equal to or above yours.";
  }
  if (targetTop >= me.roles.highest.position) {
    return "That member's highest role is equal to or above mine. Move my role higher and try again.";
  }
  return null;
}

const COLORS = {
  warn: 0xf6d32d,
  timeout: 0xff7800,
  kick: 0xe66100,
  ban: 0xe01b24,
  unban: 0x33d17a,
};

const TITLES = {
  warn: '⚠️ Member warned',
  timeout: '⏳ Member timed out',
  kick: '👢 Member kicked',
  ban: '🔨 Member banned',
  unban: '✅ Member unbanned',
};

/** Embed for a recorded case, used for the reply and the log channel. */
function caseEmbed(entry, { user, moderator, dmSent } = {}) {
  const embed = new EmbedBuilder()
    .setColor(COLORS[entry.type] ?? 0x62a0ea)
    .setTitle(`${TITLES[entry.type] ?? entry.type} · Case #${entry.case}`)
    .addFields(
      {
        name: 'Member',
        value: `${user ?? `<@${entry.userId}>`} (\`${entry.userId}\`)`,
        inline: true,
      },
      {
        name: 'Moderator',
        value: `${moderator ?? `<@${entry.moderatorId}>`}`,
        inline: true,
      },
      { name: 'Reason', value: cleanReason(entry.reason) },
    )
    .setTimestamp(new Date(entry.createdAt));
  if (entry.duration) {
    embed.addFields({
      name: 'Duration',
      value: formatDuration(entry.duration),
      inline: true,
    });
  }
  if (dmSent === false)
    embed.setFooter({ text: 'The member could not be DMed' });
  return embed;
}

/** Best effort DM to the member. Resolves to true when it was delivered. */
async function notifyUser(user, guild, action, reason, duration) {
  const embed = new EmbedBuilder()
    .setColor(0xff7800)
    .setTitle(`You were ${action} in ${guild.name}`.slice(0, 256))
    .addFields({ name: 'Reason', value: cleanReason(reason) });
  if (duration) {
    embed.addFields({ name: 'Duration', value: formatDuration(duration) });
  }
  return user
    .send({ embeds: [embed] })
    .then(() => true)
    .catch(() => false);
}

module.exports = {
  MAX_TIMEOUT,
  parseDuration,
  formatDuration,
  hierarchyError,
  caseEmbed,
  notifyUser,
};
