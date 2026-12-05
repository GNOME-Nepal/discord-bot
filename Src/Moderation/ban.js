const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  InteractionContextType,
} = require('discord.js');
const { runModAction } = require('../../Utils/moderation/action');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user and record a moderation case')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(InteractionContextType.Guild)
    .addUserOption((o) =>
      o.setName('user').setDescription('User to ban').setRequired(true),
    )
    .addStringOption((o) =>
      o.setName('reason').setDescription('Why').setMaxLength(500),
    )
    .addIntegerOption((o) =>
      o
        .setName('delete_days')
        .setDescription('Delete their messages from the last N days (0-7)')
        .setMinValue(0)
        .setMaxValue(7),
    ),
  emoji: '🔨',
  execute(interaction) {
    const days = interaction.options.getInteger('delete_days') ?? 0;
    return runModAction(interaction, {
      type: 'ban',
      verb: 'banned',
      permission: PermissionFlagsBits.BanMembers,
      permissionName: 'Ban Members',
      memberRequired: false, // users who already left can be banned by ID
      apply: (target, reason) =>
        interaction.guild.members.ban(target.id, {
          reason: reason ?? undefined,
          deleteMessageSeconds: days * 86400,
        }),
    });
  },
};
