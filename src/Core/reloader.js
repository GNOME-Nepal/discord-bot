const { loadCommands } = require('./command-loader');

const reloadCommands = async (client) => {
  // Clear the command cache
  for (const command of client.slashCommands.values()) {
    const commandPath = require.resolve(command.filePath);
    delete require.cache[commandPath];
  }
  for (const command of client.memberCommands.values()) {
    const commandPath = require.resolve(command.filePath);
    delete require.cache[commandPath];
  }
  for (const command of client.contributorCommands.values()) {
    const commandPath = require.resolve(command.filePath);
    delete require.cache[commandPath];
  }
  for (const command of client.maintainerCommands.values()) {
    const commandPath = require.resolve(command.filePath);
    delete require.cache[commandPath];
  }

  // Reload commands
  await loadCommands(client);
};

module.exports = { reloadCommands }; 