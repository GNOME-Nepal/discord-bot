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
- A welcome DM and a welcome in #gateway for new members
- Moderation with numbered, logged cases, plus an AutoMod log
- GitHub role sync (`/link-github`) and a GitHub feed of releases and good first issues
- Events, polls, suggestions and private help tickets
- Community event systems in `Event/` (UbuCon Asia "Guess the Mascot")

## Quick Start

1. Clone and install dependencies:

   ```bash
   git clone https://github.com/GNOME-Nepal/discord-bot.git
   cd discord-bot
   npm install
   ```

2. Create your `.env` from the template and fill it in:

   ```bash
   cp .env.example .env
   ```

   All settings are environment variables. `.env` is for local development
   and is gitignored; real environment variables win over it.

3. Check the setup, then start the bot:

   ```bash
   npm run check   # load settings and all commands, no network
   npm run deploy  # register slash commands in GUILD_ID
   npm run dev     # start with auto-reload (npm start in production)
   ```

## Configuration

All settings are listed with comments in [`.env.example`](.env.example).

| Variable                                                                                                      | Required       | Used for                                                               |
| ------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------- |
| `TOKEN`                                                                                                       | yes            | Bot token from the Discord Developer Portal                            |
| `CLIENT_ID`                                                                                                   | yes            | Application ID, for slash command registration                         |
| `GUILD_ID`                                                                                                    | yes            | Server ID (comma separated for several servers)                        |
| `MEMBER_ROLE_ID`                                                                                              | for `sudo`     | Role allowed to run member commands                                    |
| `CONTRIBUTOR_ROLE_ID`                                                                                         | for `$sudo`    | Role allowed to run contributor commands                               |
| `MAINTAINER_ROLE_ID`                                                                                          | for `$packman` | Role allowed to run maintainer commands                                |
| `MOD_ROLE_ID`                                                                                                 | no             | Moderator role                                                         |
| `GITHUB_TOKEN`                                                                                                | no             | Raises the GitHub API rate limit for `/about` and `/contributors`      |
| `REPORT_WEBHOOK_URL`                                                                                          | for `/report`  | Webhook that receives reports                                          |
| `REPORT_LOG_CHANNEL_ID`                                                                                       | no             | Report log channel                                                     |
| `RULES_CHANNEL_ID`, `ANNOUNCEMENTS_CHANNEL_ID`, `INTRODUCTIONS_CHANNEL_ID`, `GENERAL_CHANNEL_ID`              | no             | Channel links in the welcome DM                                        |
| `BOT_DEVLOG_CHANNEL_ID`, `BOT_DEVLOG_WEBHOOK_URL`                                                             | no             | Forward bot logs to a Discord channel                                  |
| `REGISTER_COMMANDS_ON_START`                                                                                  | no             | Defaults to `true`. Set `false` to register only with `npm run deploy` |
| `UBUCON_GUESS_ENABLED`, `UBUCON_GUESS_CHANNEL_ID`, `UBUCON_LOG_CHANNEL_ID`, `UBUCON_MASCOT`, `UBUCON_WEBSITE` | no             | UbuCon Asia "Guess the Mascot" event                                   |

### Community feature settings

Features that need a new channel (gateway welcome, GitHub feed, suggestions,
tickets) stay **off until their key is set**. Features that use existing keys
work as soon as the bot starts: the moderation commands and AutoMod log (with
`REPORT_LOG_CHANNEL_ID`), `/event`, `/poll`, and `/link-github` role grants
(with `CONTRIBUTOR_ROLE_ID`/`MAINTAINER_ROLE_ID`; note that Maintainer unlocks
the `$packman` commands). Channel IDs marked _(fill in)_ are guesses from the
public Discord guide and must be confirmed by a server admin.

