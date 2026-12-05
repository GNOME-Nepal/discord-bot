/**
 * /ticket — private help threads with the moderators.
 *
 *   /ticket open [topic]    opens a private thread in TICKET_CHANNEL_ID
 *   /ticket close [reason]  in a ticket thread: closes it (opener or staff)
 *
 * The close button keeps working after a restart. On close a text
 * transcript goes to the log channel (REPORT_LOG_CHANNEL_ID) and the thread
 * is locked and archived.
 */
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  AttachmentBuilder,
  MessageFlags,
  InteractionContextType,
} = require('discord.js');
const config = require('../../Utils/bot/config-global');
const {
  ticketName,
  formatTranscript,
  TicketStore,
  canClose,
} = require('../../Utils/community/tickets');
const {
  fetchChannel,
  isStaff,
  isSnowflake,
  sendLog,
  replyPrivately,
} = require('../../Utils/bot/discord-helpers');

let store;
const getStore = () => (store ??= new TicketStore());
const MAX_TRANSCRIPT = 1000;

async function fetchAllMessages(channel) {
  const all = [];
  let before;
  while (all.length < MAX_TRANSCRIPT) {
    const batch = await channel.messages.fetch({ limit: 100, before });
    if (!batch.size) break;
    all.push(...batch.values());
    before = batch.last().id;
  }
  return all.map((m) => ({
    createdAt: m.createdTimestamp,
    author: { tag: m.author.tag, bot: m.author.bot },
    content: m.content || (m.embeds.length ? '[embed]' : ''),
    attachments: [...m.attachments.values()].map((a) => a.url),
  }));
}

async function openTicket(interaction) {
  const parent = await fetchChannel(
    interaction.client,
    config.TICKET_CHANNEL_ID,
  );
  if (!parent || parent.type !== ChannelType.GuildText) {
    return replyPrivately(
      interaction,
      'Tickets are not set up yet (TICKET_CHANNEL_ID must be a text channel).',
    );
  }
  const existing = getStore().openFor(interaction.user.id);
  if (existing)
    return replyPrivately(
      interaction,
      `You already have an open ticket: <#${existing.threadId}>`,
    );

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const topic = interaction.options.getString('topic') ?? 'Help request';
  const thread = await parent.threads.create({
    name: ticketName(getStore().nextNumber(), interaction.user.username),
    type: ChannelType.PrivateThread,
    invitable: false,
    autoArchiveDuration: 10080,
    reason: `Ticket by ${interaction.user.tag}`,
  });
  await thread.members.add(interaction.user.id);
  const ticket = getStore().create({
    threadId: thread.id,
    openerId: interaction.user.id,
    topic,
  });

  const mods = isSnowflake(config.MOD_ROLE_ID)
    ? `<@&${config.MOD_ROLE_ID}>`
    : '';
  await thread.send({
    content: `${interaction.user} ${mods}`.trim(),
    allowedMentions: {
      users: [interaction.user.id],
      roles: mods ? [config.MOD_ROLE_ID] : [],
    },
    embeds: [
      new EmbedBuilder()
        .setColor(0x62a0ea)
        .setTitle(`🎫 Ticket #${ticket.number}`)
        .setDescription(
          `**Topic:** ${topic}\n\nDescribe what you need and a moderator will help you here. Only you and the moderators can see this thread.`,
        ),
    ],
    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`ticket:close:${thread.id}`)
          .setLabel('Close ticket')
          .setEmoji('🔒')
          .setStyle(ButtonStyle.Secondary),
      ),
    ],
  });
  await sendLog(interaction.client, {
    content: `🎫 Ticket #${ticket.number} opened by ${interaction.user}: ${topic} (<#${thread.id}>)`,
  });
  return interaction.editReply(`Your ticket is open: ${thread}`);
}

async function closeTicket(interaction, threadId, reason) {
  const ticket = getStore().get(threadId);
  if (!ticket || ticket.status !== 'open')
    return replyPrivately(interaction, 'This is not an open ticket.');
  if (!canClose(ticket, interaction.user.id, isStaff(interaction.member))) {
    return replyPrivately(
      interaction,
      'Only the person who opened the ticket or a moderator can close it.',
    );
  }
  await interaction.deferReply();
  const thread =
    interaction.channel?.id === threadId
      ? interaction.channel
      : await fetchChannel(interaction.client, threadId);

  getStore().close(threadId, interaction.user.id, reason);
  const messages = thread ? await fetchAllMessages(thread).catch(() => []) : [];
  const transcript = formatTranscript(messages, {
    title: `Ticket #${ticket.number}: ${ticket.topic}`,
  });

  await sendLog(interaction.client, {
    embeds: [
      new EmbedBuilder()
        .setColor(0x5e5c64)
        .setTitle(`🔒 Ticket #${ticket.number} closed`)
        .addFields(
          { name: 'Opened by', value: `<@${ticket.openerId}>`, inline: true },
          { name: 'Closed by', value: `${interaction.user}`, inline: true },
          { name: 'Topic', value: ticket.topic },
          { name: 'Reason', value: reason || 'No reason given' },
        )
        .setTimestamp(),
    ],
    files: [
      new AttachmentBuilder(Buffer.from(transcript, 'utf8'), {
        name: `ticket-${ticket.number}.txt`,
      }),
    ],
  });

  await interaction.editReply(
    `🔒 Ticket closed by ${interaction.user}. A transcript was saved.`,
  );
  if (thread) {
    await thread.setLocked(true).catch(() => {});
    await thread.setArchived(true).catch(() => {});
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Private help from the moderators')
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s
        .setName('open')
        .setDescription('Open a private help thread with the moderators')
        .addStringOption((o) =>
          o
            .setName('topic')
            .setDescription('What do you need help with?')
            .setMaxLength(200),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('close')
        .setDescription('Close this ticket')
        .addStringOption((o) =>
          o
            .setName('reason')
            .setDescription('Why it is closed')
            .setMaxLength(300),
        ),
    ),
  emoji: '🎫',
  componentPrefix: 'ticket',

  execute(interaction) {
    if (interaction.options.getSubcommand() === 'open')
      return openTicket(interaction);
    return closeTicket(
      interaction,
      interaction.channelId,
      interaction.options.getString('reason'),
    );
  },

  handleComponent(interaction) {
    const [, action, threadId] = interaction.customId.split(':');
    if (action !== 'close') return;
    return closeTicket(interaction, threadId, 'Closed with the button');
  },
};
