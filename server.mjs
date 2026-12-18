import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdapter } from './adapter.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== '--allow-edits')) {
  console.error('Usage: node server.mjs [--allow-edits]');
  process.exit(2);
}
const allowEdits = args.includes('--allow-edits');
const scope = allowEdits ? 'staging:read staging:spend' : 'staging:read';
const client = new Client({ name: 'roomstage-stdio', version: '1.0.3' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [
    fileURLToPath(new URL('./node_modules/mcp-remote/dist/proxy.js', import.meta.url)),
    'https://api.roomstage.ai/mcp', '--transport', 'http-only',
    '--static-oauth-client-metadata', JSON.stringify({ scope, token_endpoint_auth_method: 'none' })
  ],
  env: { MCP_REMOTE_CONFIG_DIR: join(homedir(), '.mcp-auth', allowEdits ? 'roomstage-edit' : 'roomstage-read') }
});
const server = createAdapter(client, { allowEdits });
server.onclose = () => { void client.close(); };
try {
  await client.connect(transport);
  await server.connect(new StdioServerTransport());
} catch {
  console.error('Could not connect to RoomStage. Check network access and OAuth consent.');
  await client.close();
  process.exitCode = 1;
}
