const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  InteractionContextType,
} = require('discord.js');
const { runModAction } = require('../../Utils/moderation/action');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member and record a moderation case')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) =>
      o.setName('user').setDescription('Member to kick').setRequired(true),
    )
    .addStringOption((o) =>
      o.setName('reason').setDescription('Why').setMaxLength(500),
    ),
  emoji: '👢',
  execute(interaction) {
    return runModAction(interaction, {
      type: 'kick',
      verb: 'kicked',
      permission: PermissionFlagsBits.KickMembers,
      permissionName: 'Kick Members',
      apply: (member, reason) => member.kick(reason ?? undefined),
    });
  },
};
