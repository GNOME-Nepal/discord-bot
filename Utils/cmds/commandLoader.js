/**
 * GNOME Nepal Discord Bot - Command Loader
 * ========================================
 * Loads every command module under `Src/`.
 *
 * - A module that exports `data` (a SlashCommandBuilder) is a slash command,
 *   wherever it lives.
 * - A module that exports `name` and `execute(message, args)` is a prefix
 *   command. Its folder decides the prefix and the role needed to run it.
 */
const fs = require('fs');
const path = require('path');
const { Collection } = require('discord.js');

const SRC_DIR = path.join(__dirname, '..', '..', 'Src');

// Folders scanned for commands, in load order.
const COMMAND_DIRS = [
  'Slash-Commands',
  'Moderation',
  'Community',
  'Member',
  'Contributor',
  'Maintainer',
];

/** Prefix commands: folder → prefix and the config key of the role it needs. */
const PREFIX_GROUPS = [
  {
    dir: 'Member',
    prefix: 'sudo',
    roleKey: 'MEMBER_ROLE_ID',
    roleName: 'Member',
  },
  {
    dir: 'Contributor',
    prefix: '$sudo',
    roleKey: 'CONTRIBUTOR_ROLE_ID',
    roleName: 'Contributor',
  },
  {
    dir: 'Maintainer',
    prefix: '$packman',
    roleKey: 'MAINTAINER_ROLE_ID',
    roleName: 'Maintainer',
  },
];

/**
 * Load all commands.
 * @param {object} [options]
 * @param {object} [options.config] - configuration with the role IDs
 * @param {string} [options.srcDir] - folder that holds the command folders
 */
function loadCommands({
  config = require('../bot/config-global'),
  srcDir = SRC_DIR,
} = {}) {
  const slashCommands = new Collection();
  const prefixGroups = PREFIX_GROUPS.map((group) => ({
    ...group,
    roleId: config[group.roleKey] || '',
    commands: new Collection(),
  }));
  const allCommands = [];
  const errors = [];

  const record = (entry) => allCommands.push(entry);

  for (const dir of COMMAND_DIRS) {
    const dirPath = path.join(srcDir, dir);
    if (!fs.existsSync(dirPath)) continue;

    for (const file of fs.readdirSync(dirPath).sort()) {
      if (!file.endsWith('.js')) continue;
      const filePath = path.join(dirPath, file);
      let command;
      try {
        command = require(filePath);
      } catch (error) {
        errors.push({ file: `${dir}/${file}`, message: error.message });
        record({
          name: file,
          type: 'Unknown',
          role: 'N/A',
          description: `Load failed: ${error.message}`,
          status: '✗',
        });
        continue;
      }

      if (command.data && typeof command.execute === 'function') {
        const name = command.data.name;
        if (slashCommands.has(name)) {
          errors.push({
            file: `${dir}/${file}`,
            message: `duplicate slash command /${name}`,
          });
          continue;
        }
        slashCommands.set(name, command);
        record({
          name,
          type: 'Slash',
          role: 'Everyone',
          description: command.data.description || 'No description',
          status: '✓',
        });
        continue;
      }

      const group = prefixGroups.find((g) => g.dir === dir);
      if (group && command.name && typeof command.execute === 'function') {
        group.commands.set(command.name, command);
        record({
          name: command.name,
          type: 'Prefix',
          role: group.roleName,
          description: command.description || 'No description',
          status: group.roleId ? '✓' : '✗ (No Role ID)',
        });
        continue;
      }

      errors.push({
        file: `${dir}/${file}`,
        message: 'not a slash command or prefix command',
      });
      record({
        name: file,
        type: 'Unknown',
        role: 'N/A',
        description: 'Load failed: missing data/name or execute',
        status: '✗',
      });
    }
  }

  return { slashCommands, prefixGroups, allCommands, errors };
}

module.exports = { loadCommands, COMMAND_DIRS, PREFIX_GROUPS, SRC_DIR };
