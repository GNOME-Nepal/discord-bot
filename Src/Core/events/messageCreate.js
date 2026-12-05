/**
 * GNOME Nepal Discord Bot - Prefix Command Handler
 * ================================================
 * Runs role based prefix commands:
 *   sudo <cmd>      Member role
 *   $sudo <cmd>     Contributor role
 *   $packman <cmd>  Maintainer role
 */

const quietReply = (message, content) =>
  message.reply({ content, allowedMentions: { repliedUser: false } });

/**
 * Find the prefix group a message is addressed to, or null.
 * Prefixes are matched with a trailing space, so `$sudo ping` never matches
 * the `sudo` group.
 */
const matchPrefix = (content, prefixGroups) =>
  prefixGroups.find((group) => content.startsWith(`${group.prefix} `)) ?? null;

/** Split "sudo meme  cats" into { commandName: 'meme', args: ['cats'] }. */
const parseCommand = (content, prefix) => {
  const args = content
    .slice(prefix.length + 1)
    .trim()
    .split(/\s+/);
  const commandName = args.shift()?.toLowerCase() || '';
  return { commandName, args };
};

/**
 * @param {import('discord.js').Message} message
 * @param {Array} prefixGroups - from loadCommands()
 */
async function handlePrefixCommand(message, prefixGroups) {
  if (message.author.bot || !message.guild || !message.content) return;

  const group = matchPrefix(message.content, prefixGroups);
  if (!group) return;

  if (!group.roleId) {
    console.warn(
      `[WARN] ${group.roleName} commands disabled: ${group.roleKey} is not set`,
    );
    await quietReply(
      message,
      `\`${group.prefix}\` commands are disabled due to missing configuration`,
    );
    return;
  }

  const member =
    message.member ??
    (await message.guild.members.fetch(message.author.id).catch(() => null));
  if (!member) {
    await quietReply(message, 'Unable to verify your roles. Try again later.');
    return;
  }

  if (!member.roles.cache.has(group.roleId)) {
    await quietReply(
      message,
      `You need the **${group.roleName}** role to use \`${group.prefix}\` commands!`,
    );
    return;
  }

  const { commandName, args } = parseCommand(message.content, group.prefix);
  if (!commandName) {
    await quietReply(
      message,
      `Please specify a command after \`${group.prefix}\`.`,
    );
    return;
  }

  const command = group.commands.get(commandName);
  if (!command) {
    await quietReply(
      message,
      `Unknown command \`${commandName}\` for \`${group.prefix}\`.`,
    );
    return;
  }

  try {
    await command.execute(message, args);
  } catch (error) {
    console.error(
      `[ERROR] ${group.roleName} command ${commandName}: ${error.message}`,
    );
    await quietReply(
      message,
      'There was an error executing that command!',
    ).catch(() => {});
  }
}

module.exports = { handlePrefixCommand, matchPrefix, parseCommand };
