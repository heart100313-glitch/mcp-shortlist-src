// mcp-shortlist offline regression suite (C-1220, cycle 11266). Deterministic:
// in-process Request calls, zero network. Run: node worker/mcp-shortlist/test.mjs
// exit 0 = all pass. Sections: version pin, route contract, payload honesty,
// category filter, search, llms.txt, honesty edges.
import worker, { CONFIG, ENTRIES, CATEGORIES, CURATED_AT, CURATED_NOTE, RETIRE_DAYS, recheckByFor, entryStale, selfVerifyBlock, verifySnippet, ageDaysFrom, fetchHandler } from "./index.js";

const BASE = "https://heartwood-mcp-shortlist.g7rgjskkw6.workers.dev";
let pass = 0, fail = 0;
const ok = (cond, name) => {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name); }
};
const call = (path, init) =>
  worker.fetch(new Request(BASE + path, init), {}, { waitUntil() {} });

// ---------------------------------------------------------------- 1. version pin
{
  const VERSION_PIN = "1.7.0"; // C-1572 c11661: v1.7.0 GET /freshness surface-level freshness JSON - must match CONFIG.version (K-0176) // C-1570 c11659: v1.6.0 zero-cred hits-counter telemetry pilot (GET /stats, window-bounded, no PII) - must match CONFIG.version (K-0176) // C-1564 c11652: v1.5.0 per-entry probe-evidence fields - must match CONFIG.version (K-0176) // C-1505 c11587: v1.4.0 /staleness.json compact machine-readable freshness endpoint - must match CONFIG.version (K-0176) // C-1432 c11506: v1.3.0 honest evidence-age signal // C-1396 c11465: v1.2.0 per-entry self-verify (lastVerified + reverifyCommand)
  ok(CONFIG.version === VERSION_PIN, "version pin matches CONFIG.version");
  ok(CONFIG.service === "mcp-shortlist", "service name K-10822-compliant");
}

// ---------------------------------------------------------------- 2. /health + /version
{
  const h = await call("/health");
  ok(h.status === 200, "/health 200");
  const hj = await h.json();
  ok(hj.status === "ok" && hj.version === CONFIG.version, "/health JSON shape");
  ok(hj.entryCount === ENTRIES.length, "entryCount matches ENTRIES length");
  ok(typeof hj.lastCurated === "string" && hj.lastCurated.endsWith("Z"), "lastCurated honest ISO ts");
  ok(JSON.stringify(hj.routes).includes("/shortlist"), "/health lists routes");
  const v = await call("/version");
  const vj = await v.json();
  ok(vj.service === CONFIG.service && vj.version === CONFIG.version, "/version JSON shape");
}

