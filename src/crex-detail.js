import {load} from 'cheerio';
import {cached} from './cache.js';
import {fetchText, UpstreamError} from './http.js';
import {getCrexMatches} from './crex.js';

const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const plain = v => clean(load(String(v ?? '')).text());

/** Angular's TransferState escaping, not HTML entity decoding or script execution. */
export function readCrexState($) {
  const text = $('#app-root-state').text();
  if (!text) return {};
  return JSON.parse(text.replace(/&q;/g, '"').replace(/&l;/g, '<').replace(/&g;/g, '>').replace(/&s;/g, "'").replace(/&a;/g, '&'));
}
function schema($, id) {
  try { return JSON.parse($(`#${id}`).text()); } catch { return {}; }
}

export function parseCrexLivePage(html, seed) {
  const $ = load(html);
  const canonical = $('link[rel="canonical"]').attr('href');
  const canonicalId = canonical?.match(/match-updates-([a-z0-9]+)\/?$/i)?.[1];
  if (canonicalId !== seed.matchId) throw new UpstreamError('CREX match identity mismatch', {status: 502});
  const state = readCrexState($);
  const meta = state[`match-${seed.matchId}`];
  if (meta && meta.fkey !== seed.matchId) throw new UpstreamError('CREX transfer identity mismatch', {status: 502});
  const event = schema($, 'sports-event-schema');
  const blog = schema($, 'live-schema');
  const scores = [];
  $('.team-name').each((_, node) => {
    const nameNode = $(node).clone();nameNode.children().remove();
    const short = clean(nameNode.text());
    const team = [seed.team1, seed.team2].find(t => t && (t.short === short || t.name === short));
    if (!team) return;
    $(node).siblings('.team-score').find('.runs').each((_, n) => {
      const row = $(n).clone();row.find('.over-text').remove();
      const raw = clean(row.text());
      if (!/^\d+(?:[-/]\d+)?d?$/.test(raw)) return;
      scores.push({team: team.name, score: raw.replace('-', '/'), overs: clean($(n).find('.over-text').text()), declared: /d$/i.test(raw)});
    });
  });
  let commentary = (Array.isArray(blog.liveBlogUpdate) ? blog.liveBlogUpdate : []).flatMap((item, index) => {
    const text = plain(item.articleBody || item.headline);
    const match = /^(\d+)\.([0-6])\s+(.+)$/.exec(text);
    if (!match) return [];
    return [{id: `crex:${seed.matchId}:${item.datePublished || index}:${match[1]}.${match[2]}`, inningsId: null, over: Number(match[1]), ball: Number(match[2]), text: match[3], event: /\b(?:OUT|WICKET)\b/i.test(match[3]) ? 'wicket' : /\bSIX\b/.test(match[3]) ? 'six' : /\bFOUR\b/.test(match[3]) ? 'four' : 'normal', runs: null}];
  });
  const feeds = state['https://content.crickapi.com/commentary/v1/getBallFeeds'];
  if (Array.isArray(feeds)) commentary = feeds.flatMap(item => {
    if (item.type !== 'b' || item.mfkey !== seed.matchId) return [];
    const ball = /^(\d+)\.([0-6])$/.exec(String(item.o));
    if (!ball) return [];
    const outcome = String(item.b ?? '');
    const event = /^w$/i.test(outcome) ? 'wicket' : outcome === '6' ? 'six' : outcome === '4' ? 'four' : 'normal';
    return [{id: `crex:${seed.matchId}:${item.ball_db_id || item.id}`, inningsId: Number.isInteger(item.inning) ? item.inning + 1 : null, over: Number(ball[1]), ball: Number(ball[2]), text: plain([item.c1, item.c2].filter(Boolean).join('. ')), runs: /^\d+$/.test(outcome) ? Number(outcome) : null, event, wicket: event === 'wicket', score: clean(item.s)}];
  });
  const mapping = state['https://oc.crickapi.com/mapping/getHomeMapDataliveparsing'];
  const series = mapping?.s?.find(s => s.f_key === meta?.sf);
  const detail = {...seed, series: series ? {id: series.f_key, name: series.n} : seed.series, scores: scores.length ? scores : seed.scores, venue: {...seed.venue, ground: clean(meta?.v || event.location?.name) || seed.venue?.ground}, format: clean(state['https://api.goscorer.com/api/v3/getSV3']?.mt) || seed.format || '', startDate: Number.isFinite(Date.parse(event.startDate)) ? Date.parse(event.startDate) : seed.startDate};
  return {detail, commentary, state};
}

export async function getCrexMatchBundle(id) {
  if (!/^[a-z0-9]{1,12}$/i.test(id)) throw new UpstreamError('Invalid CREX match id', {status: 400});
  return cached(`crex:detail:${id}`, 10, async () => {
    const inventory = await getCrexMatches();
    const seed = inventory.data.find(m => m.matchId === id);
    if (!seed) throw new UpstreamError('CREX match not found in current schedule', {status: 404});
    // Only follow a provider-published, exact-ID schedule link. Never accept a user URL.
    const u = new URL(seed.upstream);
    if (u.origin !== 'https://crex.com' || !u.pathname.endsWith(`match-updates-${id}`)) throw new UpstreamError('Invalid CREX match link', {status: 502});
    const {text} = await fetchText(u.href, {retries: 0, timeoutMs: 8000});
    return {data: parseCrexLivePage(text, seed), meta: {source: 'live', upstream: u.href, fetchedAt: new Date().toISOString(), coverage: 'Public CREX match page; commentary is the currently published window, not a full innings archive.'}};
  });
}

