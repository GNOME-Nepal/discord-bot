const { reloadCommands } = require('../Core/reloader');

module.exports = {
  name: 'reload',
  description: 'Reloads all commands.',
  async execute(message) {
    try {
      await reloadCommands(message.client);
      message.reply('All commands have been reloaded!');
    } catch (error) {
      console.error(error);
      message.reply('There was an error trying to reload commands.');
    }
  },
}; 