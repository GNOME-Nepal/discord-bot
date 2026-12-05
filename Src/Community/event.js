/**
 * /event create — schedule a Discord event and announce it.
 *
 * Creates a guild scheduled event (in a voice/stage channel or at an external
 * location or link) and posts an announcement embed with the event link to
 * the chosen channel, ANNOUNCEMENTS_CHANNEL_ID, or the current channel. An
 * optional role is mentioned. Announcement channel posts are published to
 * followers when possible.
 */
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  InteractionContextType,
  GuildScheduledEventEntityType,
  GuildScheduledEventPrivacyLevel,
} = require('discord.js');
const config = require('../../Utils/bot/config-global');
const { parseEventTime } = require('../../Utils/bot/eventTime');
const { fetchChannel } = require('../../Utils/bot/discord-helpers');
const { EMBED_COLORS } = require('../../Utils/cmds/constants.js');

const unix = (date) => Math.floor(date.getTime() / 1000);

function buildEventEmbed({
  event,
  start,
  end,
  location,
  description,
  organiser,
}) {
  return new EmbedBuilder()
    .setColor(EMBED_COLORS.DEFAULT)
    .setTitle(`📅 ${event.name}`)
    .setURL(event.url)
    .setDescription(description || null)
    .addFields(
      {
        name: 'When',
        value: `<t:${unix(start)}:F> (<t:${unix(start)}:R>)\nuntil <t:${unix(end)}:t>`,
      },
      { name: 'Where', value: location },
      { name: 'RSVP', value: `[Mark yourself interested](${event.url})` },
    )
    .setFooter({ text: `Organised by ${organiser}` });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('event')
    .setDescription('Community events')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageEvents)
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s
        .setName('create')
        .setDescription('Schedule a Discord event and announce it')
        .addStringOption((o) =>
          o
            .setName('title')
            .setDescription('Event name')
            .setRequired(true)
            .setMaxLength(100),
        )
        .addStringOption((o) =>
          o
            .setName('date')
            .setDescription('Date, YYYY-MM-DD')
            .setRequired(true),
        )
        .addStringOption((o) =>
          o
            .setName('time')
            .setDescription('Start time, HH:MM (24h, Nepal time)')
            .setRequired(true),
        )
        .addIntegerOption((o) =>
          o
            .setName('duration')
            .setDescription('Length in minutes (default 60)')
            .setMinValue(15)
            .setMaxValue(1440),
        )
        .addChannelOption((o) =>
          o
            .setName('voice')
            .setDescription(
              'Voice or stage channel (for online events on Discord)',
            )
            .addChannelTypes(
              ChannelType.GuildVoice,
              ChannelType.GuildStageVoice,
            ),
        )
        .addStringOption((o) =>
          o
            .setName('location')
            .setDescription('Place or link (if not in a voice channel)')
            .setMaxLength(100),
        )
        .addStringOption((o) =>
          o
            .setName('description')
            .setDescription('What it is about')
            .setMaxLength(1000),
        )
        .addRoleOption((o) =>
          o
            .setName('ping')
            .setDescription('Role to mention in the announcement'),
        )
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription(
              'Where to announce (default: announcements channel)',
            )
            .addChannelTypes(
              ChannelType.GuildText,
              ChannelType.GuildAnnouncement,
            ),
        ),
    ),
  emoji: '📅',
  async execute(interaction) {
    const fail = (content) =>
      interaction.reply({ content, flags: MessageFlags.Ephemeral });
    const opts = interaction.options;

    const parsed = parseEventTime(
      opts.getString('date'),
      opts.getString('time'),
      config.EVENT_TIMEZONE_OFFSET,
    );
    if (parsed.error) return fail(parsed.error);
    const start = parsed.date;
    if (start.getTime() < Date.now() + 60_000)
      return fail('The start time must be in the future.');
    const end = new Date(
      start.getTime() + (opts.getInteger('duration') ?? 60) * 60_000,
    );

    const voice = opts.getChannel('voice');
    const place = opts.getString('location');
    if (!voice && !place)
      return fail('Give either a `voice` channel or a `location`.');

    const target =
      opts.getChannel('channel') ??
      (await fetchChannel(
        interaction.client,
        config.ANNOUNCEMENTS_CHANNEL_ID,
      )) ??
      interaction.channel;
    const role = opts.getRole('ping');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const event = await interaction.guild.scheduledEvents.create({
      name: opts.getString('title'),
      description: opts.getString('description') ?? undefined,
      scheduledStartTime: start,
      scheduledEndTime: end,
      privacyLevel: GuildScheduledEventPrivacyLevel.GuildOnly,
      ...(voice
        ? {
            entityType:
              voice.type === ChannelType.GuildStageVoice
                ? GuildScheduledEventEntityType.StageInstance
                : GuildScheduledEventEntityType.Voice,
            channel: voice.id,
          }
        : {
            entityType: GuildScheduledEventEntityType.External,
            entityMetadata: { location: place },
          }),
      reason: `Created by ${interaction.user.tag}`,
    });

    const embed = buildEventEmbed({
      event,
      start,
      end,
      location: voice ? `${voice}` : place,
      description: opts.getString('description'),
      organiser: interaction.member.displayName,
    });

    let note = '';
    try {
      const message = await target.send({
        content: role ? `${role}` : undefined,
        embeds: [embed],
        allowedMentions: { roles: role ? [role.id] : [], parse: [] },
      });
      if (target.type === ChannelType.GuildAnnouncement) {
        await message.crosspost().catch(() => {});
      }
    } catch (error) {
      note = `\n⚠️ The event was created but I could not post in ${target}: ${error.message}`;
    }
    return interaction.editReply(
      `✅ Created [${event.name}](${event.url}).${note}`,
    );
  },
};
