# RoomStage MCP

[![mcptry](https://mcptry.com/badge/ai.roomstage/staging)](https://mcptry.com/servers/ai.roomstage/staging)

[RoomStage](https://www.roomstage.ai/) helps property professionals stage vacant rooms, remove furniture, restyle furnished spaces and review listing photos. This repository contains the official registry manifest and the source for a local MCP server that connects stdio clients to RoomStage. The hosted API and image processing backend are private.

[Setup guide](https://www.roomstage.ai/integrations/claude) · [Registry](https://registry.modelcontextprotocol.io/v0.1/servers/ai.roomstage%2Fstaging/versions/latest) · [Service status](https://mcptry.com/servers/ai.roomstage/staging)

## Connect directly

For clients that support Streamable HTTP and OAuth, add the following remote server and sign in with your RoomStage account.

```json
{
  "mcpServers": {
    "roomstage": {
      "type": "streamable-http",
      "url": "https://api.roomstage.ai/mcp"
    }
  }
}
```

### Discovery and permissions

The hosted endpoint accepts anonymous `initialize`, `notifications/initialized`, `ping` and `tools/list` messages. The catalogue contains descriptions, argument schemas and OAuth requirements. No account-specific data is included. Send one JSON-RPC message per request. Anonymous requests are limited to 90 per minute per IP per server instance.

Every `tools/call` requires a valid bearer token, including style browsing and cost estimates. If your client connects without a prompt, the first tool call can trigger OAuth. Clients that do not handle authentication on first use may need an explicit sign-in. A 401 response includes the protected resource metadata URL. The required scope is listed in each tool’s `_meta.securitySchemes`.

- `staging:read` permits styles, estimates and access to your jobs.
- `staging:spend` also permits uploads, credit-consuming edits and gallery creation or publishing.

Run `npm run check:discovery` to verify the public catalogue and an unauthenticated read challenge. This check sends no credentials, photos or editing requests.

Choose view-only access for estimates, styles and job history. An example request is “What styles are available and how many credits would three vacant rooms need? Do not edit them.”

## Local stdio adapter

Use Node.js 22.14 or newer. In this folder, run `npm ci --ignore-scripts` and `npm test`. Configure your MCP host with the absolute path to the entry point.

```json
{
  "mcpServers": {
    "roomstage": {
      "command": "node",
      "args": ["/absolute/path/to/roomstage-mcp/server.mjs"]
    }
  }
}
```

The adapter uses mcp-remote to open a browser for OAuth. Its credential cache is under your home directory in `.mcp-auth/roomstage-read` or `.mcp-auth/roomstage-edit`. Keep those files private. Revoke access from [Connected apps](https://app.roomstage.ai/settings/connected-apps).

The default adapter exposes only `list_styles`, `estimate_cost`, `list_jobs` and `get_job`. To enable photo editing and galleries, append `--allow-edits` to the args array and grant the requested permissions. The hosted service enforces permissions independently.

| Workflow | Tools |
| --- | --- |
| Upload authorised photos | `request_upload` |
| Apply an edit | `stage_images`, `declutter_images`, `style_furnished_rooms`, `restage_image` |
| Review and share | `create_gallery`, `publish_gallery` |

Each completed edit consumes one credit. Confirm costs before editing and check fixed features against the original. Review the draft and approve sharing before publication. Anyone with a gallery link can access the results. Connector gallery links expire after 30 days. [Image retention](https://www.roomstage.ai/privacy) is managed separately.

## Development

`adapter.mjs` implements the MCP tool handlers. `server.mjs` connects them to the authenticated remote transport. Tests run in-memory against a simulated upstream service and spend no credits. Please report issues through [RoomStage support](https://www.roomstage.ai/contact) without including tokens, account details or private photo links.
