/**
 * GNOME Nepal Discord Bot - Discord Helpers
 * =========================================
 * Small helpers shared by the community features.
 */
const { MessageFlags, PermissionFlagsBits } = require('discord.js');

/** Discord IDs are 17-20 digit numbers; anything else is unset. */
const isSnowflake = (id) => typeof id === 'string' && /^\d{17,20}$/.test(id);

/** Fetch a text based channel by ID, or null when unset or unreachable. */
async function fetchChannel(client, id) {
  if (!isSnowflake(id)) return null;
  const channel =
    client.channels.cache.get(id) ??
    (await client.channels.fetch(id).catch(() => null));
  return channel?.isTextBased() ? channel : null;
}

/**
 * Send a message to the moderation log (REPORT_LOG_CHANNEL_ID).
 * Never throws; returns the sent message or null.
 */
async function sendLog(client, payload) {
  const { REPORT_LOG_CHANNEL_ID } = require('./config-global');
  const channel = await fetchChannel(client, REPORT_LOG_CHANNEL_ID);
  if (!channel) return null;
  return channel
    .send({ allowedMentions: { parse: [] }, ...payload })
    .catch((error) => {
      console.warn(
        `[WARN] Could not write to the log channel: ${error.message}`,
      );
      return null;
    });
}

/** Staff = has the Mod role, or can manage messages. */
function isStaff(member) {
  const { MOD_ROLE_ID } = require('./config-global');
  if (!member) return false;
  if (isSnowflake(MOD_ROLE_ID) && member.roles?.cache?.has(MOD_ROLE_ID)) {
    return true;
  }
  return Boolean(member.permissions?.has?.(PermissionFlagsBits.ManageMessages));
}

/** Reply privately, whether or not the interaction was already answered. */
function replyPrivately(interaction, content, extra = {}) {
  const payload = { content, flags: MessageFlags.Ephemeral, ...extra };
  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(payload);
  }
  return interaction.reply(payload);
}

const channelMention = (id, fallback) =>
  isSnowflake(id) ? `<#${id}>` : fallback;

module.exports = {
  isSnowflake,
  fetchChannel,
  sendLog,
  isStaff,
  replyPrivately,
  channelMention,
};
