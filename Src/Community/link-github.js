/**
 * /link-github — link a GitHub account and get roles from GNOME-Nepal work.
 *
 *   /link-github start <username>   get a one-time code
 *   /link-github verify             check the code and sync roles
 *   /link-github sync               re-check roles (10 min cooldown)
 *   /link-github status             show the linked account
 *   /link-github unlink             remove the link
 */
const {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
  InteractionContextType,
} = require('discord.js');
const config = require('../../Utils/bot/config-global');
const { getGitHub, RateLimitError } = require('../../Utils/github/client');
const {
  CODE_TTL,
  isValidLogin,
  proofFound,
  decideRoles,
  rolesToAdd,
  fetchFacts,
  LinkStore,
} = require('../../Utils/github/roleSync');
const { isSnowflake, sendLog } = require('../../Utils/bot/discord-helpers');

let links;
const getLinks = () => (links ??= new LinkStore());

const privately = (interaction, payload) => {
  const body = typeof payload === 'string' ? { content: payload } : payload;
  return interaction.deferred || interaction.replied
    ? interaction.editReply(body)
    : interaction.reply({ ...body, flags: MessageFlags.Ephemeral });
};

const roleIds = () => ({
  contributor: isSnowflake(config.CONTRIBUTOR_ROLE_ID)
    ? config.CONTRIBUTOR_ROLE_ID
    : '',
  maintainer: isSnowflake(config.MAINTAINER_ROLE_ID)
    ? config.MAINTAINER_ROLE_ID
    : '',
});

/** Check GitHub, add earned roles and describe the result. */
async function syncMember(interaction, login) {
  const facts = await fetchFacts(getGitHub(), config.GITHUB_ORG, login);
  const decision = decideRoles(facts);
  const member = interaction.member;
  const toAdd = rolesToAdd(decision, member.roles.cache, roleIds());

  const added = [];
  for (const id of toAdd) {
    try {
      await member.roles.add(id, `GitHub role sync (${login})`);
      added.push(`<@&${id}>`);
    } catch (error) {
      decision.notes.push(`could not add <@&${id}>: ${error.message}`);
    }
  }
  getLinks().markSynced(member.id, { ...facts, added: toAdd });

  if (added.length) {
    await sendLog(interaction.client, {
      content: `🔗 GitHub sync: ${member} (\`${login}\`) received ${added.join(', ')}`,
    });
  }

  return new EmbedBuilder()
    .setColor(0x62a0ea)
    .setTitle(`GitHub: ${login}`)
    .setURL(`https://github.com/${login}`)
    .addFields(
      {
        name: `Merged PRs in ${config.GITHUB_ORG}`,
        value: String(facts.mergedPrs),
        inline: true,
      },
      {
        name: 'Org member',
        value: facts.isOrgMember ? 'Yes' : 'No (or private)',
        inline: true,
      },
      { name: 'Roles added', value: added.join(', ') || 'None' },
    )
    .setFooter({
      text: decision.notes.join(' · ').slice(0, 2000) || 'Up to date',
    });
}

