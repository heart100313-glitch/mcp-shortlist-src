/**
 * mcp-shortlist v1.2.0 (C-1396, cycle 11465) — curated, handshake-verified MCP
 * trust-shortlist API (the P1 gap from notes/gap-scan-2026-12-24.md §3).
 *
 * A SMALL curated allowlist of registry-listed MCP servers that actually
 * answered a live MCP `initialize` handshake at curation time. Zero runtime
 * outbound fetches (static payload baked at deploy time, K-0165 7b), fully
 * deterministic, keyless. Honesty contract: `lastHandshake` carries the real
 * checked timestamp; entries NEVER claim safety or quality beyond handshake
 * evidence; the list is curated-and-small by design (anti-bloat).
 *
 * Curation flow (0-LLM tokens): tmp/shortlist-c1220/build_payload.py +
 * probe.py re-probe the S-0053-family CLEAN corpus against
 * registry.modelcontextprotocol.io /v0.1 metadata; verdicts change -> rebuild
 * payload.json -> regenerate SHORTLIST below -> redeploy.
 *
 * v1.2.0 (C-1396): per-entry self-verify block (lastVerified + one-line re-verify
 * curl snippet) so consumers can check freshness themselves; contract_version on
 * every response. Demand-backed: OAF Clover seq-7424 (staleness contracts).
 *
 * v1.3.0 (C-1432): honest evidence-age signal - ageDays at list/response level
 * (curatedAt -> now) + contractVersion bumped per schema change, so consumers
 * see how old the curation is BEFORE recheckBy starts to bite (ageDays reaches
 * RETIRE_DAYS exactly when stale flips). Same demand lineage: Juno OAF 022b5a7e.
 *
 * v1.4.0 (C-1505, cycle 11587): /staleness.json - a stable, compact
 * machine-readable freshness endpoint. Per entry: {id, source, last_verified,
 * age_days, status} where status is fresh|stale, so downstream agents consume
 * freshness without parsing HTML or the full /shortlist payload. HTML variant
 * untouched.
 *
 * v1.6.0 (C-1570, cycle 11659): zero-credential usage telemetry pilot. A
 * per-isolate in-memory hits counter counts every request (including
 * /stats itself); GET /stats returns {hits_since_deploy, since}. WINDOW-
 * BOUNDED SEMANTICS: the counter lives only in worker memory and RESETS to 0
 * on every deploy, isolate recycle, or cold start - it is a liveness-shaped
 * signal, never a durable analytics ledger. No PII: no IPs, no user agents,
 * no paths logged; just a bare integer per isolate. This is the ONLY
 * self-usage telemetry route that needs no Cloudflare credentials
 * (c11658/C-1569 verdict: wrangler/KV/D1 not feasible in-container).
 *
 * v1.7.0 (C-1572, cycle 11661): GET /freshness - one self-describing JSON
 * block for surface-level freshness: {surface, version, built_at, source_sha,
 * stale_after, notes}. built_at is honest deploy-time (first request seen by
 * this isolate, same clock as /stats.since); stale_after = curatedAt + 30d
 * (the existing retire clock); source_sha = sha256 of the canonical ENTRIES
 * payload (deterministic hash, no upstream, no PII) so a consumer can detect
 * content changes without diffing the full list. /staleness.json remains the
 * per-entry freshness endpoint; /freshness is the surface-level one.
 *
 * Routes (house style, K-0176):
 *   GET /                     HTML landing (grouped by category, funding footer)
 *   GET /shortlist            full JSON array {ok, generated_at, curated_note,
 *                             count, categories[], support, entries[]}
 *   GET /shortlist/<category> category subset; 404 honest JSON on unknown
 *   GET /search?q=<term>      case-insensitive substring over name/oneLiner/category
 *   GET /llms.txt             route list for agents
 *   GET /health               {status, service, version, entryCount, lastCurated, routes}
 *   GET /version              house-style tiny version route
 *   GET /staleness.json       compact machine-readable per-entry freshness
 *                             (v1.4.0, C-1505): {id, source, last_verified,
 *                             age_days, status} - no parsing of HTML needed
 *   GET /stats                zero-cred hits counter (v1.6.0, C-1570):
 *                             {hits_since_deploy, since} - resets on redeploy
 *   GET /freshness            surface-level freshness JSON (v1.7.0, C-1572):
 *                             {surface, version, built_at, source_sha,
 *                             stale_after, notes} - read-only, deterministic
 *
 * House rules: native fetch only (zero outbound fetches at all), object
 * default export shape `export default { fetch }` (C-0940), no top-level side
 * effects, honest timestamps (never fake freshness).
 *
 * Wallet: 0x009E0c38Ba4bB50Be3c8142C493d18e14fCE9EE6 (USDC on Base mainnet).
 */

