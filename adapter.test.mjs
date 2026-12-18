import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createAdapter } from './adapter.mjs';

for (const allowEdits of [false, true]) {
  test(allowEdits ? 'edit access requires opt-in' : 'read-only by default', async t => {
    const calls = [];
    const upstream = {
      listTools: async () => ({ tools: ['list_styles','publish_gallery','unknown'].map(name => ({
        name, inputSchema: { type: 'object' }, annotations: { readOnlyHint: name === 'list_styles' }
      })) }),
      callTool: async ({ name }) => {
        calls.push(name);
        return { content: [{ type: 'text', text: name }] };
      }
    };
    const local = createAdapter(upstream, { allowEdits });
    const client = new Client({ name: 'test', version: '1' });
    const [a,b] = InMemoryTransport.createLinkedPair();
    t.after(() => client.close());
    await local.connect(a);
    await client.connect(b);
    const names = (await client.listTools()).tools.map(t => t.name);
    assert.deepEqual(names, allowEdits ? ['list_styles','publish_gallery'] : ['list_styles']);
    for (const name of names) assert.equal((await client.callTool({ name })).content[0].text, name);
    if (!allowEdits) await assert.rejects(client.callTool({ name: 'publish_gallery' }), /unavailable/);
    await assert.rejects(client.callTool({ name: 'unknown' }), /unavailable/);
    assert.deepEqual(calls, names);
  });
}
