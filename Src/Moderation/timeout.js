const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  InteractionContextType,
} = require('discord.js');
const { runModAction } = require('../../Utils/moderation/action');
const { parseDuration, MAX_TIMEOUT } = require('../../Utils/moderation/mod');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Time out a member and record a moderation case')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) =>
      o.setName('user').setDescription('Member to time out').setRequired(true),
    )
    .addStringOption((o) =>
      o
        .setName('duration')
        .setDescription('How long, e.g. 10m, 1h, 2d (max 28d)')
        .setRequired(true),
    )
    .addStringOption((o) =>
      o.setName('reason').setDescription('Why').setMaxLength(500),
    ),
  emoji: '⏳',
  execute(interaction) {
    const duration = parseDuration(interaction.options.getString('duration'));
    if (!duration || duration > MAX_TIMEOUT) {
      return interaction.reply({
        content: 'Give a duration like `10m`, `1h` or `2d`, up to 28 days.',
        flags: MessageFlags.Ephemeral,
      });
    }
    return runModAction(interaction, {
      type: 'timeout',
      verb: 'timed out',
      permission: PermissionFlagsBits.ModerateMembers,
      permissionName: 'Timeout Members',
      duration,
      apply: (member, reason) => member.timeout(duration, reason ?? undefined),
    });
  },
};
