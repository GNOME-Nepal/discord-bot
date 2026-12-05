const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  InteractionContextType,
} = require('discord.js');
const { getCaseLog } = require('../../Utils/moderation/action');
const { caseEmbed } = require('../../Utils/moderation/mod');
const { sendLog } = require('../../Utils/bot/discord-helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user and record a moderation case')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setContexts(InteractionContextType.Guild)
    .addStringOption((o) =>
      o
        .setName('user_id')
        .setDescription('ID of the banned user')
        .setRequired(true),
    )
    .addStringOption((o) =>
      o.setName('reason').setDescription('Why').setMaxLength(500),
    ),
  emoji: '✅',
  async execute(interaction) {
    const fail = (content) =>
      interaction.reply({ content, flags: MessageFlags.Ephemeral });
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers)) {
      return fail('You need the **Ban Members** permission.');
    }
    const userId = interaction.options.getString('user_id').trim();
    if (!/^\d{17,20}$/.test(userId))
      return fail('That is not a valid user ID.');
    const reason = interaction.options.getString('reason');

    const ban = await interaction.guild.bans.fetch(userId).catch(() => null);
    if (!ban) return fail('That user is not banned.');

    await interaction.deferReply();
    await interaction.guild.members.unban(userId, reason ?? undefined);
    const entry = getCaseLog().add({
      guildId: interaction.guild.id,
      userId,
      moderatorId: interaction.user.id,
      type: 'unban',
      reason,
    });
    const embed = caseEmbed(entry, {
      user: ban.user,
      moderator: interaction.user,
    });
    await sendLog(interaction.client, { embeds: [embed] });
    return interaction.editReply({
      embeds: [embed],
      allowedMentions: { parse: [] },
    });
  },
};
