import { DATA_MODE } from './config.js';
import { loadEspnInventory } from './match-inventory.js';
import { getEspnMatch } from './espn.js';
import { loadCricbuzzPublicInventory } from './cricbuzz-public.js';
import { getModernMatchDetail } from './providers.js';
import { cached } from './cache.js';

const name = value => String(value ?? '').toLowerCase().replace(/[’']/g, '')
  .replace(/under[ -]?19s?|u[ -]?19s?/g, ' u19 ').replace(/\bwomens\b/g, 'women')
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const pair = m => [m.team1?.name, m.team2?.name].map(name).sort();
const timestamp = m => {
  const value = m.startDate ?? m.startTime;
  return typeof value === 'number' ? value : value ? Date.parse(value) : NaN;
};
const format = m => name(m.format).replace(/\bwomen\b/g, '').trim()
  .replace(/^(odi|list a|one day international)$/, 'one day').replace(/^(t20i|twenty20)$/, 't20');
export function counterpartMatches(a, b) {
  const ap = pair(a), bp = pair(b), at = timestamp(a), bt = timestamp(b);
  if (!ap.every(Boolean) || ap[0] === ap[1] || ap.join('|') !== bp.join('|')) return false;
  if (!Number.isFinite(at) || !Number.isFinite(bt) || Math.abs(at - bt) > 90 * 60_000
    || new Date(at).toISOString().slice(0,10) !== new Date(bt).toISOString().slice(0,10)) return false;
  const ordinal = m => name(`${m.matchDesc || ''} ${m.upstream || ''}`).match(/\b(\d+(?:st|nd|rd|th))\s+(?:unofficial\s+)?(?:odi|t20|test|match)/)?.[1];
  if (ordinal(a) && ordinal(b) && ordinal(a) !== ordinal(b)) return false;
  const af = format(a), bf = format(b);
  return !!af && !!bf && af === bf;
}
const missing = v => v == null || (typeof v === 'string' && (!v.trim() || /^(unknown|n\/?a|not (?:available|supplied)|-)$/i.test(v.trim())));
const fields = { venue: ['ground','city','country','timezone','capacity'], officials: ['umpire1','umpire2','umpire3','umpires','tvUmpire','referee'] };
export function fillMissingInformation(primary, secondary) {
  const data = structuredClone(primary), filled = [];
  for (const [section, keys] of Object.entries(fields)) {
    for (const key of keys) {
      const value = secondary[section]?.[key];
      if (section === 'officials' && ['umpires','umpire1','umpire2'].includes(key)
        && [primary.officials?.umpire1, primary.officials?.umpire2, ...(primary.officials?.umpires || [])].some(v => !missing(v))) continue;
      const absent = missing(data[section]?.[key]) || (key === 'capacity' && !(Number(data[section]?.[key]) > 0));
      if (absent && !missing(value) && (!Array.isArray(value) || value.length) && (key !== 'capacity' || Number(value) > 0)) {
        data[section] = { ...data[section], [key]: value }; filled.push(`${section}.${key}`);
      }
    }
  }
  for (const key of ['pitch','weather','matchDesc']) if (missing(data[key]) && typeof secondary[key] === 'string' && secondary[key].trim()) {
    data[key] = secondary[key]; filled.push(key);
  }
  // No toss/team/player IDs, scores, squads, status, dates, assets, series or
  // links cross the provider boundary. Those need separate semantic mapping.
  return { data, filled };
}

/** Optional current-window metadata enrichment. Any failure preserves primary. */
export async function enrichMatchInformation(primary, provider, reads = {}) {
  if (DATA_MODE === 'fixtures' && !reads.force) return { data: primary, meta: { status: 'skipped-fixtures' } };
  try {
    const candidates = provider === 'cb'
      ? (await (reads.espnInventory || (() => cached('enrichment:espn', 60, () => loadEspnInventory())))()).data
      : (await (reads.cbInventory || (() => cached('enrichment:cb', 60, async () => {
        const results = await Promise.allSettled(['live','recent','upcoming'].map(loadCricbuzzPublicInventory));
        const rows = results.flatMap(r => r.status === 'fulfilled' ? r.value.data : []);
        return { data: [...new Map(rows.map(m => [m.matchId,m])).values()] };
      })))()).data;
    const matches = candidates.filter(m => counterpartMatches(primary, m));
    if (matches.length !== 1) return { data: primary, meta: { status: matches.length ? 'ambiguous' : 'unmatched' } };
    const candidate = matches[0];
    const secondary = provider === 'cb'
      ? await (reads.espnDetail || getEspnMatch)(candidate.series.id, candidate.matchId, new Date(timestamp(candidate)).toISOString().slice(0,10).replaceAll('-',''))
      : await (reads.cbDetail || getModernMatchDetail)(candidate.matchId);
    if (String(secondary.data.matchId) !== String(candidate.matchId)
      || !counterpartMatches(primary, secondary.data)) return { data: primary, meta: { status: 'identity-rejected' } };
    const result = fillMissingInformation(primary, secondary.data);
    return { data: result.data, meta: { status: result.filled.length ? 'enriched' : 'unchanged', provider: provider === 'cb' ? 'espn' : 'cb', matchId: candidate.matchId, fields: result.filled } };
  } catch { return { data: primary, meta: { status: 'unavailable' } }; }
}
