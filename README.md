# LSPD Gaming Discord Bot & Community Website

**Serve. Protect. Patrol.** This project supports an LSPDFR-focused GTA V Legacy single-player community with a Discord bot and a companion static website.

## Project structure

- `index.js` — Discord bot, slash-command registration, non-destructive server setup helpers, and health endpoint.
- `render.yaml` — Render free web-service blueprint.
- `website/index.html` — Main public community hub.
- `website/assets/css/style.css` — Website theme and responsive layout.
- `website/assets/js/main.js` — Sidebar active-state behavior.
- `website/pages/community-guide.html` — Member orientation and community spaces.
- `website/pages/patrol-guide.html` — Patrol shift planning and scenario ideas.
- `website/pages/modding-safety.html` — Backup, compatibility, and troubleshooting guidance.

## Discord bot deployment (Render)

The bot is connected to this GitHub repository and the `main` branch. Render auto-deploys new commits. The service uses Node.js, `npm install`, `npm start`, and the `/health` endpoint.

Required Render environment variables:
- `DISCORD_TOKEN` — bot token (secret; never commit it)
- `CLIENT_ID` — Discord application ID (configured in the Blueprint)
- `GUILD_ID` — optional server ID; enables fast guild-scoped command registration
- `SUGGESTIONS_CHANNEL_ID` — optional channel ID for suggestion submissions

Invite the bot with the `bot` and `applications.commands` scopes. The setup helpers need Manage Roles and Manage Channels; ensure the bot's role is positioned above roles it must manage.

## Server setup behavior

- `/lspd-setup` creates the starter layout while keeping matching channels and roles; it does not delete legacy items.
- `/lspd-welcome-setup` only checks/creates welcome and rules channels and updates bot-authored welcome/rules panels.
- `/lspd-staff-setup` checks staff roles and the private Staff Workshop category. It reconciles the category's intended staff access and synchronizes staff-channel permissions to the category.
- `/lspd-audit` is a read-only scan for duplicate matching roles, categories, and channels; it does not change or delete anything.\n- `/lspd-cleanup-fivem` is an explicit administrator-invoked cleanup action for a channel named `fivem-chat`; it does not run automatically.

## Website deployment

The `website/` directory is a static website connected to Vercel. Pushes to `main` trigger a Vercel deployment. No database or paid service is required for the static pages.

## Community direction

The community focuses on GTA V Legacy, LSPDFR, single-player law-enforcement gameplay, mod support, patrol scenarios, clips, and screenshots. FiveM chat is intentionally not part of the planned community layout.

## Safety

Never commit Discord bot tokens, credentials, private member information, or environment-variable values. Back up the game and mod files before installing or updating mods.
