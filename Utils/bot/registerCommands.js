/**
 * GNOME Nepal Discord Bot - Command Registration
 * =============================================
 * Registers slash commands with Discord for each guild in GUILD_ID.
 * Guild commands update instantly, which suits a single community server.
 */
const { REST, Routes } = require('discord.js');
const { guildIds } = require('./config-global');

/** Serialize every slash command into the payload Discord expects. */
const commandPayload = (slashCommands) =>
  [...slashCommands.values()].map((cmd) =>
    typeof cmd.data.toJSON === 'function' ? cmd.data.toJSON() : cmd.data,
  );

/**
 * Register slash commands in every configured guild.
 * @param {object} options
 * @param {string} options.token - bot token
 * @param {string} options.clientId - application ID
 * @param {string} options.guildId - one guild ID or a comma separated list
 * @param {Collection} options.slashCommands - loaded slash commands
 * @param {REST} [options.rest] - REST client (injectable for tests)
 * @returns {Promise<Array<{id: string, status: string}>>}
 */
async function registerCommands({
  token,
  clientId,
  guildId,
  slashCommands,
  rest = new REST({ version: '10' }).setToken(token),
}) {
  const results = [];
  const ids = guildIds(guildId);
  if (!clientId || ids.length === 0) {
    console.warn(
      '[WARN] CLIENT_ID or GUILD_ID is not set, skipping slash command registration',
    );
    return results;
  }

  const body = commandPayload(slashCommands);
  for (const id of ids) {
    try {
      await rest.put(Routes.applicationGuildCommands(clientId, id), { body });
      results.push({ id, status: '✓' });
      console.log(`[OK] Registered ${body.length} commands for guild ${id}`);
    } catch (error) {
      const reason = error.code === 50001 ? 'Missing Access' : error.message;
      console.error(
        `[FAIL] Could not register commands in guild ${id}: ${reason}`,
      );
      results.push({ id, status: '✗' });
    }
  }
  return results;
}

module.exports = { registerCommands, commandPayload };