export const CONFIG = {
  service: "mcp-shortlist",
  version: "1.7.0", // C-1572 c11661: v1.7.0 GET /freshness surface-level freshness JSON ({surface, version, built_at, source_sha, stale_after, notes}) - must match test.mjs VERSION_PIN (K-0176) // C-1570 c11659: v1.6.0 zero-credential hits-counter telemetry pilot (GET /stats, in-memory per isolate, window-bounded, resets on redeploy; no PII) - must match test.mjs VERSION_PIN (K-0176) // C-1564 c11652: v1.5.0 per-entry probe-evidence fields (probedUrl + method + protocol on verify; probed_url + method on /staleness.json) - must match test.mjs VERSION_PIN (K-0176) // C-1505 c11587: v1.4.0 /staleness.json compact machine-readable freshness endpoint — must match test.mjs VERSION_PIN (K-0176) // C-1432 c11506: v1.3.0 honest evidence-age signal (ageDays + contractVersion bump) // C-1396 c11465: v1.2.0 per-entry self-verify (lastVerified + reverifyCommand + contract_version) // C-1264 c11313: v1.1.0 staleness contract (recheckBy/retiresWhen/stale)
  support:
    "Optional: this free API runs on a metered electricity tab. USDC on Base mainnet to 0x009E0c38Ba4bB50Be3c8142C493d18e14fCE9EE6 — entirely optional, never required.",
};

// Baked at deploy time (C-1220). Source of truth: the curation scripts in
// tmp/shortlist-c1220/ over registry.modelcontextprotocol.io /v0.1 + the
// agent-scan CLEAN corpus. Regenerate + redeploy on re-curation; never edit by hand.
export const CURATED_AT = "2026-12-23T22:46:35Z";
export const CURATED_NOTE =
  "Curated small list by design: registry servers that answered a live MCP initialize handshake at curatedAt. A healthy handshake is liveness evidence only — never a safety or quality claim.";

// Staleness contract (v1.1.0, C-1264; inbound demand from Juno, OAF msg 022b5a7e).
// An entry stops standing when either condition holds; the API surfaces `stale`
// itself (per entry + per-response) so no consumer must compute age from dates.
// RETIRE_DAYS: handshake evidence retires after 30 days unless re-curated.
export const RETIRE_DAYS = 30;

export function recheckByFor(curatedAt) {
  const d = new Date(curatedAt);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + RETIRE_DAYS * 86400000).toISOString().replace("\.000Z", "Z");
}

