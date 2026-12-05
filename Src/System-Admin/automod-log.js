/**
 * AutoMod Log
 * ===========
 * Relays AutoMod actions to the moderation log channel
 * (REPORT_LOG_CHANNEL_ID).
 *
 * Needs the AutoModerationExecution intent (not privileged) and the bot must
 * have the Manage Server permission to receive these events.
 *
 * A rule with several actions (block + alert + timeout) fires one event per
 * action; they are merged into one log message.
 */
const {
  EmbedBuilder,
  Events,
  AutoModerationActionType,
} = require('discord.js');
const { sendLog, isSnowflake } = require('../../Utils/bot/discord-helpers');

const MERGE_WINDOW = 3000;
const ACTION_NAMES = {
  [AutoModerationActionType.BlockMessage]: 'Blocked message',
  [AutoModerationActionType.SendAlertMessage]: 'Sent alert',
  [AutoModerationActionType.Timeout]: 'Timed out',
  [AutoModerationActionType.BlockMemberInteraction]: 'Blocked interaction',
};

/** Key that is the same for every action of one AutoMod trigger. */
const triggerKey = (execution) =>
  [
    execution.guild?.id,
    execution.ruleId,
    execution.userId,
    execution.messageId ?? execution.content ?? '',
  ].join(':');

function buildAutoModEmbed(execution, actions) {
  const embed = new EmbedBuilder()
    .setColor(0xc01c28)
    .setTitle('🛡️ AutoMod action')
    .addFields(
      {
        name: 'Member',
        value: `<@${execution.userId}> (\`${execution.userId}\`)`,
        inline: true,
      },
      {
        name: 'Rule',
        value: execution.autoModerationRule?.name ?? `\`${execution.ruleId}\``,
        inline: true,
      },
      { name: 'Action', value: actions.join(', ') || 'Unknown' },
    )
    .setTimestamp();
  if (execution.channelId) {
    embed.addFields({
      name: 'Channel',
      value: `<#${execution.channelId}>`,
      inline: true,
    });
  }
  if (execution.matchedKeyword) {
    embed.addFields({
      name: 'Matched',
      value: `\`${execution.matchedKeyword.slice(0, 100)}\``,
      inline: true,
    });
  }
  if (execution.content) {
    embed.addFields({
      name: 'Content',
      value: execution.content.slice(0, 1000),
    });
  }
  return embed;
}

/** Collects the actions of one trigger, then calls `flush(execution, actions)`. */
function createAutoModRelay(flush, windowMs = MERGE_WINDOW) {
  const pending = new Map();
  return (execution) => {
    const key = triggerKey(execution);
    const name = ACTION_NAMES[execution.action?.type] ?? 'Unknown';
    const entry = pending.get(key);
    if (entry) {
      if (!entry.actions.includes(name)) entry.actions.push(name);
      return;
    }
    const fresh = { execution, actions: [name] };
    pending.set(key, fresh);
    setTimeout(() => {
      pending.delete(key);
      flush(fresh.execution, fresh.actions);
    }, windowMs).unref?.();
  };
}

function initAutoModLog(client, logChannelId) {
  if (!isSnowflake(logChannelId)) {
    console.log('[INFO] AutoMod log disabled: REPORT_LOG_CHANNEL_ID not set');
    return false;
  }
  const relay = createAutoModRelay((execution, actions) =>
    sendLog(client, { embeds: [buildAutoModEmbed(execution, actions)] }),
  );
  client.on(Events.AutoModerationActionExecution, relay);
  return true;
}

module.exports = {
  initAutoModLog,
  createAutoModRelay,
  buildAutoModEmbed,
  triggerKey,
};
