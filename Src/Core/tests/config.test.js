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

const ROOT = path.join(__dirname, '..', '..', '..');
const emptyRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gnome-bot-'));

/** A temp folder holding legacy config.json / Event/event.json files. */
const legacyRoot = ({ config, event }) => {
  const root = emptyRoot();
  if (config) {
    fs.writeFileSync(path.join(root, 'config.json'), JSON.stringify(config));
  }
  if (event) {
    fs.mkdirSync(path.join(root, 'Event'));
    fs.writeFileSync(
      path.join(root, 'Event', 'event.json'),
      JSON.stringify(event),
    );
  }
  return root;
};

test('reads settings from environment variables', () => {
  const config = loadConfig({
    env: { TOKEN: 'abc', GUILD_ID: '123' },
    root: emptyRoot(),
  });
  assert.equal(config.TOKEN, 'abc');
  assert.equal(config.GUILD_ID, '123');
  assert.deepEqual(config.legacySources, []);
});

test('missing settings are empty strings, never undefined', () => {
  const config = loadConfig({ env: {}, root: emptyRoot() });
  for (const key of KEYS) {
    assert.notEqual(config[key], undefined, key);
  }
  assert.equal(config.TOKEN, '');
});

test('.env.example documents every setting', () => {
  const example = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  for (const key of KEYS) {
    assert.match(example, new RegExp(`^${key}=`, 'm'), `${key} missing`);
  }
});

test('boolean settings', () => {
  const root = emptyRoot();
  assert.equal(loadConfig({ env: {}, root }).REGISTER_COMMANDS_ON_START, true);
  assert.equal(loadConfig({ env: {}, root }).UBUCON_GUESS_ENABLED, false);
  for (const value of ['false', '0', 'no', 'off']) {
    const config = loadConfig({
      env: { REGISTER_COMMANDS_ON_START: value },
      root,
    });
    assert.equal(config.REGISTER_COMMANDS_ON_START, false, value);
  }
  for (const value of ['true', '1', 'Enable']) {
    const config = loadConfig({ env: { UBUCON_GUESS_ENABLED: value }, root });
    assert.equal(config.UBUCON_GUESS_ENABLED, true, value);
  }
});

test('falls back to a legacy config.json and reports it', () => {
  const root = legacyRoot({
    config: { TOKEN: 'from-file', Bot_DevLog_Webhook_URL: 'https://hook' },
  });
  const config = loadConfig({ env: {}, root });
  assert.equal(config.TOKEN, 'from-file');
  assert.equal(config.BOT_DEVLOG_WEBHOOK_URL, 'https://hook');
  assert.deepEqual(config.legacySources, ['config.json']);
});

test('environment variables win over legacy files', () => {
  const root = legacyRoot({ config: { TOKEN: 'from-file' } });
  const config = loadConfig({ env: { TOKEN: 'from-env' }, root });
  assert.equal(config.TOKEN, 'from-env');
  assert.deepEqual(config.legacySources, []);
});

test('maps legacy Event/event.json keys to UBUCON_* settings', () => {
  const root = legacyRoot({
    event: {
      Special_key: 'Enable',
      Channel_id: '111',
      UbuconAsia2025: '222',
      Mascot: 'Red Panda',
    },
  });
  const config = loadConfig({ env: {}, root });
  assert.equal(config.UBUCON_GUESS_ENABLED, true);
  assert.equal(config.UBUCON_GUESS_CHANNEL_ID, '111');
  assert.equal(config.UBUCON_LOG_CHANNEL_ID, '222');
  assert.equal(config.UBUCON_MASCOT, 'Red Panda');
});

test('template placeholders are treated as unset', () => {
  const root = legacyRoot({
    config: { GUILD_ID: 'YOUR_GUILD_ID_HERE' },
    event: { Channel_id: 'Your Guessing Channel ID' },
  });
  const config = loadConfig({ env: { CLIENT_ID: 'ID_here' }, root });
  assert.equal(config.GUILD_ID, '');
  assert.equal(config.CLIENT_ID, '');
  assert.equal(config.UBUCON_GUESS_CHANNEL_ID, '');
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
