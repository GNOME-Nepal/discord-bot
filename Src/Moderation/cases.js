const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  MessageFlags,
  InteractionContextType,
} = require('discord.js');
const { getCaseLog } = require('../../Utils/moderation/action');
const { caseEmbed, formatDuration } = require('../../Utils/moderation/mod');

const line = (c) =>
  `**#${c.case}** ${c.type}${c.duration ? ` (${formatDuration(c.duration)})` : ''} · <@${c.userId}> by <@${c.moderatorId}> · <t:${Math.floor(Date.parse(c.createdAt) / 1000)}:d>\n${c.reason}`;

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cases')
    .setDescription('Look up moderation cases')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s
        .setName('list')
        .setDescription('Recent cases, or every case for one member')
        .addUserOption((o) => o.setName('user').setDescription('Member')),
    )
    .addSubcommand((s) =>
      s
        .setName('view')
        .setDescription('Show one case')
        .addIntegerOption((o) =>
          o
            .setName('number')
            .setDescription('Case number')
            .setRequired(true)
            .setMinValue(1),
        ),
    ),
  emoji: '📁',
  async execute(interaction) {
    const log = getCaseLog();
    const guildId = interaction.guildId;
    const reply = (payload) =>
      interaction.reply({
        ...payload,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });

    if (interaction.options.getSubcommand() === 'view') {
      const entry = log.get(guildId, interaction.options.getInteger('number'));
      if (!entry) return reply({ content: 'No case with that number.' });
      return reply({ embeds: [caseEmbed(entry)] });
    }

    const user = interaction.options.getUser('user');
    const cases = user ? log.forUser(guildId, user.id) : log.recent(guildId);
    if (!cases.length) {
      return reply({
        content: user ? `${user} has no cases.` : 'No cases yet.',
      });
    }
    const shown = cases.slice(0, 10);
    const embed = new EmbedBuilder()
      .setColor(0x62a0ea)
      .setTitle(user ? `Cases for ${user.tag}` : 'Recent cases')
      .setDescription(shown.map(line).join('\n\n').slice(0, 4000));
    if (cases.length > shown.length) {
      embed.setFooter({ text: `Showing ${shown.length} of ${cases.length}` });
    }
    return reply({ embeds: [embed] });
  },
};
