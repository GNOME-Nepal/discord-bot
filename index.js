/**
 * GNOME Nepal Discord Bot - Core File
 * ==================================
 * DO NOT MODIFY WITHOUT MAINTAINER APPROVAL
 *
 * This file implements the core bot infrastructure including:
 * - Dynamic command loading from file structure (for maintainability)
 * - Dual command support (slash commands and role-based prefix commands)
 * - Guild-specific command registration (for permission management)
 * - Detailed console reporting (for monitoring and debugging)
 * - Activity rotation (for user engagement)
 *
 * WARNING: This is a critical system file. Any modifications without explicit
 * approval from project maintainers may break functionality or cause security issues.
 * Please open an issue or pull request instead of directly editing this file.
 */
require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Collection,
  REST,
  Routes,
  ActivityType,
} = require('discord.js');
const {
  CLIENT_ID,
  TOKEN,
  GUILD_ID,
  MEMBER_ROLE_ID,
  CONTRIBUTOR_ROLE_ID,
  MAINTAINER_ROLE_ID,
} = require('./utils/bot/config-global.js');
const { ACTIVITY_ROTATION_INTERVAL } = require('./utils/bot/constants.js');
const fs = require('fs').promises;
const fsSync = require('fs'); // Add synchronous fs for existsSync
const path = require('path');
const activities = require('./utils/bot/activities.js');
const Table = require('cli-table3');
const { handleMention } = require('./Src/Core/events/mentionHandler.js');
const { loadEventHandlers } = require('./Event/event-loader.js');
const { loadCommands } = require('./Src/Core/command-loader.js');
const { displayFinalTable } = require('./src/Core/reporting.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
});

// Prevent EventEmitter memory leaks in larger servers
client.setMaxListeners(25);
client.once('ready', () => client.ws.setMaxListeners(25));

// Command Collections
client.slashCommands = new Collection();
client.memberCommands = new Collection(); // For 'sudo' commands
client.contributorCommands = new Collection(); // For '$sudo' commands
client.maintainerCommands = new Collection(); // For '$packman' commands

const allCommands = [];
const registeredGuilds = [];

const prefixCommandMappings = [
  {
    prefix: 'sudo',
    roleId: MEMBER_ROLE_ID,
    collection: client.memberCommands,
    dir: 'Member',
    roleName: 'Member',
  },
  {
    prefix: '$sudo',
    roleId: CONTRIBUTOR_ROLE_ID,
    collection: client.contributorCommands,
    dir: 'Contributor',
    roleName: 'Contributor',
  },
  {
    prefix: '$packman',
    roleId: MAINTAINER_ROLE_ID,
    collection: client.maintainerCommands,
    dir: 'Maintainer',
    roleName: 'Maintainer',
  },
];

const startBot = async () => {
  const allCommands = await loadCommands(client);
  const registeredGuilds = [];

  const rest = new REST({ version: '10' }).setToken(TOKEN);
  const commands = client.slashCommands.map((cmd) => cmd.data.toJSON());
  const guildIds = GUILD_ID ? GUILD_ID.split(',').map((id) => id.trim()) : [];

  if (guildIds.length === 0) {
    console.warn('[WARN] No GUILD_ID specified, skipping command registration');
  } else {
    for (const guildId of guildIds) {
      try {
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, guildId), {
          body: commands,
        });
        registeredGuilds.push({ id: guildId, status: '✓' });
        console.log(`[OK] Registered commands for guild ${guildId}`);
      } catch (error) {
        let errorMsg = `Failed to register commands in guild ${guildId}:`;
        if (error.code === 50001) errorMsg += ' Missing Access';
        else errorMsg += ` ${error.message}`;
        console.error(`[FAIL] ${errorMsg}`);
        registeredGuilds.push({ id: guildId, status: '✗' });
      }
    }
  }

  client.login(TOKEN);

  client.on('ready', () => {
    displayFinalTable(client, allCommands, registeredGuilds);
    loadEventHandlers(client);
    setInterval(() => {
      const activity = activities[Math.floor(Math.random() * activities.length)];
      client.user.setActivity(activity.name, { type: activity.type });
    }, ACTIVITY_ROTATION_INTERVAL);
  });
};

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (message.mentions.has(client.user)) {
    handleMention(message);
  }

  const mapping = prefixCommandMappings.find((m) =>
    message.content.startsWith(m.prefix),
  );

  if (mapping) {
    const member = await message.guild.members.fetch(message.author.id);
    if (member.roles.cache.has(mapping.roleId)) {
      const [commandName, ...args] = message.content
        .slice(mapping.prefix.length)
        .trim()
        .split(/ +/);
      const command = mapping.collection.get(commandName.toLowerCase());

      if (command) {
        try {
          await command.execute(message, args);
        } catch (error) {
          console.error(error);
          message.reply('there was an error trying to execute that command!');
        }
      }
    }
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isCommand()) return;

  const command = client.slashCommands.get(interaction.commandName);

  if (command) {
    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(error);
      await interaction.reply({
        content: 'There was an error while executing this command!',
        ephemeral: true,
      });
    }
  }
});

startBot();

const logger = require('./utils/bot/logger.js');
logger.initGlobalCapture();
logger.log('Discord logging system initialized');
