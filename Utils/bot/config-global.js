/**
 * GNOME Nepal Discord Bot - Configuration
 * =======================================
 * Single place where configuration is read. Values come from, in order:
 *   1. environment variables (or a local `.env` file)
 *   2. `config.json` in the project root (or the file named by CONFIG_PATH)
 *
 * `config.json` stays the primary source because the deploy workflow writes it
 * from the CONFIG_JSON secret. Environment variables only override it.
 *
 * Template placeholders such as "YOUR_GUILD_ID_HERE" are treated as unset, so
 * the bot can load the shipped `.config.json` for a dry run.
 */
const fs = require('fs');
const path = require('path');

require('dotenv').config({ quiet: true });

const ROOT = path.join(__dirname, '..', '..');

// Every key the bot understands. Keep existing names; add new ones at the end.
const KEYS = [
  'CLIENT_ID',
  'TOKEN',
  'GUILD_ID',
  'GITHUB_TOKEN',
  'REPORT_WEBHOOK_URL',
  'REPORT_LOG_CHANNEL_ID',
  'MOD_ROLE_ID',
  'MEMBER_ROLE_ID',
  'CONTRIBUTOR_ROLE_ID',
  'MAINTAINER_ROLE_ID',
  'RULES_CHANNEL_ID',
  'ANNOUNCEMENTS_CHANNEL_ID',
  'INTRODUCTIONS_CHANNEL_ID',
  'GENERAL_CHANNEL_ID',
  'Bot_DevLog_Channel_ID',
  'Bot_DevLog_Webhook_URL',
  'REGISTER_COMMANDS_ON_START',
];

const PLACEHOLDER = /^(YOUR_[A-Z0-9_]+_HERE|ID_here|Url_here)$/;

const isPlaceholder = (value) =>
  typeof value === 'string' && PLACEHOLDER.test(value.trim());

const clean = (value) => {
  if (value === undefined || value === null) return '';
  const text = String(value).trim();
  return isPlaceholder(text) ? '' : text;
};

const readConfigFile = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error(`[ERROR] Could not read ${file}: ${error.message}`);
    }
    return {};
  }
};

/**
 * Build the configuration object.
 * @param {object} [options]
 * @param {object} [options.env] - environment to read (defaults to process.env)
 * @param {string} [options.file] - path of the JSON config file
 */
const loadConfig = ({
  env = process.env,
  file = env.CONFIG_PATH
    ? path.resolve(env.CONFIG_PATH)
    : path.join(ROOT, 'config.json'),
} = {}) => {
  const fromFile = readConfigFile(file);
  const config = {};
  for (const key of KEYS) {
    config[key] = clean(env[key] ?? fromFile[key]);
  }

  // Commands are registered on startup unless explicitly turned off.
  config.REGISTER_COMMANDS_ON_START = !/^(0|false|no|off)$/i.test(
    config.REGISTER_COMMANDS_ON_START,
  );

  config.CONTRIBUTORS_URL =
    'https://raw.githubusercontent.com/GNOME-Nepal/contributors/main/contributors.json';
  return config;
};

/** Split the comma separated GUILD_ID value into a list of IDs. */
const guildIds = (value) =>
  (value || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

module.exports = {
  ...loadConfig(),
  KEYS,
  loadConfig,
  isPlaceholder,
  guildIds,
};