| Variable                                    | Feature                                                          | Notes                                                                                                                                                                                            |
| ------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `WELCOME_CHANNEL_ID`                        | Welcome in #gateway                                              | _(fill in)_ #gateway is probably `1291070895057670207`                                                                                                                                           |
| `INTRODUCTIONS_CHANNEL_ID`                  | Welcome in #gateway, welcome DM                                  | _(fill in)_ #introduce is probably `1291070896236269568`                                                                                                                                         |
| `COMMANDS_CHANNEL_ID`                       | Welcome `/nick` reminder                                         | _(fill in)_ #commands is probably `1298337866270642226`                                                                                                                                          |
| `REPORT_LOG_CHANNEL_ID`                     | Moderation cases, AutoMod log, ticket transcripts, role sync log | existing key                                                                                                                                                                                     |
| `MOD_ROLE_ID`                               | Pinged in new tickets; counts as staff                           | existing key                                                                                                                                                                                     |
| `CONTRIBUTOR_ROLE_ID`, `MAINTAINER_ROLE_ID` | Granted by `/link-github`                                        | existing keys                                                                                                                                                                                    |
| `GITHUB_TOKEN`                              | Role sync and feed                                               | optional; raises the rate limit and is **required to grant Maintainer**                                                                                                                          |
| `GITHUB_ORG`                                | Role sync and feed                                               | default `GNOME-Nepal`                                                                                                                                                                            |
| `GITHUB_FEED_CHANNEL_ID`                    | GitHub feed                                                      | _(fill in)_                                                                                                                                                                                      |
| `GITHUB_FEED_INTERVAL_MINUTES`              | GitHub feed                                                      | default `15`, minimum `5`                                                                                                                                                                        |
| `GITHUB_FEED_LABEL`                         | GitHub feed                                                      | default `good first issue`                                                                                                                                                                       |
| `ANNOUNCEMENTS_CHANNEL_ID`                  | `/event create` default channel                                  | existing key                                                                                                                                                                                     |
| `EVENT_TIMEZONE_OFFSET`                     | `/event create`                                                  | default `+05:45` (Nepal)                                                                                                                                                                         |
| `SUGGESTIONS_CHANNEL_ID`                    | `/suggest`, default for `/poll`                                  | _(fill in)_                                                                                                                                                                                      |
| `TICKET_CHANNEL_ID`                         | `/ticket`                                                        | _(fill in)_ a text channel members can **view** (sending can be denied); tickets are private threads in it, so only the opener and moderators see each one. Give moderators Manage Threads there |
| `DATA_DIR`                                  | Storage                                                          | default `./data` (`/app/data` in Docker)                                                                                                                                                         |

