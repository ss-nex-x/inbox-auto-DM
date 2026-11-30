// ─── SocialPulse MCP — remote endpoint for claude.ai custom connectors ──────
// URL:  https://<your-domain>/api/mcp/<MCP_SECRET>
// Stateless Streamable HTTP: a fresh server + transport per request.
// The long random secret in the path is the only auth — treat the URL like a
// password. If MCP_SECRET is unset (or too short) the endpoint is disabled.
// ─────────────────────────────────────────────────────────────────────────────
import { timingSafeEqual } from "node:crypto";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createSocialPulseServer } from "@/mcp/tools.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(given) {
  const expected = process.env.MCP_SECRET;
  if (!expected || expected.length < 32 || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(req, ctx) {
  const { secret } = await ctx.params;
  if (!authorized(secret)) return new Response("Not found", { status: 404 });

  const server = createSocialPulseServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // Response body is fully built (JSON mode), so closing is safe.
    server.close().catch(() => {});
  }
}

export { handle as GET, handle as POST, handle as DELETE };
