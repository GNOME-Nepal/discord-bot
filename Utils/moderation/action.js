/**
 * Shared flow for warn, timeout, kick and ban:
 * check permissions and hierarchy, act, record a case, log it, reply.
 */
const { MessageFlags } = require('discord.js');
const { CaseLog } = require('./cases');
const { hierarchyError, caseEmbed, notifyUser } = require('./mod');
const { sendLog } = require('../bot/discord-helpers');

let caseLog;
const getCaseLog = () => (caseLog ??= new CaseLog());

const fail = (interaction, content) =>
  interaction.reply({ content, flags: MessageFlags.Ephemeral });

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {object} action
 * @param {string} action.type - warn, timeout, kick, ban
 * @param {string} action.verb - shown in the DM, e.g. "kicked"
 * @param {bigint} action.permission - needed by the caller and the bot
 * @param {string} action.permissionName - shown in errors
 * @param {boolean} [action.memberRequired=true] - false for ban by ID
 * @param {Function} action.apply - (target, reason) => Promise, does the action
 * @param {number} [action.duration]
 */
async function runModAction(interaction, action) {
  const { guild } = interaction;
  if (!guild) return fail(interaction, 'This command only works in a server.');

  if (!interaction.memberPermissions?.has(action.permission)) {
    return fail(
      interaction,
      `You need the **${action.permissionName}** permission.`,
    );
  }
  const me = guild.members.me;
  if (!me.permissions.has(action.permission)) {
    return fail(
      interaction,
      `I need the **${action.permissionName}** permission.`,
    );
  }

  const user = interaction.options.getUser('user', true);
  const member = interaction.options.getMember('user');
  const reason = interaction.options.getString('reason');

  if (!member && action.memberRequired !== false) {
    return fail(interaction, `${user} is not in this server.`);
  }
  if (member) {
    const blocked = hierarchyError(
      { guild, caller: interaction.member, me },
      member,
    );
    if (blocked) return fail(interaction, blocked);
  }

  await interaction.deferReply();

  // Kick/ban: DM first, while the bot still shares a server with the member.
  const dm = () =>
    notifyUser(user, guild, action.verb, reason, action.duration);
  const dmFirst = action.type === 'kick' || action.type === 'ban';
  let dmSent = dmFirst && member ? await dm() : undefined;
  try {
    await action.apply(member ?? user, reason);
    if (!dmFirst) dmSent = await dm();
  } catch (error) {
    await interaction.deleteReply().catch(() => {});
    return interaction.followUp({
      content: `Could not ${action.type} ${user}: ${error.message}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const entry = getCaseLog().add({
    guildId: guild.id,
    userId: user.id,
    moderatorId: interaction.user.id,
    type: action.type,
    reason,
    duration: action.duration,
  });
  const embed = caseEmbed(entry, { user, moderator: interaction.user, dmSent });
  await sendLog(interaction.client, { embeds: [embed] });
  return interaction.editReply({
    embeds: [embed],
    allowedMentions: { parse: [] },
  });
}

module.exports = { runModAction, getCaseLog };
