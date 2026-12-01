/** Display selection only: never splice scores, assets or IDs between providers. */
export const providerNamespace = m => m.source === 'espn-site' ? 'espn'
  : m.source === 'espncricinfo' ? 'cricinfo' : m.source === 'crex' ? 'crex' : 'cb';
const priority = ['espn', 'cricinfo', 'cb', 'crex'];
const clean = v => String(v ?? '').normalize('NFKC').toLowerCase()
  .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function teamName(team, provider) {
  const name = clean(team?.name);
  // CREX publishes England Lions under its England A identity. Do not turn
  // arbitrary A/XI/U19/women's teams into their senior national sides.
  return provider === 'crex' && name === 'england a' ? 'england lions' : name;
}
function pair(m) {
  const names = [teamName(m.team1, providerNamespace(m)), teamName(m.team2, providerNamespace(m))];
  return names.every(n => n && !/^(t1|t2|tbc|tbd|unknown)$/.test(n)) && names[0] !== names[1]
    ? names.sort().join('|') : null;
}
function start(m) {
  if (m.startDate == null || m.startDate === '') return null;
  const n = typeof m.startDate === 'number' ? m.startDate : Date.parse(m.startDate);
  return Number.isFinite(n) && n > 0 ? n : null;
}
function format(m) {
  const f = clean(m.format).replace(/\bwomens?\b/g, '').trim();
  if (/^(odi|list a|one day|one day international)$/.test(f)) return 'one-day';
  if (/^(t20|t20i|twenty20|twenty20 international)$/.test(f)) return 't20';
  if (/^(test|first class|fc)$/.test(f)) return 'multi-day';
  return f || null;
}
function label(m) {
  const text = clean(`${m.matchDesc || ''} ${m.upstream || ''}`);
  return text.match(/\b(\d+(?:st|nd|rd|th))\s+(?:unofficial\s+)?(?:odi|one day|t20i?|test|match)\b/)?.[1]
    || text.match(/\b(knockout|eliminator|final|semi final)\b/)?.[1] || null;
}
function sameFixture(a, b, kind) {
  if (providerNamespace(a) === providerNamespace(b) || !pair(a) || pair(a) !== pair(b)) return false;
  const af = format(a), bf = format(b);
  if (af && bf && af !== bf) return false;
  const al = label(a), bl = label(b);
  if (al && bl && al !== bl) return false;
  const at = start(a), bt = start(b);
  if (at && bt) {
    // Small published start-time disagreements are common; adjacent fixtures
    // and different days must never disappear merely because teams recur.
    if (new Date(at).toISOString().slice(0, 10) !== new Date(bt).toISOString().slice(0, 10)
      || Math.abs(at - bt) > 90 * 60_000 || !af || !bf) return false;
    const av = clean(a.venue?.ground?.split(',')[0]), bv = clean(b.venue?.ground?.split(',')[0]);
    return !(av && bv && av !== bv);
  }
  // CREX's live schedule omits dates. Require a published match ordinal/round
  // and year as corroboration, not just names or coincidentally similar scores.
  if (kind !== 'live' || (!at && !bt) || !al || al !== bl) return false;
  const undated = at ? b : a;
  if (providerNamespace(undated) !== 'crex') return false;
  const year = String(new Date(at || bt).getUTCFullYear());
  return clean(undated.upstream).split(' ').includes(year);
}

export function deduplicateFixtures(matches, kind) {
  const groups = [];
  let suppressed = 0;
  for (const provider of priority) {
    const incoming = matches.filter(m => providerNamespace(m) === provider);
    const candidates = incoming.map(m => groups.map((g, i) =>
      g.some(member => sameFixture(member, m, kind)) ? i : -1).filter(i => i >= 0));
    const claims = new Map();
    for (const indices of candidates) for (const i of indices) claims.set(i, (claims.get(i) || 0) + 1);
    incoming.forEach((m, i) => {
      const indices = candidates[i];
      if (indices.length === 1 && claims.get(indices[0]) === 1) {
        groups[indices[0]].push(m);
        suppressed++;
      } else groups.push([m]); // ambiguity keeps coverage rather than hiding a match
    });
  }
  return { matches: groups.map(g => g[0]), suppressed };
}
