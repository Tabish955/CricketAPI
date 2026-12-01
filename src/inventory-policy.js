import { countries } from './national-flags.js';
import { providerNamespace } from './fixture-deduplication.js';

// Classification only. Never used to assign flags, rewrite names or merge IDs.
const clean = value => String(value ?? '').normalize('NFKC').toLowerCase()
  .replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const nationalNames = new Set(Object.values(countries).flat().map(clean));
for (const name of ['West Indies', 'WI', 'United States', 'South Africa', 'RSA']) nationalNames.add(clean(name));
const representativeNames = new Set(['england lions']);
export function isNationalRepresentative(team) {
  const name = clean(team?.name);
  if (!name) return false;
  if (nationalNames.has(name) || representativeNames.has(name)) return true;
  // Anchored suffix vocabulary: retain women/U19/A/emerging distinctions in
  // the actual payload. Country-prefixed clubs such as India Capitals do not fit.
  for (const country of nationalNames) {
    if (!name.startsWith(country + ' ')) continue;
    const suffix = name.slice(country.length + 1);
    if (/^(?:(?:women|womens|men|mens|a|b|xi|u\s?19s?|under\s?19s?|u\s?23s?|under\s?23s?|emerging|emerging players|rising stars)\s*)+$/.test(suffix)) return true;
  }
  return false;
}
export function competitionScope(match) {
  if (isNationalRepresentative(match.team1) && isNationalRepresentative(match.team2)) return 'international';
  const type = clean(match.matchType);
  if (type === 'international') return 'international';
  if (['domestic', 'league', 'women'].includes(type)) {
    // "Women" is not inherently domestic: full team identity checked above.
    return 'domestic';
  }
  if (match.team1?.name && match.team2?.name) return 'domestic';
  return 'unknown';
}
export function selectInventorySources(matches) {
  const selected = [], excluded = { crex: 0, internationalNonCricbuzz: 0, domesticNonEspn: 0, unknown: 0 };
  for (const match of matches) {
    const provider = providerNamespace(match);
    if (provider === 'crex') { excluded.crex++; continue; }
    const scope = competitionScope(match);
    if (scope === 'unknown') { excluded.unknown++; continue; }
    if (scope === 'international' && provider !== 'cb') { excluded.internationalNonCricbuzz++; continue; }
    if (scope === 'domestic' && provider !== 'espn') { excluded.domesticNonEspn++; continue; }
    selected.push(match);
  }
  return { matches: selected, excluded };
}