const numeric = value => /^\d+(?:\.\d+)?$/.test(clean(value)) ? Number(value) : null;
const playerId = href => href?.match(/^\/player\/[a-z0-9-]+-([a-z0-9]+)$/i)?.[1] || null;

/** Read the provider-rendered selected innings, not undocumented packed fields. */
export function parseCrexScorecard(html, seed) {
  const $ = load(html);
  const canonical = $('link[rel="canonical"]').attr('href') || '';
  if (!canonical.includes(`match-updates-${seed.matchId}/match-scorecard`)) throw new UpstreamError('CREX scorecard identity mismatch', {status: 502});
  const state = readCrexState($);
  if (state[`match-${seed.matchId}`]?.fkey !== seed.matchId) throw new UpstreamError('CREX scorecard transfer identity missing', {status: 502});
  const short = clean($('.team-flag h2').first().text());
  const team = [seed.team1, seed.team2].find(t => t && (t.short === short || t.name === short));
  if (!team) throw new UpstreamError('CREX scorecard team identity missing', {status: 502});
  const current = state['https://api.goscorer.com/api/v3/getSV3'] || {};
  const side = [1, 2].find(n => current[`team${n}short`] === short || current[`team${n}_f_n`] === team.name);
  const innings = {inningsId: null, team: team.name, teamId: team.id || null, score: side ? clean(current[`score${side}`]).replace('-', '/') : '', overs: side ? clean(current[`over${side}`]) : '', declared: false, batsmen: [], bowlers: [], extras: null, fallOfWickets: null, partnerships: null};
  $('table').each((_, node) => {
    const table = $(node);
    const headers = table.find('thead th').map((_, n) => clean($(n).text())).get().join('|');
    table.find('tbody tr').each((index, row) => {
      const cells = $(row).children('td');
      const a = cells.first().find('a[href^="/player/"]').first();
      if (!a.length) return;
      const name = clean(a.text());const id = playerId(a.attr('href'));
      const value = n => clean(cells.eq(n).text());
      if (headers === 'Batter|R|B|4s|6s|SR') {
        const dismissal = clean(cells.first().find('.decision').text());
        innings.batsmen.push({id, name, position: index + 1, runs: numeric(value(1)), balls: numeric(value(2)), fours: numeric(value(3)), sixes: numeric(value(4)), strikeRate: numeric(value(5)), dismissal: dismissal || null, isBatting: /^batting$/i.test(dismissal)});
      } else if (headers === 'Bowler|O|M|R|W|ER') {
        innings.bowlers.push({id, name, overs: value(1), maidens: numeric(value(2)), runs: numeric(value(3)), wickets: numeric(value(4)), economy: numeric(value(5))});
      } else if (headers === 'Batter|Score|Overs') {
        innings.fallOfWickets ??= [];
        const score = /^(\d+)[-/](\d+)$/.exec(value(1));
        if (score) innings.fallOfWickets.push({batsman: {id, name}, wicketNumber: Number(score[2]), runs: Number(score[1]), overs: value(2)});
      }
    });
  });
  const extrasText = clean($('.c-rate-or-extras').text());
  const extras = /(\d+)\s*\(\s*b\s+(\d+),\s*lb\s+(\d+),\s*w\s+(\d+),\s*nb\s+(\d+),\s*p\s+(\d+)\)/i.exec(extrasText);
  if (extras) innings.extras = {total: +extras[1], byes: +extras[2], legByes: +extras[3], wides: +extras[4], noBalls: +extras[5], penalties: +extras[6]};
  const meta = state[`match-${seed.matchId}`];
  const teamKey = [meta.team1, meta.team2].find(t => t?.name === team.name)?.fkey;
  const packed = state['https://api.goscorer.com/api/v3/getSC4'];
  const packedInnings = Array.isArray(packed) ? packed.filter(i => i.c === teamKey) : [];
  const names = new Map(Object.entries(state).filter(([key]) => key.startsWith('https://oc.crickapi.com/mapping/getHomeMapData')).flatMap(([,value]) => (value?.p || []).map(p => [p.f_key, p.n])));
  // These eight fields are visible in the published partnership cards too:
  // batter1, runs1, balls1, batter2, runs2, balls2, total runs, total balls.
  if (packedInnings.length === 1 && Array.isArray(packedInnings[0].p)) {
    innings.partnerships = packedInnings[0].p.flatMap(raw => {
      const fields = String(raw).split('.');
      if (fields.length !== 8 || !names.has(fields[0]) || !names.has(fields[3]) || ![1,2,4,5,6,7].every(n => numeric(fields[n]) !== null)) return [];
      return [{runs: Number(fields[6]), batsmen: [{id: fields[0], name: names.get(fields[0]), runs: Number(fields[1]), balls: Number(fields[2])}, {id: fields[3], name: names.get(fields[3]), runs: Number(fields[4]), balls: Number(fields[5])}]}];
    });
  }
  if (!innings.batsmen.length && !innings.bowlers.length) throw new UpstreamError('CREX scorecard tables not published or markup changed', {status: 502});
  return {matchId: seed.matchId, innings: [innings], coverage: 'Published selected-innings batting and bowling tables. Other innings may not be included by CREX server rendering.', warnings: []};
}

export async function getCrexScorecard(id) {
  return cached(`crex:scorecard:${id}`, 10, async () => {
    const bundle = await getCrexMatchBundle(id);
    const upstream = bundle.data.detail.upstream + '/match-scorecard';
    const {text} = await fetchText(upstream, {retries: 0, timeoutMs: 8000});
    return {data: parseCrexScorecard(text, bundle.data.detail), meta: {source: 'live', upstream, fetchedAt: new Date().toISOString()}};
  });
}
