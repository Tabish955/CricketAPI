import { load } from 'cheerio';

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const norm = s => clean(s).toLowerCase();
const ORIGINS = new Set(['https://www.cricinfo.com', 'https://www.espncricinfo.com']);
export function playerPageUrl(value, id) {
  try {
    const u = new URL(value);
    return ORIGINS.has(u.origin) && !u.username && !u.password && !u.search && !u.hash
      && (new RegExp(`^/cricketers/[a-z0-9-]+-${id}$`).test(u.pathname) || u.pathname === `/ci/content/player/${id}.html`) ? u.href : null;
  } catch { return null; }
}
export function cricinfoImage(value) {
  try {
    const u = new URL(value);
    return /^img[123]\.hscicdn\.com$/.test(u.hostname) && u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash
      && /^\/image\/upload\//.test(u.pathname) ? u.href : null;
  } catch { return null; }
}

/** Exact canonical identity plus the profile's own heading, not a switcher or
 * recommendation card. Biography is bounded by its named section heading. */
export function parseCricinfoProfile(html, player) {
  const $ = load(html);
  const sourceUrl = playerPageUrl($('link[rel="canonical"]').attr('href'), player.playerId);
  const heading = clean($('h1').first().text()).replace(/\s+HOME$/i, '');
  if (!sourceUrl || ![player.name, player.shortName].filter(Boolean).some(n => norm(n) === norm(heading))) return null;
  const aliases = [player.name, player.shortName, heading].filter(Boolean);
  const portrait = $('img').toArray().find(img => aliases.some(n => norm($(img).attr('alt')) === norm(n)) && cricinfoImage($(img).attr('src')));
  const teams = [];
  $('a[title]').each((_, a) => {
    const label = clean($(a).attr('title'));
    if (!aliases.some(n => label.startsWith(`${n}'s `)) || !label.endsWith(' cricket team profile')) return;
    try {
      const u = new URL($(a).attr('href'), sourceUrl);
      const id = u.pathname.match(/^\/team\/[a-z0-9-]+-([1-9]\d*)$/)?.[1];
      const name = clean($(a).text());
      if (!ORIGINS.has(u.origin) || u.search || u.hash || !id || !name || teams.some(t => t.id === id)) return;
      teams.push({ provider: 'espn', id, name, status: 'unspecified', sourceUrl });
    } catch { /* unrelated navigation */ }
  });
  const bioHeading = $('h2,h3').toArray().find(h => aliases.some(n => norm($(h).text()) === norm(`${n} player profile`)));
  let biography = null;
  if (bioHeading) {
    // Walk document order until the next section, including wrapped paragraphs.
    const paragraphs = [];
    let active = false;
    $('h2,h3,p').each((_, node) => {
      if (node === bioHeading) { active = true; return; }
      if (active && $(node).is('h2,h3')) active = false;
      if (active && $(node).is('p')) {
        const t = clean($(node).text()); if (t) paragraphs.push(t);
      }
    });
    biography = paragraphs.join('\n\n') || null;
  }
  return { sourceUrl, biography, teams, portraitCandidate: portrait ? cricinfoImage($(portrait).attr('src')) : null };
}

/** Derive only an observed sibling page from an identity-bearing source link. */
export function oversPageUrl(value, id) {
  try {
    const u = new URL(value);
    if (!ORIGINS.has(u.origin) || u.username || u.password || u.search || u.hash
      || !new RegExp(`^/series/[^/]+/[^/]+-${id}/(?:live-cricket-score|full-scorecard|match-statistics|match-overs-comparison)$`).test(u.pathname)) return null;
    u.pathname = u.pathname.replace(/[^/]+$/, 'match-overs-comparison');
    return u.href;
  } catch { return null; }
}
export function parseOversComparison(html, id) {
  const $ = load(html);
  const sourceUrl = oversPageUrl($('link[rel="canonical"]').attr('href'), id);
  if (!sourceUrl) return null;
  const table = $('table').toArray().find(t => /^Ovs$/i.test(clean($(t).find('tr').first().find('th,td').first().text())));
  if (!table) return { matchId: id, sourceUrl, innings: [], coverage: 'Per-over comparison table not supplied.' };
  const headers = $(table).find('tr').first().find('th,td').toArray().map(h => clean($(h).text()));
  const innings = headers.slice(1).map((name, i) => ({ inningsId: i + 1, team: name.replace(/\s*\(yet to bat\)\s*$/i, ''), points: [] }));
  $(table).find('tr').slice(1).each((_, row) => {
    const cells = $(row).children('td,th').toArray();
    const over = clean($(cells[0]).text());
    if (!/^\d+(?:\.[0-6])?$/.test(over)) return;
    const [whole, balls = '0'] = over.split('.');
    const legalBalls = Number(whole) * 6 + Number(balls);
    if (!legalBalls) return;
    cells.slice(1).forEach((cell, i) => {
      const m = /^(\d+)\s*\/\s*(\d+)\s*\(\s*(\d+)\s*runs?,\s*(\d+)\s*wkts?\s*\)/i.exec(clean($(cell).text()));
      if (!m || !innings[i]) return;
      const [, runs, wickets, overRuns, overWickets] = m.map(Number);
      if (wickets > 10 || overWickets > 10) return;
      innings[i].points.push({ over, legalBalls, runs, wickets, overRuns, overWickets });
    });
  });
  for (const inn of innings) {
    inn.points.sort((a,b) => a.legalBalls-b.legalBalls);
    if (new Set(inn.points.map(p=>p.legalBalls)).size !== inn.points.length) inn.points = [];
    // Reject conflicting totals; do not smooth or fabricate missing overs.
    if (inn.points.some((p,i,all) => i > 0 && (p.runs < all[i-1].runs || p.wickets < all[i-1].wickets))) inn.points = [];
  }
  return { matchId: id, sourceUrl, innings, coverage: 'Published over-end observations only. Gaps are not interpolated; no shot-location data is inferred.' };
}
