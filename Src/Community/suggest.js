/**
 * /suggest — community suggestions with up/down votes.
 *
 *   /suggest new <idea>                     post to SUGGESTIONS_CHANNEL_ID
 *   /suggest status <number> <status> [note]   staff only
 *
 * Vote buttons keep working after a restart (custom ID "suggest:up:<n>").
 */
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  InteractionContextType,
} = require('discord.js');
const config = require('../../Utils/bot/config-global');
const {
  STATUSES,
  score,
  SuggestionStore,
} = require('../../Utils/community/suggestions');
const {
  fetchChannel,
  isStaff,
  replyPrivately,
} = require('../../Utils/bot/discord-helpers');

let store;
const getStore = () => (store ??= new SuggestionStore());

function buildSuggestionMessage(item, author) {
  const status = STATUSES[item.status] ?? STATUSES.open;
  const embed = new EmbedBuilder()
    .setColor(status.color)
    .setTitle(`Suggestion #${item.number}`)
    .setDescription(item.text)
    .addFields(
      {
        name: 'Status',
        value: `${status.emoji} ${status.label}`,
        inline: true,
      },
      {
        name: 'Score',
        value: `${score(item.votes)} (👍 ${item.votes.up.length} · 👎 ${item.votes.down.length})`,
        inline: true,
      },
    )
    .setTimestamp(item.createdAt);
  if (author)
    embed.setAuthor({
      name: author.tag ?? author.username,
      iconURL: author.displayAvatarURL?.(),
    });
  if (item.note) embed.addFields({ name: 'Staff note', value: item.note });

  const closed = ['done', 'declined'].includes(item.status);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`suggest:up:${item.number}`)
      .setEmoji('👍')
      .setLabel(String(item.votes.up.length))
      .setStyle(ButtonStyle.Success)
      .setDisabled(closed),
    new ButtonBuilder()
      .setCustomId(`suggest:down:${item.number}`)
      .setEmoji('👎')
      .setLabel(String(item.votes.down.length))
      .setStyle(ButtonStyle.Danger)
      .setDisabled(closed),
  );
  return { embeds: [embed], components: [row] };
}

async function editPost(client, item) {
  const channel = await fetchChannel(client, item.channelId);
  const message = await channel?.messages
    .fetch(item.messageId)
    .catch(() => null);
  if (!message) return false;
  const author = await client.users.fetch(item.authorId).catch(() => null);
  await message.edit(buildSuggestionMessage(item, author));
  return true;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('suggest')
    .setDescription('Suggest an idea for the community')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s
        .setName('new')
        .setDescription('Post a suggestion for everyone to vote on')
        .addStringOption((o) =>
          o
            .setName('idea')
            .setDescription('Your idea')
            .setRequired(true)
            .setMaxLength(1500),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('status')
        .setDescription('Staff: update the status of a suggestion')
        .addIntegerOption((o) =>
          o
            .setName('number')
            .setDescription('Suggestion number')
            .setRequired(true)
            .setMinValue(1),
        )
        .addStringOption((o) =>
          o
            .setName('status')
            .setDescription('New status')
            .setRequired(true)
            .addChoices(
              ...Object.entries(STATUSES).map(([value, s]) => ({
                name: s.label,
                value,
              })),
            ),
        )
        .addStringOption((o) =>
          o
            .setName('note')
            .setDescription('Note shown on the suggestion')
            .setMaxLength(500),
        ),
    ),
  emoji: '💡',
  componentPrefix: 'suggest',

  async execute(interaction) {
    if (interaction.options.getSubcommand() === 'status')
      return this.status(interaction);

    const channel = await fetchChannel(
      interaction.client,
      config.SUGGESTIONS_CHANNEL_ID,
    );
    if (!channel)
      return replyPrivately(
        interaction,
        'Suggestions are not set up yet (SUGGESTIONS_CHANNEL_ID).',
      );

    const item = getStore().create({
      authorId: interaction.user.id,
      text: interaction.options.getString('idea'),
    });
    const message = await channel.send(
      buildSuggestionMessage(item, interaction.user),
    );
    getStore().change(item.number, (i) =>
      Object.assign(i, { channelId: channel.id, messageId: message.id }),
    );
    await message
      .startThread({
        name: `Suggestion #${item.number}`.slice(0, 100),
        autoArchiveDuration: 10080,
      })
      .catch(() => {});
    return replyPrivately(
      interaction,
      `Thanks! Your suggestion is [#${item.number}](${message.url}).`,
    );
  },

  async status(interaction) {
    if (!isStaff(interaction.member)) {
      return replyPrivately(
        interaction,
        'Only staff can change a suggestion status.',
      );
    }
    const number = interaction.options.getInteger('number');
    const status = interaction.options.getString('status');
    const item = getStore().setStatus(
      number,
      status,
      interaction.options.getString('note'),
      interaction.user.id,
    );
    if (!item)
      return replyPrivately(interaction, `There is no suggestion #${number}.`);

    const edited = await editPost(interaction.client, item);
    const author = await interaction.client.users
      .fetch(item.authorId)
      .catch(() => null);
    await author
      ?.send(
        `Your suggestion #${number} in ${interaction.guild.name} is now **${STATUSES[status].label}**.${item.note ? `\n> ${item.note}` : ''}`,
      )
      .catch(() => {});
    return replyPrivately(
      interaction,
      `Suggestion #${number} is now **${STATUSES[status].label}**.${edited ? '' : ' (The original post could not be found.)'}`,
    );
  },

  async handleComponent(interaction) {
    const [, direction, number] = interaction.customId.split(':');
    if (!['up', 'down'].includes(direction)) return;
    const item = getStore().get(Number(number));
    if (!item || ['done', 'declined'].includes(item.status)) {
      return interaction.reply({
        content: 'Voting on this suggestion is closed.',
        flags: MessageFlags.Ephemeral,
      });
    }
    const updated = getStore().vote(
      item.number,
      interaction.user.id,
      direction,
    );
    const author = await interaction.client.users
      .fetch(updated.authorId)
      .catch(() => null);
    return interaction.update(buildSuggestionMessage(updated, author));
  },
};

module.exports.buildSuggestionMessage = buildSuggestionMessage;
