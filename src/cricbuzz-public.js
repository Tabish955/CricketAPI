import { load } from 'cheerio';
import { fetchText } from './http.js';
import { normalizeTypeMatches } from './normalize.js';

/** Decode inert Next flight JSON only. Never execute provider JavaScript. */
export function parseCricbuzzPublicInventory(html) {
  const $ = load(html);
  const found = [];
  const visit = (value, depth = 0) => {
    if (depth > 18 || value == null) return;
    if (typeof value === 'string') {
      try { visit(JSON.parse(value), depth + 1); } catch {}
      // Flight records have an opaque hexadecimal record id before JSON.
      for (const line of value.split('\n')) {
        const start = line.indexOf(':');
        if (start < 0) continue;
        try { visit(JSON.parse(line.slice(start + 1)), depth + 1); } catch {}
      }
    } else if (Array.isArray(value)) {
      for (const child of value) visit(child, depth + 1);
    } else if (typeof value === 'object') {
      if (Array.isArray(value.typeMatches)) found.push(...normalizeTypeMatches(value));
      for (const child of Object.values(value)) visit(child, depth + 1);
    }
  };
  $('script:not([src])').each((_, node) => {
    const text = $(node).text().trim();
    if (text.startsWith('self.__next_f.push(') && text.endsWith(')')) {
      try { visit(JSON.parse(text.slice('self.__next_f.push('.length, -1))); } catch {}
    } else if ($(node).attr('type') === 'application/json') {
      try { visit(JSON.parse(text)); } catch {}
    }
  });
  const unique = new Map(found.map(m => [m.matchId, m]));
  if (!unique.size) throw new Error('Cricbuzz public inventory bootstrap missing or changed');
  return [...unique.values()];
}

export async function loadCricbuzzPublicInventory(kind) {
  if (!['live', 'recent', 'upcoming'].includes(kind)) throw new Error('Invalid match inventory category');
  const upstream = 'https://www.cricbuzz.com/cricket-match/live-scores';
  const { text } = await fetchText(upstream, { retries: 0, timeoutMs: 6000 });
  return { data: parseCricbuzzPublicInventory(text).filter(m => m.category === kind), meta: { source: 'live', upstream, adapter: 'public-page-bootstrap' } };
}
