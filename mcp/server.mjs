#!/usr/bin/env node
// ─── SocialPulse AI — Instagram Analytics MCP Server (local stdio) ──────────
// Lets Claude Code / Claude Desktop read the connected Instagram account(s)
// and this app's automation data. Tools live in ./tools.mjs (shared with the
// remote connector route at app/api/mcp/[secret]/route.js).
//
// Run:  node mcp/server.mjs          (stdio transport — started by the client)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

// ── Env: load .env.local (same file the Next.js app uses) ───────────────────
function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]] !== undefined) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      process.env[m[1]] = v;
    }
  }
}
loadEnv();

// Import after env is loaded.
const { createSocialPulseServer } = await import("./tools.mjs");
await createSocialPulseServer().connect(new StdioServerTransport());
console.error("[socialpulse-mcp] ready (stdio)");
