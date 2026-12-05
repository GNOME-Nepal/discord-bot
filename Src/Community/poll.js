/**
 * /poll — a native Discord poll (Discord counts the votes, nothing is
 * stored). Posts to SUGGESTIONS_CHANNEL_ID when set, otherwise the current
 * channel. Staff can choose another channel.
 */
const {
  SlashCommandBuilder,
  ChannelType,
  InteractionContextType,
} = require('discord.js');
const config = require('../../Utils/bot/config-global');
const {
  fetchChannel,
  isStaff,
  replyPrivately,
} = require('../../Utils/bot/discord-helpers');

/** Split "GTK, Translation | Docs" into clean, unique answers (max 10). */
function parseAnswers(text) {
  const seen = new Set();
  return (text || '')
    .split(/[,|\n]/)
    .map((a) => a.trim().slice(0, 55))
    .filter((a) => a && !seen.has(a.toLowerCase()) && seen.add(a.toLowerCase()))
    .slice(0, 10);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Start a poll')
    .setContexts(InteractionContextType.Guild)
    .addStringOption((o) =>
      o
        .setName('question')
        .setDescription('The question')
        .setRequired(true)
        .setMaxLength(300),
    )
    .addStringOption((o) =>
      o
        .setName('answers')
        .setDescription(
          '2-10 answers separated by commas, e.g. GTK, Translation, Docs',
        )
        .setRequired(true),
    )
    .addIntegerOption((o) =>
      o
        .setName('hours')
        .setDescription('How long it runs (default 24, max 768)')
        .setMinValue(1)
        .setMaxValue(768),
    )
    .addBooleanOption((o) =>
      o
        .setName('multiple')
        .setDescription('Allow picking more than one answer'),
    )
    .addChannelOption((o) =>
      o
        .setName('channel')
        .setDescription('Staff: post in another channel')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
    ),
  emoji: '📊',
  parseAnswers,

  async execute(interaction) {
    const answers = parseAnswers(interaction.options.getString('answers'));
    if (answers.length < 2) {
      return replyPrivately(
        interaction,
        'Give at least two different answers, separated by commas.',
      );
    }

    let channel = interaction.options.getChannel('channel');
    if (channel && !isStaff(interaction.member)) {
      return replyPrivately(interaction, 'Only staff can choose the channel.');
    }
    channel ??=
      (await fetchChannel(interaction.client, config.SUGGESTIONS_CHANNEL_ID)) ??
      interaction.channel;

    const message = await channel.send({
      content: `📊 Poll by ${interaction.user}`,
      allowedMentions: { parse: [] },
      poll: {
        question: { text: interaction.options.getString('question') },
        answers: answers.map((text) => ({ text })),
        duration: interaction.options.getInteger('hours') ?? 24,
        allowMultiselect: interaction.options.getBoolean('multiple') ?? false,
      },
    });
    return replyPrivately(interaction, `Poll posted: ${message.url}`);
  },
};
