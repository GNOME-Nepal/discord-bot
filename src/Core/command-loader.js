const fs = require('fs').promises;
const path = require('path');
const { Collection } = require('discord.js');

const loadCommands = async (client) => {
  const allCommands = [];
  const commandCollections = {
    slashCommands: new Collection(),
    memberCommands: new Collection(),
    contributorCommands: new Collection(),
    maintainerCommands: new Collection(),
  };

  const commandFolders = [
    { name: 'Member', collection: commandCollections.memberCommands },
    { name: 'Contributor', collection: commandCollections.contributorCommands },
    { name: 'Maintainer', collection: commandCollections.maintainerCommands },
    { name: 'Slash-Commands', collection: commandCollections.slashCommands },
  ];

  for (const folder of commandFolders) {
    const commandFiles = await fs.readdir(path.join(__dirname, '..', '..', 'src', folder.name));

    for (const file of commandFiles) {
      if (file.endsWith('.js')) {
        const command = require(path.join(__dirname, '..', '..', 'src', folder.name, file));
        if (folder.name === 'Slash-Commands') {
          commandCollections.slashCommands.set(command.data.name, command);
        } else {
          folder.collection.set(command.name, command);
        }
        allCommands.push(command);
      }
    }
  }

  client.slashCommands = commandCollections.slashCommands;
  client.memberCommands = commandCollections.memberCommands;
  client.contributorCommands = commandCollections.contributorCommands;
  client.maintainerCommands = commandCollections.maintainerCommands;

  return allCommands;
};

module.exports = { loadCommands }; 