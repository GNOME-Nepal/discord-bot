const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  InteractionContextType,
} = require('discord.js');
const { runModAction } = require('../../Utils/moderation/action');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn a member and record a moderation case')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) =>
      o.setName('user').setDescription('Member to warn').setRequired(true),
    )
    .addStringOption((o) =>
      o
        .setName('reason')
        .setDescription('Why they are being warned')
        .setRequired(true)
        .setMaxLength(500),
    ),
  emoji: '⚠️',
  execute(interaction) {
    return runModAction(interaction, {
      type: 'warn',
      verb: 'warned',
      permission: PermissionFlagsBits.ModerateMembers,
      permissionName: 'Timeout Members',
      apply: async () => {},
    });
  },
};
