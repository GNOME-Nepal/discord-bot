const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadCommands } = require('../../../Utils/cmds/commandLoader');
const {
  commandPayload,
  registerCommands,
} = require('../../../Utils/bot/registerCommands');

const config = {
  MEMBER_ROLE_ID: '1',
  CONTRIBUTOR_ROLE_ID: '2',
  MAINTAINER_ROLE_ID: '',
};

test('every command file loads without errors', () => {
  const { errors } = loadCommands({ config });
  assert.deepEqual(errors, []);
});

test('slash commands serialize to valid Discord payloads', () => {
  const { slashCommands } = loadCommands({ config });
  const payload = commandPayload(slashCommands);
  assert.ok(payload.length > 0);
  const names = new Set();
  for (const command of payload) {
    assert.match(command.name, /^[-_\p{L}\p{N}]{1,32}$/u);
    assert.ok(
      command.description.length >= 1 && command.description.length <= 100,
    );
    assert.ok(!names.has(command.name), `duplicate /${command.name}`);
    names.add(command.name);
  }
  for (const name of ['help', 'about', 'report', 'social', 'contributors']) {
    assert.ok(names.has(name), `/${name} should be loaded`);
  }
});

test('prefix commands are grouped by role folder', () => {
  const { prefixGroups } = loadCommands({ config });
  const byPrefix = Object.fromEntries(prefixGroups.map((g) => [g.prefix, g]));
  assert.ok(byPrefix.sudo.commands.has('help'));
  assert.ok(byPrefix.$sudo.commands.has('ping'));
  assert.ok(byPrefix.$packman.commands.has('purge'));
  assert.equal(byPrefix.sudo.roleId, '1');
  assert.equal(byPrefix.$packman.roleId, '');
});

test('every command has an execute function', () => {
  const { slashCommands, prefixGroups } = loadCommands({ config });
  for (const cmd of slashCommands.values())
    assert.equal(typeof cmd.execute, 'function');
  for (const group of prefixGroups) {
    for (const cmd of group.commands.values())
      assert.equal(typeof cmd.execute, 'function');
  }
});

test('registerCommands puts the payload to each guild', async () => {
  const { slashCommands } = loadCommands({ config });
  const calls = [];
  const rest = { put: async (route, { body }) => calls.push({ route, body }) };
  const results = await registerCommands({
    clientId: '42',
    guildId: '100, 200',
    slashCommands,
    rest,
  });
  assert.deepEqual(
    results.map((r) => r.status),
    ['✓', '✓'],
  );
  assert.equal(calls[0].route, '/applications/42/guilds/100/commands');
  assert.equal(calls[1].route, '/applications/42/guilds/200/commands');
  assert.equal(calls[0].body.length, slashCommands.size);
});

test('registerCommands skips registration without a guild', async () => {
  const rest = { put: async () => assert.fail('should not call Discord') };
  const results = await registerCommands({
    clientId: '42',
    guildId: '',
    slashCommands: new Map(),
    rest,
  });
  assert.deepEqual(results, []);
});

test('/help lists every slash command and separates staff commands', () => {
  const { slashCommands } = loadCommands({ config });
  const { helpSections } = slashCommands.get('help');
  const { everyone, staff } = helpSections(slashCommands);
  assert.equal(everyone.length + staff.length, slashCommands.size);
  assert.ok(staff.some((line) => line.includes('/ban')));
  assert.ok(everyone.some((line) => line.includes('/ticket open|close')));
  assert.ok(
    staff.join('\n').length <= 1024,
    'staff field must fit an embed field',
  );
  assert.ok(
    ![...everyone, ...staff].some((line) => line.includes('undefined')),
  );
});
