const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildGatewayWelcome,
  sendGatewayWelcome,
  initGatewayWelcome,
} = require('../../System-Admin/gateway-welcome.js');

const member = (overrides = {}) => ({
  id: '555555555555555555',
  user: { bot: false, displayAvatarURL: () => 'https://cdn/avatar.png' },
  guild: { name: 'GNOME Nepal', memberCount: 394 },
  toString: () => '<@555555555555555555>',
  ...overrides,
});

const channels = {
  introductions: '1291070896236269568',
  commands: '1298337866270642226',
};

test('mentions only the newcomer', () => {
  const message = buildGatewayWelcome(member(), channels);
  assert.match(message.content, /<@555555555555555555>/);
  assert.deepEqual(message.allowedMentions.users, ['555555555555555555']);
  assert.deepEqual(message.allowedMentions.roles, []);
  assert.deepEqual(message.allowedMentions.parse, []);
});

test('points to #introduce with the template and /nick in #commands', () => {
  const { data } = buildGatewayWelcome(member(), channels).embeds[0];
  assert.match(data.description, /<#1291070896236269568>/);
  assert.match(data.description, /\/nick.*<#1298337866270642226>/);
  assert.match(data.fields[0].value, /\*\*Name:\*\*/);
  assert.match(data.fields[0].value, /GitHub \(optional\)/);
});

test('falls back to channel names when IDs are unset', () => {
  const { data } = buildGatewayWelcome(member(), {}).embeds[0];
  assert.match(data.description, /#introduce/);
  assert.match(data.description, /#commands/);
});

test('is disabled without WELCOME_CHANNEL_ID', () => {
  const client = { on: () => assert.fail('should not listen') };
  const log = console.log;
  console.log = () => {};
  assert.equal(initGatewayWelcome(client, { channelId: '' }), false);
  console.log = log;
});

test('sends to the gateway channel and skips bots', async () => {
  const sent = [];
  const channel = { isTextBased: () => true, send: async (m) => sent.push(m) };
  const client = {
    channels: { cache: new Map([['1291070895057670207', channel]]) },
  };
  const settings = { channelId: '1291070895057670207', channels };
  await sendGatewayWelcome(member({ client }), settings);
  await sendGatewayWelcome(
    member({ client, user: { bot: true, displayAvatarURL: () => '' } }),
    settings,
  );
  assert.equal(sent.length, 1);
});
