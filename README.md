<div align="center">

<img src="docs/media/cricketapi-banner.svg" alt="CricketAPI — Provider-aware cricket data" width="1040" />

### One JSON surface. Separate provider identities.

Live match inventories, scorecards, commentary, player profiles,<br />
rankings and competition archives—behind a read-only Node.js API.

**[API endpoint](https://cricketapi-beryl.vercel.app)** &nbsp; / &nbsp; **[Cricline website](https://cricline.vercel.app)** &nbsp; / &nbsp; [Data contracts](docs/API-CONTRACTS.md) &nbsp; / &nbsp; [Security](SECURITY.md)

![Node.js](https://img.shields.io/badge/Node.js-22_recommended-12263f?style=flat-square&logo=nodedotjs)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-12263f?style=flat-square&logo=javascript)
![Interface](https://img.shields.io/badge/Interface-GET_JSON-12263f?style=flat-square)
![Deployment](https://img.shields.io/badge/Deploy-Node_HTTP_%2F_Vercel-12263f?style=flat-square&logo=vercel)

</div>

---

## Built around the match

| Matchday | Analysis | Discovery |
| :--- | :--- | :--- |
| Live, recent and upcoming match lists | Batting and bowling scorecards | Player biographies and career statistics |
| Combined inventories across available providers | Extras, fall of wickets and partnerships | Published player team associations |
| Match details, venue information and squads | Commentary and innings analytics | Men’s and women’s rankings |
| Provider-specific detail links | Coverage metadata and nullable missing fields | Competition archives and season standings |

**Available does not mean universal.** Coverage depends on upstream publication and reachability. An empty list can be valid; an unavailable scorecard is not synthesized. Provider IDs are never treated as interchangeable.

## Make your first request

No API key is required by the current public service. Public routes have **no `/api` prefix**.

```sh
curl --fail-with-body "https://cricketapi-beryl.vercel.app/health"
curl --fail-with-body "https://cricketapi-beryl.vercel.app/matches/live"
```

### JavaScript

```js
const base = 'https://cricketapi-beryl.vercel.app';
const response = await fetch(`${base}/matches/live`, {
  cache: 'no-store',
  signal: AbortSignal.timeout(15000),
});
const body = await response.json();

if (!response.ok || !body.success) {
  throw new Error(body.error?.message ?? `HTTP ${response.status}`);
}

for (const match of body.result.matches) {
  console.log(match.teams, match.status, match.detail);
  // Follow the returned detail link: the ID alone does not identify its provider.
}
```

<details>
<summary><strong>PowerShell</strong></summary>

```powershell
$base = "https://cricketapi-beryl.vercel.app"
Invoke-RestMethod "$base/health"
$matches = Invoke-RestMethod "$base/matches/live"
$matches.result.matches | Select-Object matchId, teams, status, detail
```

</details>

## How requests travel

<img src="docs/media/api-architecture.svg" alt="Clients call the read-only router, then bounded fetch and cache helpers, then separate provider adapters. Fixture mode uses recorded inputs." width="1040" />

- **Node HTTP and Vercel share a router.** `src/server.js` owns the routes; the `api/` entry points re-export its handler.
- **Combined lists use designated sources.** `/matches/*` selects Cricbuzz for international and national representative fixtures (including women, youth, A, emerging and rising-star teams), and ESPN for domestic/franchise fixtures. CREX is not queried or selected. Missing designated-provider coverage is not silently replaced by another source; retrieval failures remain visible. IDs and scores are never spliced. See [source policy](docs/INVENTORY-SOURCE-POLICY.md).
- **Caching stays internal.** Short-lived, per-instance caches and single-flight coalescing reduce upstream work; public JSON responses remain `Cache-Control: no-store`.
- **Recordings stay explicit.** Live/auto requests never silently turn into fixture responses. Historical completed-season snapshots are separately attributed.

## Endpoint reference

`GET` is the application method; `OPTIONS` supports public browser clients. Route existence does not guarantee upstream coverage. Optional query parameters are shown with brackets in the explanations, not literal URLs.

### Match inventories

| Endpoint | Returns |
| :--- | :--- |
| `/matches/live` · `/matches/recent` · `/matches/upcoming` | Cricbuzz international/representative + ESPN domestic/franchise lists |
| `/cb/live` · `/cb/recent` · `/cb/upcoming` | Compatibility lists with provider fallback behavior |
| `/cb/search?q=Pakistan` | Search across Cricbuzz live/recent/upcoming inventory |
| `/espn/live` · `/espn/recent` · `/espn/upcoming` | ESPN scoreboard lists |
| `/crex/live` · `/crex/recent` · `/crex/upcoming` | Legacy opt-in CREX lists; excluded from automatic inventory |

### Match centres

| Endpoint family | Context and coverage |
| :--- | :--- |
| `/cb/match/:id` | Match details; optional `source=auto`, `modern` or `legacy` where supported |
| `/cb/match/:id/scorecard` | Available per-innings batting, bowling and extended sections |
| `/cb/match/:id/commentary?page=0` | Cricbuzz commentary; preserve this route’s page convention |
| `/cb/match/:id/squads` | Available playing XIs and bench |
| `/cb/match/:id/analytics` | Published match-page analytics |
| `/espn/match/:id?league=ID` | ESPN detail; add `date=YYYYMMDD` for dated scoreboard lookup |
| `/espn/match/:id/scorecard?league=ID` | Scorecard; optional `date=YYYYMMDD` |
| `/espn/match/:id/squads?league=ID` | Available summary rosters |
| `/espn/match/:id/commentary?league=ID&page=1` | Commentary with upstream pagination; starts at **1** |
| `/espn/match/:id/analytics?league=ID` | Available innings analytics; optional `date=YYYYMMDD` |
| `/crex/match/:id` | CREX detail; IDs may be alphanumeric |
| `/crex/match/:id/scorecard` | Available CREX scorecard |
| `/crex/match/:id/commentary?page=1` | Current commentary window; only page **1** is supported |

### Players, rankings and competitions

| Endpoint | Purpose |
| :--- | :--- |
| `/cb/player/name?q=NAME` | Player lookup |
| `/cb/player/:id` | Cricbuzz player profile and available career information |
| `/espn/player/:id` · `/espn/player/:id/summary` | ESPN-identity profile/summary routes; coverage and enrichment vary |
| `/rankings/:gender/:category` | `gender`: `men` or `women`; `category`: `teams`, `batting`, `bowling`, `all-rounder` |
| `/cb/series/:id/matches` | Cricbuzz series fixtures |
| `/cb/series/:id/points-table` | Cricbuzz series standings |
| `/espn/series/:id/matches?date=YYYYMMDD` | ESPN league scoreboard |
| `/espn/standings/:id?season=YYYY` | ESPN standings; season is optional |
| `/competitions/archive/:year` | Competitions published in the selected archive year |
| `/competitions/cb/:id/standings?year=YYYY` | Archive-validated competition table |
| `/sportskeeda/series/:slug/points-table` | **Experimental** independent standings; `seasonVerified: false` is not proof of season freshness |

<details>
<summary><strong>Legacy Cricinfo routes</strong></summary>

| Endpoint | Context |
| :--- | :--- |
| `/cricinfo/current` · `/cricinfo/live` | Current/live lists |
| `/cricinfo/scheduled?date=DD-MM-YYYY` | Scheduled list |
| `/cricinfo/result?date=DD-MM-YYYY` | Results list |
| `/cricinfo/match/:id?seriesId=ID` | Cricinfo match detail with required series context |

These adapters remain available. Upstream access failures are not a reason to substitute an unrelated provider ID.

</details>

### Service routes

| Endpoint | Purpose |
| :--- | :--- |
| `/` · `/index.json` | Endpoint index and fixture inventory |
| `/health` | Liveness, active data mode and process uptime—not an upstream health guarantee |
| `/sources/status` | ESPN/CREX diagnostics; inspect each entry’s `available` value |
| `/img?u=URL` | Restricted HTTPS image proxy—not a general-purpose URL fetcher |

## Data you can reason about

**Identity is scoped.** A Cricbuzz match ID is not an ESPN ID. Use returned links and preserve their `league`, `date` or `seriesId` context. Cross-provider player enrichment requires identity verification, not a name-only guess.

**Missing is not zero.** Unavailable values remain nullable or explicitly uncovered. Nonpositive/nonfinite venue capacity is normalized to `null`. An undated team association is not a verified current player contract.

**Metadata is route-specific.** Inspect the returned `meta`, source and coverage fields rather than assuming every endpoint has an identical metadata tree. List responses generally use `success`, `result.matches` and `meta`; other routes have their own result structure. Errors use `success: false` with an error object. Do not rely on human-readable error text as a stable identifier.

**History has provenance.** Some completed-season tables use explicitly attributed historical snapshots when the current primary table is empty. These are not described as live fetches. Archive coverage is not a guarantee of every competition or season worldwide.

**Assets fail closed.** Flags and crests are supplier-verified, nullable and provider-aware. No guessed crest paths or substituted national identities. See [asset contracts](docs/API-CONTRACTS.md) and [flag configuration](docs/FLAG-CONFIGURATION.md).

## Run locally

Use **Node.js 22** to match CI. The manifest declares Node.js `>=18`; dependencies may impose a newer minimum, so use the tested major rather than treating that lower bound as a compatibility guarantee.

```sh
git clone https://github.com/Tabish955/CricketAPI.git
cd CricketAPI
npm ci
npm start
```

The server binds to `0.0.0.0:3000` by default. Open `http://localhost:3000/health`.

| Variable | Default | Meaning |
| :--- | :--- | :--- |
| `PORT` | `3000` | Local HTTP listening port |
| `DATA_MODE` | `auto` | Provider mode, described below |
| `UPSTREAM_TIMEOUT_MS` | `8000` | Default helper deadline; some adapters use explicit deadlines |

### Choose the right data mode

| Mode | Behavior |
| :--- | :--- |
| `auto` | Uses current providers; never substitutes recordings after a live failure |
| `live` | Live-provider mode, without recorded-fixture fallback |
| `fixtures` | Offline recordings where implemented; unsupported/missing coverage may return an error |

```sh
npm run start:fixtures
npm test
```

For PowerShell, set `$env:DATA_MODE = "fixtures"` before `npm start` if not using the npm script. Restore `$env:DATA_MODE = "auto"` afterward. Fixture data is a test/demo input, never a current live feed. Historical fixture substitutions, where supported, are explicitly flagged in metadata.

## Verification and deployment

```sh
npm test
npm audit
npm run audit:assets -- --standings=/espn/standings/20921 --out=asset-audit.json
```

Tests use controlled fixtures and mocks. Asset validation needs upstream network access; a green local test suite alone is not evidence of live data availability.

### Vercel

1. Import the repository and select **Node.js 22.x**.
2. Retain the checked-in `vercel.json`: it rewrites root URLs to the shared function, bundles dynamic fixture/asset/snapshot files, and sets a 60-second function duration (subject to plan support).
3. Keep the configured build command, `node scripts/verify-deployment.mjs`. It runs tests and network-dependent data/asset verification; it is not just a JavaScript compilation step.
4. Use `auto` or `live` for live-score deployments. Set optional environment variables in the dashboard, not committed files.
5. Review candidate deployment evidence before promotion. A blocked upstream or failed asset gate must be investigated, not bypassed to force a release.

Warm-instance caches are not shared storage. Cold starts discard them; they are an optimization, not a correctness or distributed rate-limit mechanism.

## Operational boundaries

- Public JSON is read-only and uses wildcard CORS **without credentials**. Restricting browser origins is not a substitute for abuse protection.
- The image utility allows reviewed HTTPS hosts only, rejects redirects/credentials/nonstandard ports/fragments, enforces a streaming byte cap and keeps its deadline active through body consumption. Direct SVG documents are sandboxed.
- Provider text/JSON helpers cap bodies at **16 MiB**. The image proxy cap is **3 MiB**. The shared TTL cache is bounded at **1,000 keys** per warm instance.
- Shared edge/firewall limits, hosting budgets, monitoring and incident response remain deployment-owner responsibilities. These code safeguards do not establish a security certification.
- Never commit real environment files, credentials or private audit reports. Rotate exposed keys; deleting the latest copy does not remove Git history.

For responsible reporting, use [SECURITY.md](SECURITY.md).

## Repository guide

| Location | Responsibility |
| :--- | :--- |
| `src/server.js` | Router, response envelopes and HTTP entry point |
| `src/providers.js` and provider modules | Fetching, parsing and source-specific coverage |
| `src/http.js` · `src/response-body.js` | Deadlines, retry helpers and bounded body reads |
| `src/cache.js` | TTL caching and single-flight coalescing |
| `src/team-assets.js` and asset registries | Team identity and asset sanitization |
| `api/` · `vercel.json` | Serverless entry points and deployment configuration |
| `fixtures/` · `tests/` | Recorded test inputs and regression tests |
| `scripts/` | Deployment, provider and asset verification |
| `docs/` | Contracts, provenance, investigations and historical evidence |

### Further reading

[API contracts](docs/API-CONTRACTS.md) · [Provider research](docs/REVERSE-ENGINEERING.md) · [Automatic player coverage](docs/AUTOMATIC-PLAYER-COVERAGE.md) · [Scorecard and profile repairs](docs/REPORTED-PLAYER-SCORECARD-REPAIR.md) · [Innings and standings](docs/INNINGS-AND-STANDINGS-RESEARCH.md) · [Deployment evidence](docs/LIVE-VERIFICATION.md)

Historical investigation documents describe their own verification dates and candidate versions; they are not current service-status dashboards.

## Contributing and rights

Keep changes focused and include regression tests. Preserve provider namespaces, route contracts, nullable coverage and no-store JSON semantics. Additive fields should remain optional/nullable; breaking contracts require versioning. New asset URLs require verified image responses and deployed evidence before release.

The repository is currently **UNLICENSED**; public source access is not a general reuse grant. Data, player images and team marks remain subject to their owners’ rights and upstream terms. No provider affiliation or endorsement is claimed. Consult the repository owner before reuse or commercial deployment.
