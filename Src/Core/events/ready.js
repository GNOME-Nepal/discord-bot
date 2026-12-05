/**
 * GNOME Nepal Discord Bot - Ready Handler
 * =======================================
 * Runs once the bot has logged in: prints the status table, starts the
 * activity rotation, loads custom event handlers and confirms a restart
 * requested with `$packman restart`.
 */
const fs = require('fs');
const path = require('path');
const { ActivityType } = require('discord.js');
const Table = require('cli-table3');
const activities = require('../../../Utils/bot/activities');
const { ACTIVITY_ROTATION_INTERVAL } = require('../../../Utils/bot/constants');
const { loadEventHandlers } = require('../../../Event/event-loader.js');

const RESTART_INFO_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'restart-info.json',
);
const RESTART_NOTICE_WINDOW = 5 * 60 * 1000;

/** Accepts 'PLAYING', 'Playing' or 'playing' and returns the ActivityType value. */
const resolveActivityType = (type) => {
  const key = Object.keys(ActivityType).find(
    (name) => name.toLowerCase() === String(type).toLowerCase(),
  );
  return key ? ActivityType[key] : ActivityType.Playing;
};

function printStatusTable(client, { allCommands, registeredGuilds }) {
  const table = new Table({
    head: ['Title / Name', 'Type', 'User', 'Description', 'Status'],
    colWidths: [25, 15, 15, 60, 9],
    wordWrap: true,
  });

  for (const cmd of allCommands) {
    table.push([
      cmd.name,
      cmd.type,
      cmd.role || 'N/A',
      cmd.description,
      cmd.status,
    ]);
  }

  for (const guild of registeredGuilds) {
    const guildObj = client.guilds.cache.get(guild.id);
    table.push([
      `Guild: ${guild.id.substring(0, 11)}...`,
      'Registered',
      'N/A',
      `${guildObj?.name ?? 'Unknown Guild'} (${guildObj?.memberCount ?? 'Unknown'} members, ${client.slashCommands.size} commands)`,
      guild.status,
    ]);
  }

  const totalUsers = client.guilds.cache.reduce(
    (acc, g) => acc + g.memberCount,
    0,
  );
  table.push([
    'Server Stats',
    'Info',
    'N/A',
    `${client.guilds.cache.size} servers with ${totalUsers} total members`,
    '✓',
  ]);
  table.push([
    `Bot: ${client.user.tag}`,
    'Logged in',
    'N/A',
    `${client.slashCommands.size} slash, ${client.memberCommands.size} member, ${client.contributorCommands.size} contributor, ${client.maintainerCommands.size} maintainer commands`,
    '✓',
  ]);

  console.log('\n=== GNOME Nepal Discord Bot Status ===');
  console.log(table.toString());
  console.log('Bot is ready to use! ✓ | LGTM 🚀 ');
}

function startActivityRotation(client) {
  if (!activities.length) return;
  let index = 0;
  const rotate = () => {
    const activity = activities[index];
    client.user.setActivity(activity.name, {
      type: resolveActivityType(activity.type),
    });
    index = (index + 1) % activities.length;
  };
  rotate();
  setInterval(rotate, ACTIVITY_ROTATION_INTERVAL).unref();
}

async function confirmRestart(client) {
  if (!fs.existsSync(RESTART_INFO_PATH)) return;
  try {
    const info = JSON.parse(fs.readFileSync(RESTART_INFO_PATH, 'utf8'));
    if (Date.now() - info.timestamp < RESTART_NOTICE_WINDOW) {
      const channel = await client.channels
        .fetch(info.channelId)
        .catch(() => null);
      await channel?.send(
        `<@${info.userId}>, the bot has been restarted successfully!`,
      );
    }
  } catch (error) {
    console.error('[ERROR] Handling restart notification:', error.message);
  } finally {
    fs.rmSync(RESTART_INFO_PATH, { force: true });
  }
}

async function onReady(client, state) {
  console.log(`Logged in as ${client.user.tag}!`);
  printStatusTable(client, state);
  await loadEventHandlers(client);
  startActivityRotation(client);
  await confirmRestart(client);
}

module.exports = { onReady, resolveActivityType };
