/**
 * Dry run: load the configuration and every command, and serialize the slash
 * commands exactly as they would be sent to Discord. Makes no network calls
 * and needs no real token.
 *
 *   npm run check                                 uses config.json / env
 *   CONFIG_PATH=.config.json npm run check        uses the sample config
 */
const config = require('../Utils/bot/config-global');
const { loadCommands } = require('../Utils/cmds/commandLoader');
const { commandPayload } = require('../Utils/bot/registerCommands');

const { slashCommands, prefixGroups, errors } = loadCommands({ config });

let failed = errors.length > 0;
for (const { file, message } of errors) {
  console.error(`[FAIL] ${file}: ${message}`);
}

let payload = [];
try {
  payload = commandPayload(slashCommands);
} catch (error) {
  failed = true;
  console.error(`[FAIL] Could not serialize slash commands: ${error.message}`);
}

console.log(
  `[OK] ${payload.length} slash commands: ${payload.map((c) => `/${c.name}`).join(', ')}`,
);
for (const group of prefixGroups) {
  const names = [...group.commands.keys()].join(', ') || 'none';
  const role = group.roleId ? '' : ` (disabled: ${group.roleKey} not set)`;
  console.log(`[OK] ${group.prefix}: ${names}${role}`);
}

const unset = ['TOKEN', 'CLIENT_ID', 'GUILD_ID'].filter((key) => !config[key]);
if (unset.length) {
  console.log(`[INFO] Not set (needed to run the bot): ${unset.join(', ')}`);
}

process.exit(failed ? 1 : 0);
