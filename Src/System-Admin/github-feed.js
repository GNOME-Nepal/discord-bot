/**
 * GitHub Feed
 * ===========
 * Posts new releases and new "good first issue" issues from the GitHub org
 * (GITHUB_ORG) to GITHUB_FEED_CHANNEL_ID, checking every
 * GITHUB_FEED_INTERVAL_MINUTES. GitHub's events API can lag a few minutes.
 */
const { EmbedBuilder } = require('discord.js');
const { getGitHub, RateLimitError } = require('../../Utils/github/client');
const { pollFeed, FeedState } = require('../../Utils/github/feed');
const {
  isSnowflake,
  fetchChannel,
} = require('../../Utils/bot/discord-helpers');

const excerpt = (text, max = 300) => {
  const clean = (text || '').replace(/<!--[\s\S]*?-->/g, '').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

function buildFeedEmbed(item) {
  const embed = new EmbedBuilder().setURL(item.url);
  const time = Date.parse(item.createdAt);
  if (!Number.isNaN(time)) embed.setTimestamp(time);
  if (item.kind === 'release') {
    embed
      .setColor(0x33d17a)
      .setTitle(`🚀 ${item.repo} ${item.title}`.slice(0, 256))
      .setDescription(excerpt(item.body) || 'A new release is out.')
      .setFooter({ text: item.prerelease ? 'Pre-release' : 'Release' });
  } else {
    embed
      .setColor(0x7057ff)
      .setTitle(`🌱 ${item.repo}#${item.number}: ${item.title}`.slice(0, 256))
      .setDescription(
        excerpt(item.body) || 'A good first issue for new contributors.',
      )
      .setFooter({
        text: item.labels.join(' · ').slice(0, 200) || 'good first issue',
      });
  }
  if (item.author)
    embed.setAuthor({
      name: item.author,
      url: `https://github.com/${item.author}`,
    });
  return embed;
}

function initGitHubFeed(client, config) {
  if (!isSnowflake(config.GITHUB_FEED_CHANNEL_ID)) {
    console.log('[INFO] GitHub feed disabled: GITHUB_FEED_CHANNEL_ID not set');
    return false;
  }
  const state = new FeedState();
  const tick = async () => {
    const channel = await fetchChannel(client, config.GITHUB_FEED_CHANNEL_ID);
    if (!channel) return;
    try {
      await pollFeed({
        github: getGitHub(),
        org: config.GITHUB_ORG,
        label: config.GITHUB_FEED_LABEL,
        state,
        post: (item) => channel.send({ embeds: [buildFeedEmbed(item)] }),
      });
    } catch (error) {
      const level = error instanceof RateLimitError ? 'INFO' : 'WARN';
      console.log(`[${level}] GitHub feed: ${error.message}`);
    }
  };
  tick();
  setInterval(tick, config.GITHUB_FEED_INTERVAL_MINUTES * 60 * 1000).unref();
  return true;
}

module.exports = { initGitHubFeed, buildFeedEmbed };