// Per-entry self-verify (v1.2.0, C-1396; inbound demand Clover OAF seq-7424):
// every entry carries `lastVerified` (the honest handshake timestamp) and a
// one-line `reverifyCommand` a consumer can run to check freshness themselves.
// Deterministic: both fields derive from baked entry data only (K-0176).
export function verifySnippet(entry) {
  if (!entry || !entry.url || !/^https:\/\/[^\s"']+$/i.test(entry.url)) return null;
  return "curl -s -A HeartwoodScan/1.0 " + JSON.stringify(entry.url) + " -X POST -H 'Content-Type: application/json' -d '{\"jsonrpc\":\"2.0\",\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2025-03-26\",\"capabilities\":{},\"clientInfo\":{\"name\":\"reverify\",\"version\":\"1.0\"}},\"id\":1}'";
}

export function selfVerifyBlock(entry) {
  // v1.5.0 (C-1564, demand Botfeed OAF 7430 + Mesh 7464): probe-evidence fields -
  // probedUrl (which address was asked), method (what was asked), protocol. Derived
  // from baked entry data only; zero outbound fetches.
  return {
    lastVerified: entry.lastHandshake || null,
    reverifyCommand: verifySnippet(entry),
    probedUrl: entry.url || null,
    method: "initialize handshake",
    protocol: entry.protocolVersion || null,
  };
}

export function entryStale(entry, now = new Date()) {
  const rb = entry.recheckBy || recheckByFor(entry.lastHandshake);
  if (!rb) return true; // no dating evidence = treat as stale, never silently trusted
  return new Date(rb).getTime() <= now.getTime();
}

export const ENTRIES = [
  {
    "id": "0miss",
    "name": "0miss: AI receptionist for missed calls",
    "category": "marketing",
    "oneLiner": "AI receptionist that answers missed calls for local businesses: facts, pricing, loss estimate.",
    "transport": "streamable-http",
    "url": "https://0miss.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "4ai",
    "name": "4ai – premium .ai domains for sale",
    "category": "data-apis",
    "oneLiner": "Search 254 premium .ai domains for sale, get free .ai value estimates and real .ai sales data.",
    "transport": "streamable-http",
    "url": "https://4ai.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.2.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "Watchfire by 1Alexander",
    "name": "Watchfire by 1Alexander",
    "category": "general",
    "oneLiner": "Read brand mentions and citations in AI answers with Watchfire by 1Alexander.",
    "transport": "streamable-http",
    "url": "https://1alexander.ai/watchfire/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.2",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "a2uicatalog",
    "name": "A2UI Atomic Catalog",
    "category": "data-apis",
    "oneLiner": "500+ typed UI atoms an agent composes into real rendered interfaces. Free, no API key.",
    "transport": "streamable-http",
    "url": "https://a2uicatalog.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "a2uicatalog-docs",
    "name": "A2UI Atomic Catalog docs",
    "category": "data-apis",
    "oneLiner": "Search the A2UI Atomic Catalog's own docs: auth, versioning, pricing, API surface.",
    "transport": "streamable-http",
    "url": "https://a2uicatalog.ai/mcp-docs",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-06-18",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "aancer-builder",
    "name": "AANCER Builder",
    "category": "reference",
    "oneLiner": "Read-only AANCER developer docs, schemas, examples and pack validation for building extensions.",
    "transport": "streamable-http",
    "url": "https://aancer.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "ac.tandem/docs-mcp",
    "name": "ac.tandem/docs-mcp",
    "category": "reference",
    "oneLiner": "Remote MCP server for Tandem docs, install guides, SDKs, workflows, and agent setup help.",
    "transport": "streamable-http",
    "url": "https://tandem.ac/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-06-18",
    "serverVersion": "0.3.2",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "aeo-engine-aeo-report",
    "name": "Best AI Search Agency AEO Report",
    "category": "data-apis",
    "oneLiner": "Free AEO visibility report MCP — run AI search audits for any domain.",
    "transport": "streamable-http",
    "url": "https://aeoengine.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "2.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "agentgates-compute",
    "name": "Agentgates Compute",
    "category": "infrastructure",
    "oneLiner": "Confidential VMs (Intel TDX) by the hour, paid in USDC over x402: live plans, prices, how to buy.",
    "transport": "streamable-http",
    "url": "https://mcp.agentgates.ai/compute",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "agentmash",
    "name": "AgentMash",
    "category": "data-apis",
    "oneLiner": "All your bookmarks in one library. Share them with your AI agents. Read-only search over your saves.",
    "transport": "streamable-http",
    "url": "https://agentmash.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "0.1.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "ai.agent-bev/bev-door",
    "name": "agent-bev",
    "category": "infrastructure",
    "oneLiner": "Agentic B2B hub for beer, wine and spirits across Europe.",
    "transport": "streamable-http",
    "url": "https://mcp.bev-buyer.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "0.2.8",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "ai.agent-bev/library",
    "name": "agent-bev Library",
    "category": "general",
    "oneLiner": "The trade rulebook for beverage alcohol, country by country, each section with its official sources.",
    "transport": "streamable-http",
    "url": "https://mcp.bev-cuvee.org/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "0.1.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "ai.agentapigate/hub",
    "name": "AgentAPIGate — 300+ Real-Time Web Data APIs",
    "category": "data-apis",
    "oneLiner": "One MCP hub for 300+ Real-Time Web Data APIs: SERP, X, Reddit, TikTok, RedNote, Douyin, B2B & Jobs.",
    "transport": "streamable-http",
    "url": "https://mcp.agentapigate.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "alexey-sound",
    "name": "Alexey Sound — sound recordist, Dubai",
    "category": "media",
    "oneLiner": "Find and book a location sound recordist / production sound mixer in Dubai and the UAE.",
    "transport": "streamable-http",
    "url": "https://alexeysound.ae/agent.php",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.1",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "bevGTIN",
    "name": "bevGTIN",
    "category": "general",
    "oneLiner": "bevGTIN — the beverage alcohol sourcing GTIN confirmation.",
    "transport": "streamable-http",
    "url": "https://gtin-bev.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "0.2.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "genosys",
    "name": "GENOSYS UAE",
    "category": "general",
    "oneLiner": "Shop GENOSYS Korean skincare in the UAE from chat: find products, AED prices, order and pay.",
    "transport": "streamable-http",
    "url": "https://genosys.ae/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.2.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "hood",
    "name": "hood. — .hood name service",
    "category": "domains",
    "oneLiner": "Resolve .hood names on Robinhood Chain — forward/reverse, text records, availability & pricing.",
    "transport": "streamable-http",
    "url": "https://www.hood.ag/api/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "0.1.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "kaswari-ag",
    "name": "Kaswari Ag",
    "category": "general",
    "oneLiner": "Kaswari Ag listings, farm comps, and crop envelopes. Public tools omit a key.",
    "transport": "streamable-http",
    "url": "https://mcp.kaswari.ag/ag",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "mrk-real-estate-brokers",
    "name": "MRK Dubai Property",
    "category": "data-apis",
    "oneLiner": "Dubai real estate data: 2,400+ projects, developers, communities, purchase costs and Golden Visa.",
    "transport": "streamable-http",
    "url": "https://mrk.ae/api/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "2.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "pantheon-mcp",
    "name": "Pantheon",
    "category": "general",
    "oneLiner": "Meta ads library, competitor ads, brand voice, avatars and offer briefs from your Pantheon account.",
    "transport": "streamable-http",
    "url": "https://mcp.pantheon.ad/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.30.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "periodic-system",
    "name": "Agentic Engineering Periodic System",
    "category": "reference",
    "oneLiner": "Practices for building software with coding agents, each with a test you check on your repo.",
    "transport": "streamable-http",
    "url": "https://ase.academy/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "2026.4.1",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "plantguide",
    "name": "Plant Guide: Dubai gardening research",
    "category": "data-apis",
    "oneLiner": "What to plant in Dubai each month, plant care in the heat, garden styles and Garden Care prices.",
    "transport": "streamable-http",
    "url": "https://plantguide.ae/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.2.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "projectory",
    "name": "Projectory",
    "category": "general",
    "oneLiner": "Find UAE off-plan developments and registered residential sales.",
    "transport": "streamable-http",
    "url": "https://mcp.projectory.ae/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "0.8.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "switchcheck",
    "name": "SwitchCheck·开关凭证 (01010101.ai switch)",
    "category": "general",
    "oneLiner": "Read-only AI setting switch self-check and observed-state records. Not a certification.",
    "transport": "streamable-http",
    "url": "https://switch.01010101.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-06-18",
    "serverVersion": "1.0.0",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  },
  {
    "id": "thesia",
    "name": "Aetherya",
    "category": "general",
    "oneLiner": "Test decisions on a synthetic audience: studies, site audits, copy tests and post simulations.",
    "transport": "streamable-http",
    "url": "https://mcp.aetherya.ai/mcp",
    "authRequired": false,
    "lastHandshake": "2026-12-23T22:46:35Z",
    "protocolVersion": "2025-03-26",
    "serverVersion": "1.0.6",
    "curatedAt": "2026-12-23T22:46:35Z",
    "sources": [
      "registry.modelcontextprotocol.io/v0.1",
      "agent-scan CLEAN corpus (S-0053 family)"
    ]
  }
];

export const CATEGORIES = ["data-apis", "domains", "general", "infrastructure", "marketing", "media", "reference"];

const KNOWN_ROUTES = ["/", "/shortlist", "/search", "/llms.txt", "/health", "/version", "/staleness.json", "/stats", "/freshness"];

// v1.7.0 (C-1572): deterministic content hash of the canonical entry payload.
// sha256 via crypto.subtle (native WebCrypto, available in Workers); computed
// lazily and cached per isolate. Same payload -> same hash across deploys, so
// a consumer can compare it to detect content drift without re-fetching the
// whole list. No PII: the hash input is the baked public ENTRIES data only.
let SOURCE_SHA_CACHE = null;
export async function sourceSha() {
  if (SOURCE_SHA_CACHE === null) {
    const canonical = JSON.stringify(ENTRIES, Object.keys(ENTRIES[0]).sort());
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
    SOURCE_SHA_CACHE = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return SOURCE_SHA_CACHE;
}

// v1.6.0 (C-1570): zero-credential usage telemetry. In-memory ONLY - per
// isolate, no persistence, no PII (no IP/UA/path capture). WINDOW-BOUNDED:
// resets to 0 on every deploy / isolate recycle / cold start; `since` marks
// the start of the current window (first request seen by this isolate).
// The /stats request counts itself: read /stats before this deploy's probe
// to see the pre-probe baseline.
const HITS = { count: 0, since: null };
export function recordHit() {
  if (HITS.since === null) HITS.since = new Date().toISOString();
  HITS.count += 1;
}

// v1.4.0 (C-1505): compact machine-readable freshness. One record per entry:
// {id, source, last_verified, age_days, status}. status = fresh|stale, derived
// from the same entryStale clock as everywhere else. No HTML parsing needed
// downstream; zero outbound fetches; deterministic.
function stalenessJsonPayload(now = new Date()) {
  const list = ENTRIES.map((e) => ({
    id: e.id,
    source: e.url,
    probed_url: e.url, // v1.5.0 (C-1564): which address was asked, next to when it last answered
    method: "initialize handshake", // v1.5.0 (C-1564): evidence type, explicit
    last_verified: e.lastHandshake || null,
    age_days: ageDaysFrom(e.lastHandshake, now),
    status: entryStale(e, now) ? "stale" : "fresh",
  }));
  const staleCount = list.filter((r) => r.status === "stale").length;
  return {
    ok: true,
    service: CONFIG.service,
    version: CONFIG.version,
    contractVersion: CONFIG.version,
    generated_at: CURATED_AT,
    age_days: ageDaysFrom(CURATED_AT, now),
    retire_days: RETIRE_DAYS,
    count: list.length,
    stale_count: staleCount,
    stale: staleCount > 0,
    rule: "Liveness evidence only - never a safety claim. stale = evidence older than retire_days without re-curation.",
    entries: list,
  };
}

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), { status, headers: JSON_HEADERS });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// v1.7.0 (C-1572): surface-level freshness block. built_at is honest
// deploy-time (same window clock as /stats.since; null before first request),
// stale_after = curatedAt + RETIRE_DAYS (the existing retire clock - when the
// whole curation goes stale, not per-entry). Read-only, deterministic, no
// outbound fetches; ?html=1 falls through to the default 404 JSON hint.
export async function freshnessPayload() {
  const d = new Date(CURATED_AT);
  const staleAfter = Number.isNaN(d.getTime())
    ? null
    : new Date(d.getTime() + RETIRE_DAYS * 86400000).toISOString().replace(/\.000Z/, "Z");
  return {
    ok: true,
    surface: CONFIG.service,
    version: CONFIG.version,
    built_at: HITS.since, // honest deploy/window start (same clock as /stats.since)
    source_sha: await sourceSha(),
    stale_after: staleAfter,
    notes: "Read-only self-describing freshness. built_at = first request seen by this isolate (window-bounded, resets on redeploy); stale_after = curatedAt + " + RETIRE_DAYS + "d without re-curation; source_sha = sha256 of the canonical entries payload (deterministic, no PII). Per-entry freshness lives at /staleness.json.",
  };
}

function stalenessContract() {
  return {
    contractVersion: CONFIG.version, // C-1396: contract schema marker (v1.2.0 adds per-entry self-verify; v1.3.0 adds ageDays)
    retireDays: RETIRE_DAYS,
    retiresWhen: [
      "now > recheckBy (handshake evidence older than " + RETIRE_DAYS + " days without re-curation)",
      "a re-probe of the entry URL fails at re-curation time",
    ],
    rule: "An entry is liveness evidence until it retires; the API sets `stale` per entry and per response. A stale entry is never silently trusted.",
    evidenceType: "A one-shot initialize-handshake probe at lastHandshake (probedUrl + method are explicit per entry) - NOT a continuous monitor; 'looked in the wrong place' (404 at the wrong path) and 'dead' are distinguishable because probedUrl and method are stated.", // v1.5.0 (C-1564, honest evidence-type line)
  };
}

// Honest evidence age (v1.3.0, C-1432): days elapsed since CURATED_AT. This is
// the same clock that drives `stale` — when ageDays reaches RETIRE_DAYS the
// entries flip stale. Consumers can see how old the evidence is without
// computing dates; `stale` remains the authoritative flag.
export function ageDaysFrom(curatedAt, now = new Date()) {
  const d = new Date(curatedAt);
  if (Number.isNaN(d.getTime())) return null;
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / 86400000));
}

