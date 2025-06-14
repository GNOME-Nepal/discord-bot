/**
 * NOTICE:
 * This file contains configuration tokens used throughout the application.
 * Any changes to this file should be carefully reviewed to ensure they do not
 * affect other parts of the application that rely on these configuration values.
 */

module.exports = {
  CLIENT_ID: process.env.CLIENT_ID,
  TOKEN: process.env.TOKEN,
  GUILD_ID: process.env.GUILD_ID,
  GITHUB_TOKEN: process.env.GITHUB_TOKEN,
  REPORT_WEBHOOK_URL: process.env.REPORT_WEBHOOK_URL,
  REPORT_LOG_CHANNEL_ID: process.env.REPORT_LOG_CHANNEL_ID,
  MOD_ROLE_ID: process.env.MOD_ROLE_ID || '',
  MEMBER_ROLE_ID: process.env.MEMBER_ROLE_ID || '',
  CONTRIBUTOR_ROLE_ID: process.env.CONTRIBUTOR_ROLE_ID || '',
  MAINTAINER_ROLE_ID: process.env.MAINTAINER_ROLE_ID || '',
  CONTRIBUTORS_URL:
    'https://raw.githubusercontent.com/GNOME-Nepal/contributors/main/contributors.json',
};
