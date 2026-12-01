import { deduplicateFixtures, providerNamespace } from './fixture-deduplication.js';
import { loadCricbuzzPublicInventory } from './cricbuzz-public.js';
import { cached } from "./cache.js";
import {
  DATA_MODE,
  BASES,
  CRICBUZZ_API_HEADERS,
  CRICINFO_HEADERS,
} from "./config.js";
import { fetchJson, UpstreamError } from "./http.js";
import { getCricbuzzMatches, cricinfoMatch } from "./providers.js";
import { fetchEspnHeader, getEspnSeries, normalizeEspnEvent } from "./espn.js";
import { normalizeTypeMatches } from "./normalize.js";
import { getCrexMatches } from "./crex.js";
const HEADER =
  "https://site.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket&region=us&lang=en&tz=UTC";
const namespace = providerNamespace;
/** Collect every provider, then select one complete record per corroborated fixture. */
export function mergeInventories(results, kind) {
  const matches = new Map(),
    providers = [];
  for (const { provider, result, error } of results) {
    if (error) {
      providers.push({ provider, available: false, error: error.message });
      continue;
    }
    providers.push({
      provider,
      available: true,
      count: result.data.length,
      details: result.meta,
    });
    for (const m of result.data) {
      if (m.category !== kind || !m.matchId) continue;
      const key = `${namespace(m)}:${m.matchId}`;
      if (!matches.has(key)) matches.set(key, m);
    }
  }
  if (!providers.some((p) => p.available))
    throw new UpstreamError("All match inventories unavailable", {
      status: 502,
    });
  const selected = deduplicateFixtures([...matches.values()], kind);
  return {
    data: selected.matches,
    meta: {
      source: DATA_MODE === "fixtures" ? "fixture" : "live",
      providers,
      deduplication: { priority: ['espn', 'cricinfo', 'cb', 'crex'], suppressed: selected.suppressed },
      coverage:
        "All available inventories collected; corroborated duplicates select ESPN/Cricinfo, then Cricbuzz, then CREX. Ambiguous fixtures remain separate. Selected records retain their own provider IDs, scores and links; detail availability varies.",
    },
  };
}
export async function loadEspnInventory({
  readHeader,
  readSeries = getEspnSeries,
} = {}) {
  const raw = await (readHeader
    ? readHeader()
    : cached("inventory:espn-header", 15, async () => ({
        data: (await fetchJson(HEADER, { retries: 0, timeoutMs: 6000 })).json,
        meta: {},
      })).then((r) => r.data));
  const leagues = raw.sports
    ? raw.sports.flatMap((s) => s.leagues || [])
    : raw.leagues || [];
  if (!raw || (!Array.isArray(raw.sports) && !Array.isArray(raw.events)))
    throw Error("Invalid ESPN inventory");
  const rows = raw.sports
    ? leagues.flatMap((l) =>
        (l.events || []).map((e) => normalizeEspnEvent(e, l)),
      )
    : (raw.events || []).map((e) => normalizeEspnEvent(e, leagues[0]));
  const ids = [
    ...new Set(
      leagues.map((l) => String(l.id || "")).filter((id) => /^\d+$/.test(id)),
    ),
  ];
  let cursor = 0;
  const failures = [];
  const deadline = Date.now() + 12000;
  await Promise.all(
    Array.from({ length: Math.min(6, ids.length) }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        if (Date.now() >= deadline) {
          failures.push({
            league: id,
            error: "Expansion time budget exhausted",
          });
          continue;
        }
        try {
          const r = await readSeries(id);
          rows.push(...r.data);
        } catch (e) {
          failures.push({ league: id, error: e.message });
        }
      }
    }),
  );
  // Header first: a league-list outage or older list cannot erase its live fixture.
  const unique = new Map();
  for (const m of rows) if (!unique.has(m.matchId)) unique.set(m.matchId, m);
  return {
    data: [...unique.values()],
    meta: { source: "live", leagueCount: ids.length, leagueFailures: failures },
  };
}
export async function getMatchInventory(kind) {
  return cached(`inventory:${kind}`, 15, async () => {
    const sources =
      DATA_MODE === "fixtures"
        ? {
            cb: () => getCricbuzzMatches(kind),
            espn: () => fetchEspnHeader(kind),
          }
        : {
            cb: async () => {
              const { json } = await fetchJson(
                `${BASES.cricbuzz}/api/cricket-match/${kind}`,
                { headers: CRICBUZZ_API_HEADERS, retries: 0, timeoutMs: 6000 },
              ).catch(async error => {
                const result = await loadCricbuzzPublicInventory(kind);
                return { json: { publicResult: result } };
              });
              if (json.publicResult) return json.publicResult;
              if (!Array.isArray(json?.typeMatches))
                throw Error("Invalid Cricbuzz inventory");
              return {
                data: normalizeTypeMatches(json),
                meta: { source: "live" },
              };
            },
            cricinfo: async () => {
              const raw = (
                await fetchJson(
                  `${BASES.cricinfo}/v1/pages/matches/current?lang=en&latest=true`,
                  { headers: CRICINFO_HEADERS, retries: 0, timeoutMs: 6000 },
                )
              ).json;
              if (!Array.isArray(raw.matches))
                throw Error("Invalid Cricinfo inventory");
              return {
                data: raw.matches.map(cricinfoMatch),
                meta: { source: "live" },
              };
            },
            espn: () =>
              cached("inventory:espn-expanded", 15, () => loadEspnInventory()),
            crex: () => getCrexMatches(kind),
          };
    const results = await Promise.all(
      Object.entries(sources).map(async ([provider, read]) => {
        try {
          return { provider, result: await read() };
        } catch (error) {
          return { provider, error };
        }
      }),
    );
    return mergeInventories(results, kind);
  });
}
