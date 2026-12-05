const assert = require('assert').strict;
const {
  buildWelcomeEmbed,
  sendWelcomeDM,
} = require('../../System-Admin/welcome.js');

const createMember = (send) => ({
  user: {
    bot: false,
    username: 'newbie',
    tag: 'newbie#0001',
    displayAvatarURL: () => 'https://cdn.discordapp.com/avatars/1/abc.png',
  },
  guild: { id: '123456789012345678', name: 'GNOME Nepal' },
  send,
});

const channels = {
  rules: '111111111111111111',
  announcements: '222222222222222222',
  introductions: 'YOUR_INTRODUCTIONS_CHANNEL_ID_HERE',
  general: '',
};

const tests = {
  'embed includes username, avatar and intro': () => {
    const { data } = buildWelcomeEmbed(createMember(), channels);
    assert.match(data.title, /newbie/);
    assert.equal(
      data.thumbnail.url,
      'https://cdn.discordapp.com/avatars/1/abc.png',
    );
    assert.match(data.description, /GNOME Nepal/);
  },

  'embed links configured channels and skips placeholders': () => {
    const { data } = buildWelcomeEmbed(createMember(), channels);
    const links = data.fields[0].value;
    assert.match(links, /channels\/123456789012345678\/111111111111111111/);
    assert.match(links, /222222222222222222/);
    assert.doesNotMatch(links, /YOUR_INTRODUCTIONS/);
    assert.doesNotMatch(links, /General/);
  },

  'embed has no links field when no channels are configured': () => {
    const { data } = buildWelcomeEmbed(createMember(), {});
    assert.equal(data.fields, undefined);
  },

  'sends the embed as a DM': async () => {
    let payload;
    await sendWelcomeDM(
      createMember(async (p) => {
        payload = p;
      }),
      channels,
    );
    assert.equal(payload.embeds.length, 1);
  },

  'does not throw when DMs are closed': async () => {
    const closed = async () => {
      throw new Error('Cannot send messages to this user');
    };
    await sendWelcomeDM(createMember(closed), channels);
  },

  'skips bots': async () => {
    const member = createMember(async () => {
      throw new Error('should not DM bots');
    });
    member.user.bot = true;
    let warned = false;
    const originalWarn = console.warn;
    console.warn = () => {
      warned = true;
    };
    await sendWelcomeDM(member, channels);
    console.warn = originalWarn;
    assert.equal(warned, false);
  },
};

(async () => {
  let failed = 0;
  for (const [name, test] of Object.entries(tests)) {
    try {
      await test();
      console.log(`✓ ${name}`);
    } catch (error) {
      failed++;
      console.error(`✗ ${name}\n  ${error.message}`);
    }
  }
  console.log(
    `\n${Object.keys(tests).length - failed} passed, ${failed} failed`,
  );
  process.exit(failed ? 1 : 0);
})();
