/**
 * Gateway Welcome
 * ===============
 * Greets new members in the gateway channel (WELCOME_CHANNEL_ID), points them
 * to the introductions channel with the intro template from the Discord guide
 * and reminds them to set their real name with /nick.
 *
 * Works alongside the welcome DM (welcome.js): the DM does not mention the
 * member, and this message mentions only the newcomer, once.
 */
const { EmbedBuilder, Events } = require('discord.js');
const { EMBED_COLORS } = require('../../Utils/cmds/constants.js');
const {
  isSnowflake,
  fetchChannel,
  channelMention,
} = require('../../Utils/bot/discord-helpers');

// From GNOME-Nepal/website docusaurus/blog/discord_guide.md
const INTRO_TEMPLATE = [
  '- **Name:** [Your Name]',
  '- **Education:** [Your School]',
  '- **Interests:** [What you love or why you’re here]',
  '- **Fun Fact:** [Something cool about you]',
  '- **GitHub (optional):** [Your profile link]',
].join('\n');

/**
 * Build the welcome message for a member.
 * @param {import('discord.js').GuildMember} member
 * @param {object} channels - { introductions, commands, rules }
 */
function buildGatewayWelcome(member, channels = {}) {
  const intro = channelMention(channels.introductions, '#introduce');
  const commands = channelMention(channels.commands, '#commands');

  const steps = [
    `1. Say hi in ${intro} using the template below.`,
    `2. Set your real name (or a polite alias) with \`/nick\` in ${commands}.`,
  ];
  if (isSnowflake(channels.rules)) {
    steps.push(`3. Read the rules in <#${channels.rules}>.`);
  }

  const embed = new EmbedBuilder()
    .setColor(EMBED_COLORS.DEFAULT)
    .setTitle(`Welcome to ${member.guild.name}!`)
    .setThumbnail(member.user.displayAvatarURL({ size: 128 }))
    .setDescription(
      [
        'We are a community of GNOME and free software enthusiasts in Nepal. ' +
          'Please chat in English or Nepali.',
        '',
        steps.join('\n'),
      ].join('\n'),
    )
    .addFields({
      name: 'Introduction template',
      value: '```markdown\n' + INTRO_TEMPLATE + '\n```',
    })
    .setFooter({ text: `You are member #${member.guild.memberCount}` });

  return {
    content: `👋 Welcome, ${member}!`,
    embeds: [embed],
    allowedMentions: { users: [member.id], roles: [], parse: [] },
  };
}

async function sendGatewayWelcome(member, settings) {
  if (member.user.bot) return;
  const channel = await fetchChannel(member.client, settings.channelId);
  if (!channel) return;
  try {
    await channel.send(buildGatewayWelcome(member, settings.channels));
  } catch (error) {
    console.warn(`[WARN] Gateway welcome failed: ${error.message}`);
  }
}

function initGatewayWelcome(client, settings) {
  if (!isSnowflake(settings.channelId)) {
    console.log('[INFO] Gateway welcome disabled: WELCOME_CHANNEL_ID not set');
    return false;
  }
  client.on(Events.GuildMemberAdd, (member) =>
    sendGatewayWelcome(member, settings),
  );
  return true;
}

module.exports = {
  INTRO_TEMPLATE,
  buildGatewayWelcome,
  sendGatewayWelcome,
  initGatewayWelcome,
};