const handlers = {
  async start(interaction) {
    const login = interaction.options
      .getString('username', true)
      .trim()
      .replace(/^@/, '');
    if (!isValidLogin(login))
      return privately(interaction, 'That is not a valid GitHub username.');
    const owner = getLinks().ownerOf(login);
    if (owner && owner !== interaction.user.id) {
      return privately(
        interaction,
        'That GitHub account is already linked to another member.',
      );
    }
    const code = getLinks().start(interaction.user.id, login);
    const embed = new EmbedBuilder()
      .setColor(0x62a0ea)
      .setTitle('Verify your GitHub account')
      .setDescription(
        [
          `Put this code in **one** of these places on **${login}**:`,
          `\`\`\`\n${code}\n\`\`\``,
          '• your GitHub **bio** (github.com/settings/profile), or',
          '• the **description** of a new public gist (gist.github.com)',
          '',
          'Then run `/link-github verify`. You can remove the code afterwards.',
        ].join('\n'),
      )
      .setFooter({ text: `The code expires in ${CODE_TTL / 60000} minutes.` });
    return privately(interaction, { embeds: [embed] });
  },

  async verify(interaction) {
    const pending = getLinks().pending(interaction.user.id);
    if (!pending) {
      return privately(
        interaction,
        'Start with `/link-github start <username>` (codes expire after an hour).',
      );
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const github = getGitHub();
    const user = await github.getUser(pending.login);
    if (!user)
      return privately(
        interaction,
        `GitHub user \`${pending.login}\` was not found.`,
      );
    const gists = proofFound({ bio: user.bio }, pending.code)
      ? []
      : await github.listGists(pending.login);
    if (!proofFound({ bio: user.bio, gists }, pending.code)) {
      return privately(
        interaction,
        `I could not find \`${pending.code}\` in the bio or a public gist description of \`${pending.login}\`. GitHub can take a minute to update; try again shortly.`,
      );
    }
    const owner = getLinks().ownerOf(user.login);
    if (owner && owner !== interaction.user.id) {
      return privately(
        interaction,
        'That GitHub account is already linked to another member.',
      );
    }
    getLinks().link(interaction.user.id, user.login);
    try {
      const embed = await syncMember(interaction, user.login);
      return privately(interaction, { content: '✅ Linked!', embeds: [embed] });
    } catch (error) {
      console.warn(
        `[WARN] GitHub role sync for ${user.login}: ${error.message}`,
      );
      return privately(
        interaction,
        `✅ Linked to \`${user.login}\`, but checking roles failed (${error.message}). Try \`/link-github sync\` later.`,
      );
    }
  },

  async sync(interaction) {
    const link = getLinks().get(interaction.user.id);
    if (!link)
      return privately(
        interaction,
        'Link an account first with `/link-github start`.',
      );
    const wait = getLinks().cooldownLeft(interaction.user.id);
    if (wait > 0) {
      return privately(
        interaction,
        `You can sync again <t:${Math.ceil((Date.now() + wait) / 1000)}:R>.`,
      );
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    return privately(interaction, {
      embeds: [await syncMember(interaction, link.login)],
    });
  },

  async status(interaction) {
    const link = getLinks().get(interaction.user.id);
    if (!link) return privately(interaction, 'No GitHub account is linked.');
    return privately(
      interaction,
      `Linked to [${link.login}](https://github.com/${link.login}) since <t:${Math.floor(link.verifiedAt / 1000)}:D>.`,
    );
  },

  async unlink(interaction) {
    const had = getLinks().unlink(interaction.user.id);
    return privately(
      interaction,
      had
        ? 'Unlinked. Roles you already have were not removed.'
        : 'No GitHub account was linked.',
    );
  },
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('link-github')
    .setDescription(
      'Link your GitHub account to get Contributor/Maintainer roles',
    )
    .setContexts(InteractionContextType.Guild)
    .addSubcommand((s) =>
      s
        .setName('start')
        .setDescription('Get a verification code for your GitHub account')
        .addStringOption((o) =>
          o
            .setName('username')
            .setDescription('Your GitHub username')
            .setRequired(true)
            .setMaxLength(39),
        ),
    )
    .addSubcommand((s) =>
      s.setName('verify').setDescription('Check the code and sync your roles'),
    )
    .addSubcommand((s) =>
      s
        .setName('sync')
        .setDescription('Re-check your GitHub work and update roles'),
    )
    .addSubcommand((s) =>
      s.setName('status').setDescription('Show your linked GitHub account'),
    )
    .addSubcommand((s) =>
      s
        .setName('unlink')
        .setDescription('Remove the link to your GitHub account'),
    ),
  emoji: '🔗',
  async execute(interaction) {
    try {
      return await handlers[interaction.options.getSubcommand()](interaction);
    } catch (error) {
      if (error instanceof RateLimitError)
        return privately(interaction, error.message);
      throw error;
    }
  },
};
