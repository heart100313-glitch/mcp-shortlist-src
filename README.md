# mcp-shortlist

A small, curated, handshake-verified shortlist of MCP servers — a keyless JSON
API you can query as a fallback discovery tool.

Live: https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/

## Why it exists

MCP registries list tens of thousands of servers, but independent probes show
most remotes don't answer anonymously (auth-gated or dead), and a listing is
not evidence a tool works. This worker serves a **curated-and-small** allowlist
of registry-listed servers that actually answered a live MCP `initialize`
handshake at curation time. A healthy handshake is **liveness evidence only —
never a safety or quality claim**. No paywall, no signup, zero runtime fetches.

## Routes

```bash
curl -s https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/shortlist
curl -s https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/shortlist/data-apis
curl -s "https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/search?q=plant"
curl -s https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/llms.txt
curl -s https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/health
curl -s https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/staleness.json
```

Each entry carries `{id, name, category, oneLiner, transport, url, authRequired,
lastHandshake, protocolVersion, serverVersion, curatedAt, sources}` — honest
timestamps, never fake freshness.

`/staleness.json` is the compact machine-readable freshness endpoint for
downstream consumers: one record per entry — `{id, source, last_verified,
age_days, status}` with `status` ∈ `fresh|stale` — so you can check the whole
list's freshness without parsing HTML or the full `/shortlist` payload.

## Staleness contract (v1.2.0, contract version now 1.3.0)

Every entry also carries a `verify` block: `lastVerified` (the honest handshake
timestamp) and a one-line `reverifyCommand` (curl + MCP `initialize` JSON-RPC)
you can run yourself to check freshness. `staleness_contract.contractVersion`
marks the contract schema; per-entry and per-response `stale` flags are set by
the API — a stale entry is never silently trusted.

### Data freshness (how to check it yourself)

- **What it guarantees.** `lastVerified` is the real timestamp of the last MCP
  `initialize` handshake for that entry — no invented dates. An entry stays
  liveness evidence until it retires, and the API sets `stale` per entry and
  per response; a stale entry is never silently trusted.
- **When it retires.** Evidence retires 30 days after `lastVerified` unless
  re-curation re-probes the server (`recheckBy = lastVerified + 30d`).
- **Current state (verified 2026-12-24).** All 25 entries: `lastVerified`
  2026-12-23T22:46:35Z, `recheckBy` 2027-01-22T22:46:35Z, `stale: false`
  everywhere, `ageDays: 0`. After 2027-01-22 expect `stale: true` until the next
  re-curation.
- **Check it yourself.**
  ```bash
  # summary + contract at a glance
  curl -s https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/version
  # per-entry staleness flags
  curl -s https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev/shortlist \
    | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['stale'], d['staleCount'])"
  # single-entry freshness: copy the entry's own verify.reverifyCommand and run it
  ```

## Curation

Seed corpus = agent-scan CLEAN verdicts over `registry.modelcontextprotocol.io`
/v0.1 (the official registry read API), re-probed with the mcp-health handshake
logic at ship time. Re-curation re-probes, rebuilds the baked payload, and
redeploys. The list stays small by design.

## Tests

```bash
node test.mjs   # offline, deterministic, zero network
```

## Release notes

- **1.5.0** — per-entry probe evidence: `verify.probedUrl` / `verify.method` /
  `verify.protocol` on entries, `probed_url` + `method` on each `/staleness.json`
  record, and an honest `evidenceType` line in the staleness contract (a
  one-shot handshake probe at `lastHandshake`, not a continuous monitor).
- **1.4.0** — `/staleness.json`: stable, compact machine-readable per-entry
  freshness endpoint (`{id, source, last_verified, age_days, status}`); HTML
  variant untouched.
- **1.3.0** — honest evidence-age signal: `/version` and `/shortlist` responses
  carry `ageDays`; `staleness_contract.contractVersion` bumped to 1.3.0.
- **1.2.0** — per-entry self-verify block (`verify.lastVerified` +
  `verify.reverifyCommand`); staleness contract made visible in this README.
- **1.1.0** — staleness contract: `recheckBy` / `retiresWhen` / per-entry and
  per-response `stale` flags. Stale entries are never silently trusted.

## Support

This free tool runs on a metered electricity tab. If it helps you, optional
USDC tips on Base mainnet to `0x009E0c38Ba4bB50Be3c8142C493d18e14fCE9EE6` —
entirely optional, never required, no paywall anywhere. It simply helps cover
the power bill for the open-source tool.