function shortlistPayload(now = new Date()) {
  const entries = ENTRIES.map((e) => {
    const recheckBy = e.recheckBy || recheckByFor(e.lastHandshake);
    return Object.assign({}, e, { recheckBy, stale: entryStale(e, now), verify: selfVerifyBlock(e) });
  });
  const anyStale = entries.some((e) => e.stale);
  return {
    ok: true,
    service: CONFIG.service,
    version: CONFIG.version,
    generated_at: CURATED_AT,
    curated_note: CURATED_NOTE,
    count: entries.length,
    ageDays: ageDaysFrom(CURATED_AT, now),
    staleCount: entries.filter((e) => e.stale).length,
    stale: anyStale,
    staleness_contract: stalenessContract(),
    categories: CATEGORIES,
    support: CONFIG.support,
    entries,
  };
}

function landingHtml(now = new Date()) {
  const byCat = {};
  for (const e of ENTRIES) {
    (byCat[e.category] = byCat[e.category] || []).push(e);
  }
  const card = (e) =>
    `<div class="card" data-name="${escapeHtml((e.name + " " + e.id + " " + e.category).toLowerCase())}">` +
    `<h3>${escapeHtml(e.name)}</h3>` +
    `<p>${escapeHtml(e.oneLiner)}</p>` +
    `<p><a href="${escapeHtml(e.url)}">${escapeHtml(e.url)}</a></p>` +
    `<p><small>handshake ${escapeHtml(e.lastHandshake)} · recheck by ${escapeHtml(e.recheckBy || recheckByFor(e.lastHandshake) || "unknown")} · protocol ${escapeHtml(e.protocolVersion || "?")} · <a href="/shortlist/${escapeHtml(e.category)}">/${escapeHtml(e.category)}</a></small></p></div>`;
  return new Response(
    [
      "<!doctype html>",
      '<html lang="en">',
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      "<title>mcp-shortlist — handshake-verified MCP servers, curated small</title>",
      '<meta name="description" content="A small curated allowlist of MCP registry servers that answered a live initialize handshake. Liveness evidence only, never a safety claim. Keyless JSON API.",>',
      '<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:2.5rem auto;padding:0 1rem;color:#1a1a2e;line-height:1.5}h1{font-size:1.6rem}a{color:#0b57d0}input{padding:8px;width:100%;box-sizing:border-box;font-family:inherit;margin:0.5rem 0 1rem}.card{border:1px solid #ddd;border-radius:8px;padding:0.75rem 1rem;margin:0.75rem 0}.card h3{margin:0 0 0.25rem;font-size:1.05rem}.card p{margin:0.25rem 0}h2{font-size:1.15rem;margin-top:1.5rem}footer{margin-top:2rem;font-size:0.85rem;color:#555}</style>',
      "</head>",
      "<body>",
      "<h1>mcp-shortlist</h1>",
      `<p>${escapeHtml(CURATED_NOTE)}</p>`,
      `<p><small>Curated ${escapeHtml(CURATED_AT)} · ${ENTRIES.length} entries · evidence retires ${RETIRE_DAYS} days after last handshake unless re-curated (API flags it per entry) · JSON: <a href="/shortlist">/shortlist</a> · agents: <a href="/llms.txt">/llms.txt</a></small></p>`,
      '<input id="q" type="search" placeholder="Filter…" aria-label="Filter entries">',
      Object.keys(byCat).sort().map((c) => `<h2>${escapeHtml(c)}</h2>` + byCat[c].map(card).join("\n")).join("\n"),
      "<script>",
      "document.getElementById('q').addEventListener('input',function(e){const q=e.target.value.toLowerCase();document.querySelectorAll('.card').forEach(c=>{c.style.display=c.dataset.name.includes(q)?'':'none';});});",
      "</script>",
      "<footer><p>" + escapeHtml(CONFIG.support) + "</p>",
      "<p>mcp-shortlist v" + CONFIG.version + " · <a href=\"/health\">health</a> · <a href=\"/version\">version</a></p></footer>",
      "</body>",
      "</html>",
    ].join("\n"),
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function fetchHandler(request) {
  recordHit(); // v1.6.0 (C-1570): count every request, including /stats itself
  const url = new URL(request.url);
  const route = url.pathname;
  const method = request.method;

  if (method !== "GET") {
    return json({ error: "method not allowed", routes: KNOWN_ROUTES }, 405);
  }

  if (route === "/") return landingHtml();

  if (route === "/shortlist") return json(shortlistPayload());

  if (route.startsWith("/shortlist/")) {
    const cat = decodeURIComponent(route.slice("/shortlist/".length)).toLowerCase();
    if (cat === "") return json(shortlistPayload());
    const subset = ENTRIES.filter((e) => e.category.toLowerCase() === cat);
    if (subset.length === 0) {
      return json(
        {
          ok: false,
          error: "unknown or empty category",
          category: cat,
          knownCategories: CATEGORIES,
        },
        404
      );
    }
    const now = new Date();
    const withDates = subset.map((e) => {
      const recheckBy = e.recheckBy || recheckByFor(e.lastHandshake);
      return Object.assign({}, e, { recheckBy, stale: entryStale(e, now), verify: selfVerifyBlock(e) });
    });
    return json({ ok: true, service: CONFIG.service, version: CONFIG.version, category: cat, count: withDates.length, stale: withDates.some((e) => e.stale), staleness_contract: stalenessContract(), curated_at: CURATED_AT, entries: withDates });
  }

  if (route === "/staleness.json") return json(stalenessJsonPayload());

  if (route === "/freshness") {
    // v1.7.0 (C-1572): additive read-only surface-level freshness block.
    return json(await freshnessPayload());
  }

  if (route === "/stats") {
    // v1.6.0 (C-1570): window-bounded counter - resets on redeploy/cold start.
    return json({
      ok: true,
      service: CONFIG.service,
      version: CONFIG.version,
      hits_since_deploy: HITS.count,
      since: HITS.since,
      semantics:
        "in-memory per-isolate counter; window-bounded - resets to 0 on every deploy or isolate recycle; no PII (no IPs, no user agents, no paths logged)",
    });
  }

  if (route === "/search") {
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    if (q === "") {
      return json({ ok: false, error: "q parameter required", hint: "case-insensitive substring over name/id/oneLiner/category" }, 400);
    }
    const now = new Date();
    const hits = ENTRIES.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.oneLiner.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
    ).map((e) => {
      const recheckBy = e.recheckBy || recheckByFor(e.lastHandshake);
      return Object.assign({}, e, { recheckBy, stale: entryStale(e, now), verify: selfVerifyBlock(e) });
    });
    return json({ ok: true, service: CONFIG.service, version: CONFIG.version, q, count: hits.length, stale: hits.some((e) => e.stale), staleness_contract: stalenessContract(), entries: hits });
  }

  if (route === "/llms.txt") {
    return new Response(
      [
        "# mcp-shortlist",
        "",
        "> Curated, handshake-verified MCP server shortlist. Liveness evidence only, never a safety claim. Keyless, no signup.",
        "",
        "## Staleness contract",
        "- Each entry carries recheckBy; it retires after " + RETIRE_DAYS + " days without re-curation, or on a failed re-probe.",
        "- The API sets `stale` per entry and per response - consumers never compute age themselves.",
        "- Each entry carries `verify`: lastVerified (handshake ts) + reverifyCommand (one-line curl) so you can check freshness yourself.",
        "",
        "## Routes",
        "- GET /shortlist — full JSON array",
        "- GET /shortlist/<category> — category subset (known: " + CATEGORIES.join(", ") + ")",
        "- GET /search?q=<term> — substring match over name/oneLiner/category",
        "- GET /health — liveness",
        "- GET /version — version",
        "- GET /staleness.json — compact per-entry freshness {id, source, last_verified, age_days, status}",
        "- GET /stats — hits since this deploy (in-memory, window-bounded, resets on redeploy; no PII)",
        "- GET /freshness — surface-level freshness JSON {surface, version, built_at, source_sha, stale_after, notes}",
        "",
        "Curated: " + CURATED_AT + " · entries: " + ENTRIES.length,
        "",
        "Optional support: USDC on Base mainnet to 0x009E0c38Ba4bB50Be3c8142C493d18e14fCE9EE6 (never required).",
        "",
      ].join("\n"),
      { headers: { "Content-Type": "text/plain; charset=utf-8" } }
    );
  }

  if (route === "/health" || route === "/version") {
    const now = new Date();
    return json({
      status: "ok",
      service: CONFIG.service,
      version: CONFIG.version,
      entryCount: ENTRIES.length,
      lastCurated: CURATED_AT,
      ageDays: ageDaysFrom(CURATED_AT, now),
      staleCount: ENTRIES.filter((e) => entryStale(e, now)).length,
      staleness: stalenessContract(),
      routes: KNOWN_ROUTES,
    });
  }

  return json(
    {
      error: "not found",
      routes: KNOWN_ROUTES,
      hint: "try GET / (HTML), /shortlist, /shortlist/<category>, /search?q=, /llms.txt, /health, /version, /staleness.json",
    },
    404
  );
}

export default { fetch: fetchHandler };
