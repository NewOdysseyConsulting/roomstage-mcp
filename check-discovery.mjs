import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const manifest = JSON.parse(await readFile(new URL('./server.json', import.meta.url)));
const endpoint = new URL(manifest.remotes[0].url);
assert.equal(endpoint.href, 'https://api.roomstage.ai/mcp');
const client = new Client({ name: 'roomstage-discovery-check', version: manifest.version });
const read = new Set(['list_styles', 'estimate_cost', 'list_jobs', 'get_job']);
const expected = new Set([...read, 'request_upload', 'stage_images', 'declutter_images',
  'style_furnished_rooms', 'restage_image', 'create_gallery', 'publish_gallery']);
function checkArguments(schema) {
  for (const [name, field] of Object.entries(schema.properties ?? {})) {
    assert.ok(field.description?.trim(), 'Missing description for ' + name);
    checkArguments(field);
  }
  if (schema.items) checkArguments(schema.items);
}
try {
  await client.connect(new StreamableHTTPClientTransport(endpoint));
  const version = client.getServerVersion();
  assert.equal(version.name, 'roomstage');
  assert.equal(version.version, manifest.version);
  await client.ping();
  const { tools } = await client.listTools();
  assert.equal(tools.length, expected.size);
  assert.deepEqual(new Set(tools.map(tool => tool.name)), expected);
  for (const tool of tools) {
    assert.ok(tool.description?.trim().length > 40, tool.name);
    checkArguments(tool.inputSchema);
    const isRead = read.has(tool.name);
    assert.equal(tool.annotations.readOnlyHint, isRead);
    assert.equal(typeof tool.annotations.destructiveHint, 'boolean');
    assert.equal(typeof tool.annotations.openWorldHint, 'boolean');
    assert.deepEqual(tool._meta.securitySchemes, [{
      type: 'oauth2', scopes: [isRead ? 'staging:read' : 'staging:spend']
    }]);
  }
  console.log('RoomStage', version.version, 'public handshake, ping and 11 schemas passed');
} finally {
  await client.close();
}

const response = await fetch(endpoint, {
  method: 'POST',
  redirect: 'error',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_styles', arguments: {} } }),
  signal: AbortSignal.timeout(10000)
});
assert.equal(response.status, 401);
const challenge = response.headers.get('www-authenticate');
assert.match(challenge, /Bearer .*oauth-protected-resource\/mcp/);
assert.match(challenge, /scope="staging:read"/);
console.log('OAuth challenge passed');
