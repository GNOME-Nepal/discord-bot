/**
 * GNOME Nepal Discord Bot - Interaction Handler
 * =============================================
 * Runs slash commands and their autocomplete handlers. Buttons and modals that
 * belong to a running command (report, purge, social, ...) are handled by that
 * command's own collector, so they are ignored here.
 */
const { MessageFlags } = require('discord.js');

const ERROR_REPLY = {
  content: 'There was an error while executing this command!',
  flags: MessageFlags.Ephemeral,
};

/**
 * @param {import('discord.js').Interaction} interaction
 * @param {import('discord.js').Collection} slashCommands
 */
async function handleInteraction(interaction, slashCommands) {
  if (interaction.isAutocomplete()) {
    const command = slashCommands.get(interaction.commandName);
    if (typeof command?.autocomplete !== 'function') return;
    try {
      await command.autocomplete(interaction);
    } catch (error) {
      console.error(
        `[ERROR] Autocomplete /${interaction.commandName}: ${error.message}`,
      );
      await interaction.respond([]).catch(() => {});
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = slashCommands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(
      `[ERROR] Slash command /${interaction.commandName}: ${error.message}`,
    );
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(ERROR_REPLY).catch(() => {});
    } else {
      await interaction.reply(ERROR_REPLY).catch(() => {});
    }
  }
}

module.exports = { handleInteraction };
