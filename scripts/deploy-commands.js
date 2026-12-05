/**
 * Register slash commands with Discord without starting the bot.
 *
 *   npm run deploy
 *
 * Needs TOKEN, CLIENT_ID and GUILD_ID (config.json or environment). Run it
 * after adding, removing or changing a slash command's name or options. The
 * bot also registers commands on startup unless REGISTER_COMMANDS_ON_START is
 * set to false.
 */
const config = require('../Utils/bot/config-global');
const { loadCommands } = require('../Utils/cmds/commandLoader');
const { registerCommands } = require('../Utils/bot/registerCommands');

(async () => {
  const missing = ['TOKEN', 'CLIENT_ID', 'GUILD_ID'].filter(
    (key) => !config[key],
  );
  if (missing.length) {
    console.error(`[FAIL] Missing configuration: ${missing.join(', ')}`);
    process.exit(1);
  }

  const { slashCommands } = loadCommands({ config });
  const results = await registerCommands({
    token: config.TOKEN,
    clientId: config.CLIENT_ID,
    guildId: config.GUILD_ID,
    slashCommands,
  });
  process.exit(results.every((r) => r.status === '✓') ? 0 : 1);
})();
