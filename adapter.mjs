import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema, ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';

const read = ['list_styles', 'estimate_cost', 'list_jobs', 'get_job'];
const write = ['request_upload', 'stage_images', 'declutter_images',
  'style_furnished_rooms', 'restage_image', 'create_gallery', 'publish_gallery'];

export function createAdapter(client, { allowEdits = false } = {}) {
  const allowed = new Set(allowEdits ? [...read, ...write] : read);
  const server = new Server({ name: 'roomstage', version: '1.0.3' }, {
    capabilities: { tools: {} },
    instructions: 'Use only authorised photos. Estimate costs and confirm before editing. Obtain explicit approval before publishing a gallery.'
  });
  server.setRequestHandler(ListToolsRequestSchema, async ({ params }) => {
    const { tools, nextCursor } = await client.listTools(params);
    return { tools: tools.filter(t => allowed.has(t.name) &&
      (allowEdits || t.annotations?.readOnlyHint === true)), nextCursor };
  });
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, { signal }) => {
    if (!allowed.has(params.name)) {
      throw new McpError(ErrorCode.InvalidParams, 'Tool unavailable in this RoomStage session');
    }
    return client.callTool(params, undefined, { signal });
  });
  return server;
}