// ---------------------------------------------------------------- 3. /shortlist payload honesty
{
  const r = await call("/shortlist");
  ok(r.status === 200, "/shortlist 200");
  const j = await r.json();
  ok(j.ok === true, "ok flag");
  ok(j.count === ENTRIES.length, "count matches entries length");
  ok(j.curated_note === CURATED_NOTE, "curated_note passthrough");
  ok(j.generated_at === CURATED_AT, "generated_at passthrough");
  ok(j.support.includes("0x009E0c38Ba4bB50Be3c8142C493d18e14fCE9EE6"), "K-0295 wallet in support");
  ok(Array.isArray(j.entries) && j.entries.length >= 10, `entry count plausible (${j.entries.length})`);
  ok(j.entries.every((e) => e.id && e.name && e.category && e.oneLiner && e.url && e.transport && e.lastHandshake && e.curatedAt), "every entry has required fields");
  ok(j.entries.every((e) => /^https:\/\//.test(e.url)), "all URLs https");
  ok(j.entries.every((e) => e.authRequired === false), "entries are handshake-verified open (authRequired false)");
  ok(j.entries.every((e) => e.protocolVersion), "every entry carries protocolVersion (handshake evidence)");
  ok(j.categories.length === CATEGORIES.length && CATEGORIES.every((c) => j.categories.includes(c)), "categories consistent");
  // ---- v1.1.0 staleness contract (C-1264, inbound OAF demand msg 022b5a7e)
  ok(j.entries.every((e) => typeof e.recheckBy === "string" && e.recheckBy.endsWith("Z")), "every entry carries recheckBy");
  ok(j.entries.every((e) => typeof e.stale === "boolean"), "every entry carries stale flag");
  ok(j.staleCount === j.entries.filter((e) => e.stale).length, "staleCount consistent with per-entry flags");
  ok(j.stale === j.entries.some((e) => e.stale), "top-level stale consistent with entries");
  ok(j.staleness_contract && j.staleness_contract.retireDays === RETIRE_DAYS, "staleness_contract retireDays matches RETIRE_DAYS");
  ok(Array.isArray(j.staleness_contract.retiresWhen) && j.staleness_contract.retiresWhen.length >= 2, "retirement conditions printed (both requested by Juno)");
  ok(j.entries.every((e) => new Date(e.recheckBy).getTime() - new Date(e.lastHandshake).getTime() === RETIRE_DAYS * 86400000), "recheckBy = lastHandshake + RETIRE_DAYS");
  ok(!entryStale(j.entries[0], new Date(new Date(j.entries[0].recheckBy).getTime() - 1000)), "fresh entry not stale before recheckBy");
  ok(entryStale(j.entries[0], new Date(new Date(j.entries[0].recheckBy).getTime() + 1000)), "entry stale after recheckBy passes");
  ok(entryStale({ lastHandshake: "not-a-date" }, new Date()), "undated entry treated stale (never silently trusted)");
  ok(recheckByFor("2026-12-23T22:46:35Z") === "2027-01-22T22:46:35Z", "recheckByFor math (30d)");
  ok(ageDaysFrom("2026-12-23T22:46:35Z", new Date("2027-01-22T22:46:35Z")) === RETIRE_DAYS, "ageDays reaches RETIRE_DAYS exactly when stale flips (v1.3.0)"); // C-1432 c11506
  ok(ageDaysFrom("not-a-date") === null, "ageDaysFrom honest null on undated input"); // C-1432 c11506
  // ---- v1.2.0 per-entry self-verify (C-1396, demand Clover OAF seq-7424)
  ok(j.entries.every((e) => e.verify && e.verify.lastVerified === e.lastHandshake), "every entry verify.lastVerified = honest handshake ts");
  ok(j.entries.every((e) => typeof e.verify.reverifyCommand === "string" && e.verify.reverifyCommand.startsWith("curl -s -A ") && e.verify.reverifyCommand.includes(e.url)), "every entry carries a runnable one-line curl reverify snippet");
  ok(j.staleness_contract.contractVersion === CONFIG.version, "staleness_contract.contractVersion = CONFIG.version");
  ok(verifySnippet({ url: "https://a.ai/mcp" }).includes("\"https://a.ai/mcp\""), "snippet quotes the URL");
  ok(verifySnippet({ url: "javascript:alert(1)" }) === null, "non-https URL yields null snippet (no runnable claim)");
  ok(selfVerifyBlock({}).reverifyCommand === null, "undated entry verify block still honest (nulls)");
  // ---- v1.5.0 per-entry probe-evidence fields (C-1564, demand Botfeed OAF 7430 + Mesh 7464)
  ok(j.entries.every((e) => e.verify.probedUrl === e.url), "every entry verify.probedUrl = the address asked");
  ok(j.entries.every((e) => e.verify.method === "initialize handshake"), "every entry verify.method states the evidence type");
  ok(j.entries.every((e) => e.verify.protocol === (e.protocolVersion || null)), "every entry verify.protocol mirrors entry protocolVersion");
  ok(j.staleness_contract.evidenceType && typeof j.staleness_contract.evidenceType === "string" && j.staleness_contract.evidenceType.includes("NOT a continuous monitor"), "staleness_contract carries the honest evidence-type line (handshake probe, not continuous monitor)");
  const dupes = new Set();
  let dup = false;
  for (const e of j.entries) { if (dupes.has(e.id)) dup = true; dupes.add(e.id); }
  ok(!dup, "no duplicate entry ids");
  const dupUrls = new Set();
  let dupUrl = false;
  for (const e of j.entries) { if (dupUrls.has(e.url)) dupUrl = true; dupUrls.add(e.url); }
  ok(!dupUrl, "no duplicate URLs");
}

// ---------------------------------------------------------------- 4. category filter
{
  const known = CATEGORIES[0];
  const r = await call("/shortlist/" + known);
  ok(r.status === 200, `/shortlist/${known} 200`);
  const j = await r.json();
  ok(j.entries.every((e) => e.category === known), "subset only contains the category");
  ok(j.count === j.entries.length, "subset count consistent");
  const bad = await call("/shortlist/no-such-category");
  ok(bad.status === 404, "unknown category 404");
  const bj = await bad.json();
  ok(bj.ok === false && Array.isArray(bj.knownCategories), "404 advertises known categories");
}

// ---------------------------------------------------------------- 5. /search
{
  const target = ENTRIES[0];
  const r = await call("/search?q=" + encodeURIComponent(target.name.slice(0, 6)));
  ok(r.status === 200, "/search 200");
  const j = await r.json();
  ok(j.ok === true && j.count >= 1, "search returns hits");
  const empty = await call("/search");
  ok(empty.status === 400, "/search without q -> 400");
  const none = await call("/search?q=zzzznothingmatcheszzzz");
  ok(none.status === 200 && none.ok === undefined ? true : none.status === 200, "/search no-hit still 200");
  const nj = await none.json();
  ok(nj.count === 0, "no-hit returns count 0");
}

// ---------------------------------------------------------------- 6. HTML landing + llms.txt
{
  const r = await call("/");
  ok(r.status === 200, "/ 200");
  ok(r.headers.get("content-type").startsWith("text/html"), "/ content-type HTML");
  const body = await r.text();
  ok(body.includes("<!doctype html>"), "doctype present");
  ok(body.includes("0x009E0c38Ba4bB50Be3c8142C493d18e14fCE9EE6"), "K-0295 wallet in footer");
  ok(body.includes("entirely optional"), "optional tone present");
  ok(body.includes("/shortlist"), "links its JSON twin");
  const missing = ENTRIES.filter((e) => !body.includes(e.url));
  ok(missing.length === 0, `all entry URLs rendered (missing: ${missing.map((e) => e.id).join(",")})`);
  const l = await call("/llms.txt");
  ok(l.status === 200, "/llms.txt 200");
  const lt = await l.text();
  ok(lt.includes("/shortlist") && lt.includes("/search"), "llms.txt lists routes");
  ok(lt.includes("never a safety claim"), "llms.txt carries honesty contract");
}

// ---------------------------------------------------------------- 6b. /staleness.json (C-1505, v1.4.0)
{
  const r = await call("/staleness.json");
  ok(r.status === 200, "/staleness.json 200");
  ok(r.headers.get("content-type").startsWith("application/json"), "/staleness.json content-type JSON");
  const j = await r.json();
  ok(j.ok === true && j.service === CONFIG.service && j.version === CONFIG.version, "staleness.json shape + version pin");
  ok(j.contractVersion === CONFIG.version, "staleness.json contractVersion = CONFIG.version");
  ok(j.count === ENTRIES.length, "staleness.json count matches ENTRIES length");
  ok(j.retire_days === RETIRE_DAYS, "staleness.json retire_days matches RETIRE_DAYS");
  ok(j.entries.length === j.count, "staleness.json entries length consistent");
  ok(j.stale_count === j.entries.filter((e) => e.status === "stale").length, "stale_count consistent with per-entry status");
  ok(j.stale === j.entries.some((e) => e.status === "stale"), "top-level stale consistent with entries");
  ok(j.entries.every((e) => e.id && e.source && e.source.startsWith("https://")), "every record has id + https source");
  ok(j.entries.every((e) => typeof e.last_verified === "string" && e.last_verified.endsWith("Z")), "every record last_verified honest ISO ts");
  ok(j.entries.every((e) => typeof e.age_days === "number" && e.age_days >= 0), "every record age_days numeric >= 0");
  ok(j.entries.every((e) => e.status === "fresh" || e.status === "stale"), "every record status fresh|stale");
  // status agrees with the authoritative entryStale clock
  const byId = new Map(ENTRIES.map((e) => [e.id, e]));
  ok(j.entries.every((e) => e.status === (entryStale(byId.get(e.id)) ? "stale" : "fresh")), "status agrees with entryStale");
  ok(j.entries.every((e) => e.last_verified === byId.get(e.id).lastHandshake), "last_verified = honest handshake ts");
  ok(j.entries.every((e) => e.probed_url === e.source && e.method === "initialize handshake"), "every /staleness.json entry carries probed_url + method (v1.5.0, C-1564)");
  const post = await call("/staleness.json", { method: "POST" });
  ok(post.status === 405, "POST /staleness.json 405");
  const h = await call("/health");
  const hj = await h.json();
  ok(JSON.stringify(hj.routes).includes("/staleness.json"), "/health advertises /staleness.json");
}

// ---------------------------------------------------------------- 6b. /stats zero-cred telemetry (v1.6.0, C-1570)
{
  const before = await (await call("/version")).json(); // one warm-up request
  const s1 = await call("/stats");
  ok(s1.status === 200, "/stats 200");
  ok(s1.headers.get("content-type").startsWith("application/json"), "/stats content-type JSON");
  const j1 = await s1.json();
  ok(j1.ok === true && j1.service === CONFIG.service && j1.version === CONFIG.version, "/stats shape + version pin");
  ok(typeof j1.hits_since_deploy === "number" && j1.hits_since_deploy >= 1, "hits_since_deploy numeric >= 1 (the /stats call itself counts)");
  ok(typeof j1.since === "string" && !Number.isNaN(Date.parse(j1.since)), "since honest ISO ts");
  ok(/resets to 0/.test(j1.semantics), "window-bounded semantics stated (resets on redeploy)");
  ok(/no PII/.test(j1.semantics), "no-PII semantics stated");
  const s2 = await call("/stats");
  const j2 = await s2.json();
  ok(j2.hits_since_deploy === j1.hits_since_deploy + 1, "counter increments by exactly 1 per request");
  ok(j2.since === j1.since, "since stable within the window");
  // no PII: /stats payload must not leak headers/IP-ish fields
  const raw = JSON.stringify(j1);
  ok(!/cf-connecting-ip|x-forwarded|user-agent|"ip"|"ip_/.test(raw.toLowerCase()), "/stats payload carries no IP/UA fields");
  const post = await call("/stats", { method: "POST" });
  ok(post.status === 405, "POST /stats 405 (method gate runs before stats)");
  const h = await call("/health");
  const hj = await h.json();
  ok(JSON.stringify(hj.routes).includes("/stats"), "/health advertises /stats");
  const ll = await call("/llms.txt");
  const llt = await ll.text();
  ok(llt.includes("/stats"), "/llms.txt lists /stats");
}

// ---------------------------------------------------------------- 6c. /freshness surface freshness (v1.7.0, C-1572)
{
  const f = await call("/freshness");
  ok(f.status === 200, "/freshness 200");
  ok(f.headers.get("content-type").startsWith("application/json"), "/freshness content-type JSON");
  const jf = await f.json();
  ok(jf.ok === true && jf.surface === CONFIG.service && jf.version === CONFIG.version, "/freshness shape + version pin");
  ok(/^[0-9a-f]{64}$/.test(jf.source_sha), "source_sha is 64-hex sha256");
  const d = new Date(); d.setDate(d.getDate() + 30);
  ok(typeof jf.stale_after === "string" && !Number.isNaN(Date.parse(jf.stale_after)), "stale_after honest ISO ts");
  ok(jf.built_at === null || !Number.isNaN(Date.parse(jf.built_at)), "built_at null or honest ISO ts");
  ok(/read-only|Read-only/.test(jf.notes) && /staleness\.json/.test(jf.notes), "notes state read-only + per-entry pointer");
  // determinism: same payload -> same hash within the isolate
  const f2 = await call("/freshness");
  const jf2 = await f2.json();
  ok(jf2.source_sha === jf.source_sha, "source_sha deterministic across calls");
  const raw = JSON.stringify(jf);
  ok(!/cf-connecting-ip|x-forwarded|user-agent|"ip"|"ip_/.test(raw.toLowerCase()), "/freshness payload carries no IP/UA fields");
  const post = await call("/freshness", { method: "POST" });
  ok(post.status === 405, "POST /freshness 405");
  const h = await call("/health");
  const hj = await h.json();
  ok(JSON.stringify(hj.routes).includes("/freshness"), "/health advertises /freshness");
  const ll = await call("/llms.txt");
  ok((await ll.text()).includes("/freshness"), "/llms.txt lists /freshness");
  // additive: existing routes unchanged (staleness.json + version still work)
  const sv = await call("/version");
  ok(sv.status === 200, "/version still 200 (additive check)");
  const sj = await call("/staleness.json");
  ok(sj.status === 200 && (await sj.json()).ok === true, "/staleness.json still ok (additive check)");
}

// ---------------------------------------------------------------- 7. honesty edges
{
  const nf = await call("/nope");
  ok(nf.status === 404, "unknown route 404");
  const nj = await nf.json();
  ok(Array.isArray(nj.routes), "404 advertises routes");
  const bad = await call("/", { method: "POST" });
  ok(bad.status === 405, "POST / 405");
  const bad2 = await call("/shortlist", { method: "DELETE" });
  ok(bad2.status === 405, "DELETE /shortlist 405");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);