**Moving from `config.json`:** the old `config.json` and `Event/event.json`
files are deprecated. If they exist, the bot still reads any value that is not
set in the environment and logs a warning. Copy the values into `.env` (or the
host's environment variables) and delete the files. Renamed keys:
`Bot_DevLog_Channel_ID` → `BOT_DEVLOG_CHANNEL_ID`,
`Bot_DevLog_Webhook_URL` → `BOT_DEVLOG_WEBHOOK_URL`, and in `event.json`
`Special_key` → `UBUCON_GUESS_ENABLED`, `Channel_id` → `UBUCON_GUESS_CHANNEL_ID`,
`UbuconAsia2025` → `UBUCON_LOG_CHANNEL_ID`, `Mascot` → `UBUCON_MASCOT`,
`Web` → `UBUCON_WEBSITE`.

### Intents and permissions

Gateway intents (Developer Portal → _Bot_):

- **Server Members** (privileged): welcome DM and #gateway welcome
- **Message Content** (privileged): prefix commands and the UbuCon event
- Guilds, Guild Messages and **AutoModeration Execution** (not privileged,
  nothing to enable)

Bot role permissions:

| Permission                                                                              | Needed for                                                    |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| View Channels, Send Messages, Embed Links, Attach Files, Read Message History           | everything                                                    |
| Timeout Members, Kick Members, Ban Members                                              | `/timeout`, `/kick`, `/ban`, `/unban`                         |
| Manage Roles (bot role above Contributor and Maintainer)                                | `/link-github` role sync                                      |
| Manage Server                                                                           | receiving AutoMod action events                               |
| Create Private Threads, Create Public Threads, Send Messages in Threads, Manage Threads | `/ticket`, suggestion threads                                 |
| Send Polls                                                                              | `/poll`                                                       |
| Create Events (or Manage Events)                                                        | `/event create`                                               |
| Mention @everyone, @here and All Roles                                                  | only if the role pinged by `/event create` is not mentionable |
| Manage Messages                                                                         | `$packman purge`                                              |

Moderation commands also check that both the caller and the bot rank above
the target.

### GitHub token

`GITHUB_TOKEN` is optional. Without it the bot uses GitHub's public limit of
60 requests per hour, which is enough for the feed and occasional
`/link-github` checks, but Maintainer is never granted because write access
can't be read anonymously. To enable Maintainer, create a token **as an org
member who has push access** to the org's repositories: a fine-grained token
for the GNOME-Nepal organisation with _Metadata: read_ and _Members: read_, or
a classic token with `read:org`. It needs no write scopes.

### Storage

Moderation cases, suggestions, tickets, GitHub links and feed state are small
JSON files in `DATA_DIR` (no database). In Docker the folder is `/app/data`.
**On CapRover, add a persistent directory mapped to `/app/data`** (App
Configs → Persistent Directories), or the data is wiped on every deploy and
case numbers start again at 1. A CapRover persistent directory (a Docker
named volume) starts out owned by the image's `node` user, so it is writable.
If you bind-mount a host path instead, make it writable by UID 1000
(`chown 1000:1000 <path>`).

## Slash Commands

Slash commands are registered per guild, so changes show up instantly.

- The bot registers them on every start (unless `REGISTER_COMMANDS_ON_START=false`).
- `npm run deploy` registers them without starting the bot. Run it after you
  add a command or change a command's name, description or options.

## Commands

1. **Slash commands** (`/help` lists them):
   - Everyone: `/about`, `/contributors`, `/help`, `/report`, `/social`,
     `/link-github`, `/poll`, `/suggest new`, `/ticket open|close`
   - Staff (hidden from members without the permission): `/warn`,
     `/timeout`, `/kick`, `/ban`, `/unban`, `/cases list|view`,
     `/event create`; `/suggest status` needs the Mod role or Manage Messages
2. **Role-based prefix commands**:
   - Members: `sudo help`
   - Contributors: `$sudo help`
   - Maintainers: `$packman help`

## Features

- **Welcome in #gateway**: mentions the newcomer once, points to #introduce
  with the intro template from the Discord guide and reminds them to set a
  real name with `/nick` in #commands. The welcome DM still goes out too.
- **Moderation**: `/warn`, `/timeout`, `/kick`, `/ban`, `/unban` record a
  case with a per-server number and log it to the log channel; `/cases`
  looks them up. AutoMod actions are relayed to the same channel.
- **GitHub role sync**: `/link-github start <username>` gives a one-time
  code to put in the GitHub bio or a public gist description;
  `/link-github verify` checks it and grants **Contributor** for a merged PR
  in the org and **Maintainer** for an org member with write access (needs
  `GITHUB_TOKEN`). Roles are only added, never removed. `/link-github sync`
  re-checks (10 minute cooldown).
- **GitHub feed**: new releases and issues labelled `good first issue` in the
  org are posted to the feed channel. One request per poll, with ETags.
- **Events**: `/event create` makes a Discord scheduled event and posts an
  announcement, optionally mentioning a role.
- **Polls and suggestions**: `/poll` posts a native Discord poll;
  `/suggest new` posts a numbered suggestion with up/down votes and a
  discussion thread; staff use `/suggest status`.
- **Help tickets**: `/ticket open` creates a private thread with the
  moderators; closing it saves a transcript to the log channel.

## Project Structure

```
index.js                     entry point: load, register, wire events, log in
scripts/
  check.js                   dry run (npm run check)
  deploy-commands.js         slash command registration (npm run deploy)
Src/
  Slash-Commands/            general slash commands
  Moderation/                warn, timeout, kick, ban, unban, cases
  Community/                 link-github, event, poll, suggest, ticket
  Member/ Contributor/ Maintainer/   prefix commands, one folder per role
  System-Admin/              welcome DM, gateway welcome, AutoMod log, GitHub feed
  Core/events/               interaction, prefix command, mention and ready handlers
  Core/tests/                unit tests (*.test.js)
Event/                       community event systems (event-loader.js)
Utils/
  bot/config-global.js       settings from environment variables / .env
  bot/registerCommands.js    slash command registration
  bot/store.js               JSON file storage in DATA_DIR
  cmds/commandLoader.js      loads every command under Src/
  moderation/                cases, hierarchy checks
  github/                    GitHub client, role sync, feed
  community/                 suggestions, tickets
```

## Testing

```bash
npm test               # unit tests (node:test, no network)
npm run check          # dry run with your .env (also works with nothing set)
npm run format:check   # Prettier
npm run ttest          # check real tokens against Discord and GitHub (network)
```

CI runs the formatting check, the unit tests and a dry run with no settings on
every pull request.

## Deployment

Pushing to `main` builds the Docker image, publishes it to GHCR and redeploys
it on CapRover (`.github/workflows/build-docker-file.yaml`). Set the bot's
settings as environment variables on the CapRover app (_App Configs →
Environmental Variables_); no settings file is baked into the image.

While the old `CONFIG_JSON` and `EVENTS_JSON` repository secrets exist, the
workflow still writes `config.json` and `Event/event.json` into the image as a
fallback. Delete those secrets once the CapRover environment variables are set.

# Contributing

We welcome contributions to enhance this project! Whether you're fixing bugs, adding new features, or improving documentation, your help is appreciated.

For detailed guidelines, check out our contributing [Guidelines](guidelines.md).

## License

This project is licensed under the [MIT LICENSE](LICENSE).
