/**
 * GNOME Nepal Discord Bot - Configuration
 * =======================================
 * All configuration comes from environment variables. For local development
 * put them in a `.env` file (copy `.env.example`). In production set them on
 * the host (CapRover app environment variables) or let the deploy workflow
 * write `.env` from the ENV_FILE secret.
 *
 * Legacy fallback: older deployments wrote `config.json` and
 * `Event/event.json`. Until those secrets are retired, values missing from the
 * environment are read from those files, with a warning. Remove the files to
 * finish the move to `.env`.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

/**
 * Every setting the bot understands: environment name → legacy JSON keys.
 * `file` is which legacy JSON file the old key lived in.
 */
const SETTINGS = {
  TOKEN: { legacy: ['TOKEN'] },
  CLIENT_ID: { legacy: ['CLIENT_ID'] },
  GUILD_ID: { legacy: ['GUILD_ID'] },
  GITHUB_TOKEN: { legacy: ['GITHUB_TOKEN'] },
  MEMBER_ROLE_ID: { legacy: ['MEMBER_ROLE_ID'] },
  CONTRIBUTOR_ROLE_ID: { legacy: ['CONTRIBUTOR_ROLE_ID'] },
  MAINTAINER_ROLE_ID: { legacy: ['MAINTAINER_ROLE_ID'] },
  MOD_ROLE_ID: { legacy: ['MOD_ROLE_ID'] },
  REPORT_WEBHOOK_URL: { legacy: ['REPORT_WEBHOOK_URL'] },
  REPORT_LOG_CHANNEL_ID: { legacy: ['REPORT_LOG_CHANNEL_ID'] },
  RULES_CHANNEL_ID: { legacy: ['RULES_CHANNEL_ID'] },
  ANNOUNCEMENTS_CHANNEL_ID: { legacy: ['ANNOUNCEMENTS_CHANNEL_ID'] },
  INTRODUCTIONS_CHANNEL_ID: { legacy: ['INTRODUCTIONS_CHANNEL_ID'] },
  GENERAL_CHANNEL_ID: { legacy: ['GENERAL_CHANNEL_ID'] },
  BOT_DEVLOG_CHANNEL_ID: { legacy: ['Bot_DevLog_Channel_ID'] },
  BOT_DEVLOG_WEBHOOK_URL: { legacy: ['Bot_DevLog_Webhook_URL'] },
  REGISTER_COMMANDS_ON_START: { legacy: [] },
  // UbuCon Asia "Guess the Mascot" event (Event/Ubucon-asia)
  UBUCON_GUESS_ENABLED: { legacy: ['Special_key'], file: 'event' },
  UBUCON_GUESS_CHANNEL_ID: { legacy: ['Channel_id'], file: 'event' },
  UBUCON_LOG_CHANNEL_ID: { legacy: ['UbuconAsia2025'], file: 'event' },
  UBUCON_MASCOT: { legacy: ['Mascot'], file: 'event' },
  UBUCON_WEBSITE: { legacy: ['Web'], file: 'event' },
  // Community features (all optional; a feature is off while its key is unset)
  DATA_DIR: { legacy: [] },
  WELCOME_CHANNEL_ID: { legacy: [] },
  COMMANDS_CHANNEL_ID: { legacy: [] },
  SUGGESTIONS_CHANNEL_ID: { legacy: [] },
  TICKET_CHANNEL_ID: { legacy: [] },
  EVENT_TIMEZONE_OFFSET: { legacy: [] },
  GITHUB_ORG: { legacy: [] },
  GITHUB_FEED_CHANNEL_ID: { legacy: [] },
  GITHUB_FEED_INTERVAL_MINUTES: { legacy: [] },
  GITHUB_FEED_LABEL: { legacy: [] },
};

const KEYS = Object.keys(SETTINGS);

// Values copied from old templates ("YOUR_GUILD_ID_HERE", "ID_here", ...)
const PLACEHOLDER =
  /^(YOUR_[A-Z0-9_]+_HERE|ID_here|Url_here|Your [A-Za-z ]+ ID)$/;

const isPlaceholder = (value) =>
  typeof value === 'string' && PLACEHOLDER.test(value.trim());

const clean = (value) => {
  if (value === undefined || value === null) return '';
  const text = String(value).trim();
  return isPlaceholder(text) ? '' : text;
};

const isTrue = (value) => /^(1|true|yes|on|enable|enabled)$/i.test(value);
const isFalse = (value) => /^(0|false|no|off|disable|disabled)$/i.test(value);

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error(`[ERROR] Could not read ${file}: ${error.message}`);
    }
    return null;
  }
};

/**
 * Build the configuration object.
 * @param {object} [options]
 * @param {object} [options.env] - environment to read (defaults to process.env)
 * @param {string} [options.root] - folder that may hold legacy JSON files
 */
const loadConfig = ({ env = process.env, root = ROOT } = {}) => {
  const legacyFiles = {
    config: readJson(path.join(root, 'config.json')),
    event: readJson(path.join(root, 'Event', 'event.json')),
  };
  const legacyUsed = new Set();

  const config = {};
  for (const [key, { legacy, file = 'config' }] of Object.entries(SETTINGS)) {
    let value = clean(env[key]);
    const source = legacyFiles[file];
    if (!value && source) {
      const legacyKey = legacy.find((name) => clean(source[name]));
      if (legacyKey) {
        value = clean(source[legacyKey]);
        legacyUsed.add(file === 'event' ? 'Event/event.json' : 'config.json');
      }
    }
    config[key] = value;
  }

  config.REGISTER_COMMANDS_ON_START = !isFalse(
    config.REGISTER_COMMANDS_ON_START,
  );
  config.UBUCON_GUESS_ENABLED = isTrue(config.UBUCON_GUESS_ENABLED);
  config.DATA_DIR = path.resolve(root, config.DATA_DIR || 'data');
  config.EVENT_TIMEZONE_OFFSET = config.EVENT_TIMEZONE_OFFSET || '+05:45';
  config.GITHUB_ORG = config.GITHUB_ORG || 'GNOME-Nepal';
  config.GITHUB_FEED_INTERVAL_MINUTES = Math.max(
    5,
    Number(config.GITHUB_FEED_INTERVAL_MINUTES) || 15,
  );
  config.GITHUB_FEED_LABEL = config.GITHUB_FEED_LABEL || 'good first issue';
  config.CONTRIBUTORS_URL =
    'https://raw.githubusercontent.com/GNOME-Nepal/contributors/main/contributors.json';

  // Old names, kept so existing code and forks keep working.
  config.Bot_DevLog_Channel_ID = config.BOT_DEVLOG_CHANNEL_ID;
  config.Bot_DevLog_Webhook_URL = config.BOT_DEVLOG_WEBHOOK_URL;

  Object.defineProperty(config, 'legacySources', {
    value: [...legacyUsed],
    enumerable: false,
  });
  return config;
};

/** Split the comma separated GUILD_ID value into a list of IDs. */
const guildIds = (value) =>
  (value || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

// Load .env from the project root (does not override real environment vars).
require('dotenv').config({ path: path.join(ROOT, '.env'), quiet: true });

const config = loadConfig();
if (config.legacySources.length) {
  console.warn(
    `[WARN] Reading settings from ${config.legacySources.join(' and ')}. ` +
      'These files are deprecated: move the values to environment variables or .env (see .env.example).',
  );
}

module.exports = {
  ...config,
  KEYS,
  SETTINGS,
  loadConfig,
  isPlaceholder,
  guildIds,
};
