/**
 * Event Loader - Loads custom event handlers from the Event directory
 * ==================================================================
 * This module loads and initializes custom event handlers from the Event directory.
 */

const fs = require('fs').promises;
const path = require('path');

/**
 * Loads and initializes the animal keyword detection system
 * @param {Client} client - The Discord client
 */
async function loadAnimalKeywordSystem(client) {
  try {
    const { UBUCON_GUESS_ENABLED } = require('../Utils/bot/config-global');

    if (!UBUCON_GUESS_ENABLED) {
      console.log(
        '[INFO] Animal Keyword Detection System is disabled. Set UBUCON_GUESS_ENABLED=true to enable it.',
      );
      return;
    }

    const guessPath = path.join(__dirname, 'Ubucon-asia/Guess.js');
    const animalSystem = require(guessPath);

    if (
      animalSystem &&
      typeof animalSystem.initAnimalKeywordSystem === 'function'
    ) {
      animalSystem.initAnimalKeywordSystem(client);
      console.log('[INFO] Successfully loaded Animal Keyword Detection System');
    } else {
      console.warn(
        '[WARN] Animal Keyword Detection System module found but initAnimalKeywordSystem function is missing',
      );
    }
  } catch (error) {
    console.error(
      '[ERROR] Failed to load Animal Keyword Detection System:',
      error.message,
    );
  }
}

/**
 * Registers the welcome DM sent to new members
 * @param {Client} client - The Discord client
 */
function loadWelcomeSystem(client) {
  try {
    const {
      RULES_CHANNEL_ID,
      ANNOUNCEMENTS_CHANNEL_ID,
      INTRODUCTIONS_CHANNEL_ID,
      GENERAL_CHANNEL_ID,
    } = require('../Utils/bot/config-global');
    const { initWelcome } = require('../Src/System-Admin/welcome.js');

    initWelcome(client, {
      rules: RULES_CHANNEL_ID,
      announcements: ANNOUNCEMENTS_CHANNEL_ID,
      introductions: INTRODUCTIONS_CHANNEL_ID,
      general: GENERAL_CHANNEL_ID,
    });
    console.log('[INFO] Successfully loaded Welcome DM System');
  } catch (error) {
    console.error('[ERROR] Failed to load Welcome DM System:', error.message);
  }
}

/**
 * Run one system's init function, logging instead of crashing on errors.
 * @param {string} name - shown in the logs
 * @param {Function} init - returns false when the system is disabled
 */
async function loadSystem(name, init) {
  try {
    const enabled = await init();
    if (enabled !== false) console.log(`[INFO] Loaded ${name}`);
  } catch (error) {
    console.error(`[ERROR] Failed to load ${name}:`, error.message);
  }
}

/** Welcome message in the gateway channel. */
function loadGatewayWelcome(client) {
  const config = require('../Utils/bot/config-global');
  const {
    initGatewayWelcome,
  } = require('../Src/System-Admin/gateway-welcome.js');
  return initGatewayWelcome(client, {
    channelId: config.WELCOME_CHANNEL_ID,
    channels: {
      introductions: config.INTRODUCTIONS_CHANNEL_ID,
      commands: config.COMMANDS_CHANNEL_ID,
      rules: config.RULES_CHANNEL_ID,
    },
  });
}

/** AutoMod actions relayed to the moderation log. */
function loadAutoModLog(client) {
  const { REPORT_LOG_CHANNEL_ID } = require('../Utils/bot/config-global');
  const { initAutoModLog } = require('../Src/System-Admin/automod-log.js');
  return initAutoModLog(client, REPORT_LOG_CHANNEL_ID);
}

/** Releases and good first issues from the GitHub org. */
function loadGitHubFeed(client) {
  const config = require('../Utils/bot/config-global');
  const { initGitHubFeed } = require('../Src/System-Admin/github-feed.js');
  return initGitHubFeed(client, config);
}

/**
 * Loads all custom event handlers
 * @param {Client} client - The Discord client
 */
async function loadEventHandlers(client) {
  console.log('[INFO] Loading custom event handlers...');

  await loadAnimalKeywordSystem(client);
  loadWelcomeSystem(client);
  await loadSystem('Gateway Welcome', () => loadGatewayWelcome(client));
  await loadSystem('AutoMod Log', () => loadAutoModLog(client));
  await loadSystem('GitHub Feed', () => loadGitHubFeed(client));

  console.log('[INFO] Custom event handlers loaded');
}

module.exports = {
  loadEventHandlers,
};
