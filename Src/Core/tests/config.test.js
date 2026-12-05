const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  loadConfig,
  guildIds,
  isPlaceholder,
  KEYS,
} = require('../../../Utils/bot/config-global');

const writeConfig = (data) => {
  const file = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), 'gnome-bot-')),
    'config.json',
  );
  fs.writeFileSync(file, JSON.stringify(data));
  return file;
};

test('reads values from the config file', () => {
  const file = writeConfig({ TOKEN: 'abc', GUILD_ID: '123' });
  const config = loadConfig({ env: {}, file });
  assert.equal(config.TOKEN, 'abc');
  assert.equal(config.GUILD_ID, '123');
});

test('environment variables override the config file', () => {
  const file = writeConfig({ TOKEN: 'from-file' });
  const config = loadConfig({ env: { TOKEN: 'from-env' }, file });
  assert.equal(config.TOKEN, 'from-env');
});

test('template placeholders are treated as unset', () => {
  const file = path.join(__dirname, '..', '..', '..', '.config.json');
  const config = loadConfig({ env: {}, file });
  for (const key of KEYS) {
    if (key === 'REGISTER_COMMANDS_ON_START') continue;
    assert.equal(config[key], '', `${key} should be empty`);
  }
});

test('a missing config file gives empty values instead of crashing', () => {
  const config = loadConfig({ env: {}, file: '/nonexistent/config.json' });
  assert.equal(config.TOKEN, '');
  assert.equal(config.REGISTER_COMMANDS_ON_START, true);
});

test('REGISTER_COMMANDS_ON_START can be turned off', () => {
  for (const value of ['false', '0', 'no', 'off']) {
    const config = loadConfig({
      env: { REGISTER_COMMANDS_ON_START: value },
      file: '/none',
    });
    assert.equal(config.REGISTER_COMMANDS_ON_START, false, value);
  }
});

test('the sample config lists every known key', () => {
  const sample = require('../../../.config.json');
  for (const key of KEYS) {
    if (key === 'REGISTER_COMMANDS_ON_START') continue;
    assert.ok(key in sample, `${key} missing from .config.json`);
  }
});

test('guildIds splits a comma separated list', () => {
  assert.deepEqual(guildIds('1, 2,,3 '), ['1', '2', '3']);
  assert.deepEqual(guildIds(''), []);
});

test('isPlaceholder recognises template values', () => {
  assert.ok(isPlaceholder('YOUR_BOT_TOKEN_HERE'));
  assert.ok(isPlaceholder('ID_here'));
  assert.ok(!isPlaceholder('1233242660966236220'));
});
