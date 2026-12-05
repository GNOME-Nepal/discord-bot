/**
 * Welcome DM
 * ==========
 * Sends a welcome embed to new members in their direct messages.
 * Requires the GuildMembers intent (enabled in index.js).
 */
const { EmbedBuilder, Events } = require('discord.js');
const { EMBED_COLORS } = require('../../Utils/cmds/constants.js');

// Labels for the channel links shown in the welcome embed
const CHANNEL_LABELS = {
  rules: '📜 Rules',
  announcements: '📢 Announcements',
  introductions: '👋 Introductions',
  general: '💬 General',
};

// Discord snowflakes are numeric; anything else is a placeholder or unset
const isChannelId = (id) => typeof id === 'string' && /^\d{17,20}$/.test(id);

const buildWelcomeEmbed = (member, channels = {}) => {
  const { user, guild } = member;

  const links = Object.entries(CHANNEL_LABELS)
    .filter(([key]) => isChannelId(channels[key]))
    .map(
      ([key, label]) =>
        `${label}: https://discord.com/channels/${guild.id}/${channels[key]}`,
    );

  const embed = new EmbedBuilder()
    .setColor(EMBED_COLORS.DEFAULT)
    .setTitle(`👋 Welcome to ${guild.name}, ${user.username}!`)
    .setThumbnail(user.displayAvatarURL({ size: 256 }))
    .setDescription(
      'GNOME Nepal is a community of free and open source enthusiasts in Nepal. ' +
        'We contribute to GNOME, run events and workshops, and help newcomers ' +
        'take their first steps in open source.',
    )
    .setFooter({ text: 'GNOME Nepal • https://nepal.gnome.org' })
    .setTimestamp();

  if (links.length) {
    embed.addFields({ name: 'Get started', value: links.join('\n') });
  }

  return embed;
};

const sendWelcomeDM = async (member, channels = {}) => {
  try {
    if (member.user.bot) return;
    await member.send({ embeds: [buildWelcomeEmbed(member, channels)] });
    console.log(`[INFO] Sent welcome DM to ${member.user.tag}`);
  } catch (error) {
    // Usually the member has DMs from server members turned off
    console.warn(
      `[WARN] Could not send welcome DM to ${member.user?.tag}: ${error.message}`,
    );
  }
};

const initWelcome = (client, channels = {}) => {
  client.on(Events.GuildMemberAdd, (member) => sendWelcomeDM(member, channels));
};

module.exports = {
  buildWelcomeEmbed,
  sendWelcomeDM,
  initWelcome,
};
