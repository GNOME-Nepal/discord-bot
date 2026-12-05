# GNOME Nepal Discord Bot

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Discord](https://img.shields.io/discord/1233242660966236220)](https://discord.gg/tpsVFJN8WC)

<p align="center">
  <a href="https://nepal.gnome.org" target="_blank">
    <img src="public/images/icon.svg" alt="GNOME Nepal Logo" width="280">
  </a>
</p>

A Discord bot specifically designed for the GNOME Nepal community server, featuring role-based commands and community engagement tools.

## Overview

- [Node.js](https://nodejs.org/) 22 or later
- [discord.js](https://discord.js.org/) v14 with slash commands
- Role-based prefix commands for members, contributors and maintainers
- A welcome DM for new members, and community event systems in `Event/`

## Quick Start

1. Clone and install dependencies:

   ```bash
   git clone https://github.com/GNOME-Nepal/discord-bot.git
   cd discord-bot
   npm install
   ```

2. Create your configuration from the template:

   ```bash
   cp .config.json config.json
   ```

   Fill in `config.json` with your bot's values. Any key can also be set as
   an environment variable (or in a `.env` file, see `.env.example`), and the
   environment wins over `config.json`. Template values such as
   `YOUR_GUILD_ID_HERE` count as unset.

3. Check the setup, then start the bot:

   ```bash
   npm run check   # load config and all commands, no network
   npm run deploy  # register slash commands in GUILD_ID
   npm run dev     # start with auto-reload (npm start in production)
   ```

## Configuration

| Key                                                                                              | Required       | Used for                                                               |
| ------------------------------------------------------------------------------------------------ | -------------- | ---------------------------------------------------------------------- |
| `TOKEN`                                                                                          | yes            | Bot token from the Discord Developer Portal                            |
| `CLIENT_ID`                                                                                      | yes            | Application ID, for slash command registration                         |
| `GUILD_ID`                                                                                       | yes            | Server ID (comma separated for several servers)                        |
| `MEMBER_ROLE_ID`                                                                                 | for `sudo`     | Role allowed to run member commands                                    |
| `CONTRIBUTOR_ROLE_ID`                                                                            | for `$sudo`    | Role allowed to run contributor commands                               |
| `MAINTAINER_ROLE_ID`                                                                             | for `$packman` | Role allowed to run maintainer commands                                |
| `MOD_ROLE_ID`                                                                                    | no             | Moderator role                                                         |
| `GITHUB_TOKEN`                                                                                   | no             | Raises the GitHub API rate limit for `/about` and `/contributors`      |
| `REPORT_WEBHOOK_URL`                                                                             | for `/report`  | Webhook that receives reports                                          |
| `REPORT_LOG_CHANNEL_ID`                                                                          | no             | Report log channel                                                     |
| `RULES_CHANNEL_ID`, `ANNOUNCEMENTS_CHANNEL_ID`, `INTRODUCTIONS_CHANNEL_ID`, `GENERAL_CHANNEL_ID` | no             | Channel links in the welcome DM                                        |
| `Bot_DevLog_Channel_ID`, `Bot_DevLog_Webhook_URL`                                                | no             | Forward bot logs to a Discord channel                                  |
| `REGISTER_COMMANDS_ON_START`                                                                     | no             | Defaults to `true`. Set `false` to register only with `npm run deploy` |
| `CONFIG_PATH`                                                                                    | no             | Environment only: read a different JSON config file                    |

The bot uses the **Server Members** and **Message Content** privileged
intents. Enable both under _Bot_ in the Discord Developer Portal.

## Slash Commands

Slash commands are registered per guild, so changes show up instantly.

- The bot registers them on every start (unless `REGISTER_COMMANDS_ON_START=false`).
- `npm run deploy` registers them without starting the bot. Run it after you
  add a command or change a command's name, description or options.

## Commands

1. **Slash commands**, for everyone (`/help` lists them):
   `/about`, `/contributors`, `/help`, `/report`, `/social`
2. **Role-based prefix commands**:
   - Members: `sudo help`
   - Contributors: `$sudo help`
   - Maintainers: `$packman help`

## Project Structure

```
index.js                     entry point: load, register, wire events, log in
scripts/
  check.js                   dry run (npm run check)
  deploy-commands.js         slash command registration (npm run deploy)
Src/
  Slash-Commands/            slash commands for everyone
  Member/ Contributor/ Maintainer/   prefix commands, one folder per role
  System-Admin/welcome.js    welcome DM for new members
  Core/events/               interaction, prefix command, mention and ready handlers
  Core/tests/                unit tests (*.test.js)
Event/                       community event systems (event-loader.js)
Utils/
  bot/config-global.js       configuration (config.json + environment)
  bot/registerCommands.js    slash command registration
  cmds/commandLoader.js      loads every command under Src/
```

## Testing

```bash
npm test               # unit tests (node:test, no network)
npm run check          # dry run against config.json / environment
CONFIG_PATH=.config.json npm run check   # dry run against the sample config
npm run format:check   # Prettier
npm run ttest          # check real tokens against Discord and GitHub (network)
```

CI runs the formatting check, the unit tests and the sample-config dry run on
every pull request.

## Deployment

Pushing to `main` builds the Docker image, publishes it to GHCR and redeploys
it on CapRover (`.github/workflows/build-docker-file.yaml`). The workflow
writes `config.json` and `Event/event.json` from the `CONFIG_JSON` and
`EVENTS_JSON` secrets (base64) before building.

# Contributing

We welcome contributions to enhance this project! Whether you're fixing bugs, adding new features, or improving documentation, your help is appreciated.

For detailed guidelines, check out our contributing [Guidelines](guidelines.md).

## License

This project is licensed under the [MIT LICENSE](LICENSE).
