# LSPD Gaming Discord Bot
**Serve. Protect. Patrol.**

## Slash commands
- `/lspd-help` — Bot help
- `/lspd-about` — Community introduction
- `/mod-guide` — Moderator quick guide
- `/patrol-ideas` — Patrol scenario ideas
- `/suggest` — Submit a suggestion

## Render deployment
Blueprint `render.yaml` defines a free web service. Set environment variables:
- `DISCORD_TOKEN`: private Discord bot token; do not commit/share it
- `CLIENT_ID`: application ID is already configured in render.yaml
- `GUILD_ID`: optional server ID for faster guild command registration
- `SUGGESTIONS_CHANNEL_ID`: optional suggestions channel ID

Health endpoint: `/health`. Invite scopes: `bot` and `applications.commands`. Suggested permissions: View Channels, Send Messages, Embed Links.

Keep secrets out of GitHub.