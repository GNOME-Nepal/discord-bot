const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

/** One line per command, e.g. "📅 `/event` Community events". */
const describe = (cmd) => {
  const json = cmd.data.toJSON();
  const subs = (json.options ?? [])
    .filter((o) => o.type === 1)
    .map((o) => o.name);
  const usage = subs.length
    ? `/${json.name} ${subs.join('|')}`
    : cmd.syntax || `/${json.name}`;
  return `${cmd.emoji || '🔹'} \`${usage}\` ${json.description}`;
};

/** Split commands into everyone and staff (those with default permissions). */
function helpSections(slashCommands) {
  const everyone = [];
  const staff = [];
  for (const cmd of slashCommands.values()) {
    const json = cmd.data.toJSON();
    (json.default_member_permissions ? staff : everyone).push(describe(cmd));
  }
  return { everyone, staff };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription(
      'Displays a list of available commands and their descriptions.',
    ),
  name: 'help',
  description: 'Displays a list of available commands and their descriptions.',
  syntax: '/help',
  usage: '/help',
  emoji: '📚',
  helpSections,
  async execute(interaction) {
    const { everyone, staff } = helpSections(interaction.client.slashCommands);
    const embed = new EmbedBuilder()
      .setColor(0x00ae86)
      .setTitle('Help - Slash Commands')
      .setDescription(everyone.join('\n').slice(0, 4000));
    if (staff.length) {
      embed.addFields({
        name: '🛡️ Staff',
        value: staff.join('\n').slice(0, 1024),
      });
    }
    embed.setFooter({
      text: 'Prefix commands: "sudo help" (members), "$sudo help" (contributors), "$packman help" (maintainers)',
    });
    await interaction.reply({ embeds: [embed] });
  },
};
