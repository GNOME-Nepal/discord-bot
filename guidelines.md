# GNOME Nepal Discord Bot Guidelines

This document provides setup, testing, and feature addition instructions.

<div align="center">
  <a href="https://www.instagram.com/gnomenepal/" target="_blank">
    <img src="public/socials/insta.svg" alt="Instagram" width="32">
  </a>
  <a href="https://www.linkedin.com/company/gnomenepal/" target="_blank">
    <img src="public/socials/linkedin.svg" alt="LinkedIn" width="32">
  </a>
  <a href="https://x.com/gnomeasia24" target="_blank">
    <img src="public/socials/x.svg" alt="X" width="32">
  </a>
  <a href="https://discord.gg/tpsVFJN8WC" target="_blank">
    <img src="public/socials/dc.svg" alt="Discord" width="32">
  </a>
</div>

### Prerequisites

- Node.js 22 or later
- npm (comes with Node.js)
- A Discord account with access to the [Discord Developer Portal](https://discord.com/developers/applications)

### Setting Up the Development Environment

1. Clone the repository:

   ```bash
   git clone <repository-url>
   cd discord-bot
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `config.json` file in the project root with your Discord credentials. You can simply rename the provided `.config.json` template file:

   ```bash
   cp .config.json config.json
   ```

   Then edit the `config.json` file with your actual credentials:

   ```json
   {
     "CLIENT_ID": "your-client-id",
     "TOKEN": "your-bot-token",
     "GUILD_ID": "your-guild-id",
     "MOD_ROLE_ID": "your-mod-role-id",
     "REPORT_WEBHOOK_URL": "your-webhook-url",
     "REPORT_LOG_CHANNEL_ID": "your-log-channel-id",
     "MEMBER_ROLE_ID": "your-member-role-id",
     "CONTRIBUTOR_ROLE_ID": "your-contributor-role-id",
     "MAINTAINER_ROLE_ID": "your-maintainer-role-id"
   }
   ```

4. Validate your token configuration:

   ```bash
   npm run ttest
   ```

5. Start the bot in development mode:
   ```bash
   npm run dev
   ```

## Testing Information

### Running Tests

The project uses Node.js's built-in test runner (`node:test`) and `assert`.
Tests live in `Src/Core/tests/` and end in `.test.js`.

```bash
npm test                                # all unit tests
CONFIG_PATH=.config.json npm run check  # dry run with the sample config
```

### Adding New Tests

1. Create `Src/Core/tests/my-feature.test.js`.
2. Import `test` from `node:test` and `assert` from `node:assert/strict`.
3. Use plain objects as fakes for Discord members, messages and interactions.
   Tests must not need a token or the network.

### Test Example

```javascript
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseCommand } = require('../events/messageCreate');

test('parseCommand splits the command name and arguments', () => {
  assert.deepEqual(parseCommand('sudo meme cats', 'sudo'), {
    commandName: 'meme',
    args: ['cats'],
  });
});
```

## Additional Development Information

### Project Structure

See the _Project Structure_ section of the [README](README.md).

### Command Structure

#### Slash Commands

Slash commands should be structured as follows:

```javascript
const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('command-name')
    .setDescription('Command description'),
  async execute(interaction) {
    // Command implementation
  },
};
```

#### Prefix / Role-Based Commands

Prefix / Role-based commands should be structured as follows:

```javascript
module.exports = {
  name: 'command-name',
  description: 'Command description',
  async execute(message, args) {
    // Command implementation
  },
};
```

### Adding New Commands

1. Create a new file in the appropriate directory:

   - Slash commands: `Src/Slash-Commands/`
   - Member commands: `Src/Member/`
   - Contributor commands: `Src/Contributor/`
   - Maintainer commands: `Src/Maintainer/`

2. Implement the command following the structure outlined above.

3. Run `npm test` and `npm run check`, then `npm run deploy` (or restart the
   bot) to register a new or changed slash command.

### Debugging

- Use `console.log()` statements to debug issues.
- Check the console output for error messages.
- The bot logs detailed information about command loading and registration at startup.
- Use the `tokentest.js` script to validate your token configuration.
