const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Collection } = require('discord.js');
const {
  handlePrefixCommand,
  matchPrefix,
  parseCommand,
} = require('../events/messageCreate');
const { resolveActivityType } = require('../events/ready');
const { ActivityType } = require('discord.js');

const groups = () => [
  {
    dir: 'Member',
    prefix: 'sudo',
    roleKey: 'MEMBER_ROLE_ID',
    roleName: 'Member',
    roleId: '10',
    commands: new Collection(),
  },
  {
    dir: 'Contributor',
    prefix: '$sudo',
    roleKey: 'CONTRIBUTOR_ROLE_ID',
    roleName: 'Contributor',
    roleId: '20',
    commands: new Collection(),
  },
  {
    dir: 'Maintainer',
    prefix: '$packman',
    roleKey: 'MAINTAINER_ROLE_ID',
    roleName: 'Maintainer',
    roleId: '',
    commands: new Collection(),
  },
];

const fakeMessage = (content, roles = []) => {
  const replies = [];
  return {
    content,
    author: { bot: false, id: 'u1' },
    guild: { members: { fetch: async () => null } },
    member: { roles: { cache: new Set(roles) } },
    reply: async (payload) => replies.push(payload.content),
    replies,
  };
};

test('matchPrefix tells sudo and $sudo apart', () => {
  assert.equal(matchPrefix('sudo help', groups()).prefix, 'sudo');
  assert.equal(matchPrefix('$sudo help', groups()).prefix, '$sudo');
  assert.equal(matchPrefix('$packman purge 5', groups()).prefix, '$packman');
  assert.equal(matchPrefix('sudoku', groups()), null);
});

test('parseCommand lowercases the name and splits arguments', () => {
  assert.deepEqual(parseCommand('$packman  Purge   10', '$packman'), {
    commandName: 'purge',
    args: ['10'],
  });
});

test('runs a command when the member has the role', async () => {
  const g = groups();
  let ran;
  g[0].commands.set('meme', { execute: async (_msg, args) => (ran = args) });
  await handlePrefixCommand(fakeMessage('sudo meme cats', ['10']), g);
  assert.deepEqual(ran, ['cats']);
});

test('refuses a member without the role', async () => {
  const g = groups();
  g[1].commands.set('ping', {
    execute: async () => assert.fail('should not run'),
  });
  const message = fakeMessage('$sudo ping', ['10']);
  await handlePrefixCommand(message, g);
  assert.match(message.replies[0], /Contributor/);
});

test('reports a disabled group when its role is not configured', async () => {
  const message = fakeMessage('$packman purge 5');
  const warn = console.warn;
  console.warn = () => {};
  await handlePrefixCommand(message, groups());
  console.warn = warn;
  assert.match(message.replies[0], /disabled/);
});

test('ignores bots and ordinary messages', async () => {
  const message = fakeMessage('hello sudo help', ['10']);
  await handlePrefixCommand(message, groups());
  const bot = fakeMessage('sudo help', ['10']);
  bot.author.bot = true;
  await handlePrefixCommand(bot, groups());
  assert.deepEqual([...message.replies, ...bot.replies], []);
});

test('activity types accept the legacy upper case names', () => {
  assert.equal(resolveActivityType('WATCHING'), ActivityType.Watching);
  assert.equal(resolveActivityType('listening'), ActivityType.Listening);
  assert.equal(resolveActivityType('nope'), ActivityType.Playing);
});
