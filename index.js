/**
 * GNOME Nepal Discord Bot - Entry Point
 * =====================================
 * Loads commands, registers slash commands with Discord, wires up the event
 * handlers and logs in. Command, event and config logic lives in:
 *   Utils/cmds/commandLoader.js     loads Src/ commands
 *   Utils/bot/registerCommands.js   slash command registration
 *   Utils/bot/config-global.js      settings from environment variables / .env
 *   Src/Core/events/                interaction, prefix, mention, ready handlers
 *   Event/event-loader.js           welcome DM and community event systems
 *
 * Please open an issue or pull request before changing startup behaviour.
 */
const { Client, Events, GatewayIntentBits } = require('discord.js');
const config = require('./Utils/bot/config-global');
const logger = require('./Utils/bot/logger');
const { loadCommands } = require('./Utils/cmds/commandLoader');
const { registerCommands } = require('./Utils/bot/registerCommands');
const { handleInteraction } = require('./Src/Core/events/interactionCreate');
const { handlePrefixCommand } = require('./Src/Core/events/messageCreate');
const { handleMention } = require('./Src/Core/events/mentionHandler');
const { onReady } = require('./Src/Core/events/ready');

logger.initGlobalCapture();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // privileged: prefix commands and events
    GatewayIntentBits.GuildMembers, // privileged: welcome DM
    GatewayIntentBits.AutoModerationExecution, // AutoMod log
  ],
});

// Several systems listen to messageCreate; avoid false memory leak warnings.
client.setMaxListeners(25);

const { slashCommands, prefixGroups, allCommands, errors } = loadCommands({
  config,
});
const group = (dir) => prefixGroups.find((g) => g.dir === dir).commands;

client.slashCommands = slashCommands;
client.memberCommands = group('Member'); // sudo
client.contributorCommands = group('Contributor'); // $sudo
client.maintainerCommands = group('Maintainer'); // $packman

for (const { file, message } of errors) {
  console.warn(`[WARN] Skipped ${file}: ${message}`);
}

const state = { allCommands, registeredGuilds: [] };

client.on(Events.InteractionCreate, (interaction) =>
  handleInteraction(interaction, client.slashCommands),
);
client.on(Events.MessageCreate, (message) => handleMention(message, client));
client.on(Events.MessageCreate, (message) =>
  handlePrefixCommand(message, prefixGroups),
);
client.once(Events.ClientReady, () => onReady(client, state));

(async () => {
  if (!config.TOKEN) {
    console.error(
      '[CRITICAL] TOKEN is not set. Add it to .env or the environment (see .env.example).',
    );
    process.exit(1);
  }

  if (config.REGISTER_COMMANDS_ON_START) {
    state.registeredGuilds = await registerCommands({
      token: config.TOKEN,
      clientId: config.CLIENT_ID,
      guildId: config.GUILD_ID,
      slashCommands,
    });
  }

  try {
    console.log('[INFO] Connecting to Discord...');
    await client.login(config.TOKEN);
  } catch (error) {
    console.error('[CRITICAL] Failed to connect to Discord:', error.message);
    process.exit(1);
  }
})();
