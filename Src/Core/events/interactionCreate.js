/**
 * GNOME Nepal Discord Bot - Interaction Handler
 * =============================================
 * Runs slash commands, their autocomplete handlers and persistent components.
 *
 * Persistent buttons and modals (suggestion votes, ticket close, ...) use a
 * custom ID of the form "<prefix>:<rest>". A command that exports
 * `componentPrefix` and `handleComponent(interaction)` receives every
 * component whose ID starts with "<componentPrefix>:", even after a restart.
 * Other components (report, purge, social, ...) belong to a running command's
 * own collector and are ignored here.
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

  if (interaction.isMessageComponent() || interaction.isModalSubmit()) {
    const prefix = interaction.customId.split(':')[0];
    const owner = [...slashCommands.values()].find(
      (cmd) => cmd.componentPrefix && cmd.componentPrefix === prefix,
    );
    if (!owner || !interaction.customId.includes(':')) return;
    try {
      await owner.handleComponent(interaction);
    } catch (error) {
      console.error(
        `[ERROR] Component ${interaction.customId}: ${error.message}`,
      );
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(ERROR_REPLY).catch(() => {});
      } else {
        await interaction.reply(ERROR_REPLY).catch(() => {});
      }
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
