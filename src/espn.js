import { currentBattingTeamId } from './batting-side.js';
import { overObservations } from './over-observations.js';
import { oversPageUrl, parseOversComparison } from './cricinfo-pages.js';
import { teamAssets } from './team-assets.js';
import { normalizeEspnDetail, confirmedXI, playerRole } from './espn-detail.js';
// Public ESPN endpoints observed in scoreboard/header, league scoreboard,
// summary and standings responses. Recordings are for explicit offline tests only.
import { DATA_MODE, TTL } from './config.js';
import { fetchText, fetchJson, UpstreamError } from './http.js';
import { cached } from './cache.js';
import { resolveFixture } from './fixtures.js';

const SITE = 'https://site.api.espn.com';
const WEB = 'https://site.web.api.espn.com';
const HEADER = `${SITE}/apis/personalized/v2/scoreboard/header?sport=cricket&region=us&lang=en&tz=UTC`;
const headers = { Accept: 'application/json', 'User-Agent': 'CricketAPI educational research' };
const text = (v) => v == null ? '' : String(v);
const timestamp = (v) => v ? Date.parse(v) || null : null;
const kinds = { in: 'live', post: 'recent', pre: 'upcoming' };

export function normalizeEspnEvent(event, league = {}) {
  const comp = event.competitions?.[0] || event;
  const status = comp.status?.type ? comp.status : event.fullStatus || event.status || {};
  const state = status.type?.state || (typeof event.status === 'string' ? event.status : '');
  const competitors = comp.competitors || [];
  const team = (c = {}) => {
    const t = c.team || c;
    return teamAssets({ id: text(t.id), name: text(t.displayName || t.name), short: text(t.abbreviation || t.name), imageUrl: t.logo || t.logos?.[0]?.href || null });
  };
  const team1 = team(competitors[0]);
  const team2 = team(competitors[1]);
  const scores = competitors.flatMap((c) => (c.linescores || [])
    // Non-batting mirrors have the opponent's overs and fictitious zero runs.
    .filter((i) => i.isBatting !== false && i.runs != null)
    .map((i) => {
      // A current competitor score is a complete published chase snapshot.
      // Linescores can lag it by a ball; use score/overs/target atomically rather
      // than dropping RRR or joining a new target to an old innings total.
      const ctx = /^(\d+)\/(\d+)\s*\((\d+(?:\.[0-6])?)\/(\d+) ov, target (\d+)\)$/.exec(c.score || '');
      const current = ctx && (i.isCurrent === 1 || i.isCurrent === true)
        && Number(i.period) === Math.max(...(c.linescores || []).map(l=>Number(l.period)||0))
        && Number(ctx[2]) <= 10 && Number(ctx[4]) > 0;
      return { inningsId: i.period, teamId: team(c).id || null, team: team(c).short,
        score: current ? `${ctx[1]}/${ctx[2]}` : `${i.runs}/${i.wickets ?? 0}`,
        overs: current ? ctx[3] : text(i.overs), declared: /declared/i.test(i.description || ''),
        target: current ? Number(ctx[5]) : null, ballLimit: current ? Number(ctx[4]) * 6 : null };
    }));
  if (!scores.length) for (const c of competitors) if (c.score) scores.push({ teamId: team(c).id || null, team: team(c).short, score: text(c.score), overs: '' });
  const activeSides = competitors.filter(c => (c.linescores || []).some(i => i.isBatting === true && (i.isCurrent === 1 || i.isCurrent === true)));
  const battingTeamId = currentBattingTeamId(activeSides.length === 1 ? team(activeSides[0]).id : null, [team1,team2], state === 'in', `${status.type?.description || ''} ${status.summary || ''}`);
  const venue = comp.venue || event.venue || {};
  const leagueId = text(league.id || event.league?.id || event.links?.map((l) => l.href?.match(/series\/(\d+)/)?.[1]).find(Boolean));
  return {
    matchId: text(event.id), teams: `${team1.short} vs ${team2.short}`, team1, team2,
    series: { id: leagueId, name: text(league.name || event.league?.name) },
    category: kinds[state] || 'unknown', live: state === 'in', state,
    status: text(status.summary || status.longSummary || status.type?.detail || event.summary),
    stateTitle: text(status.type?.description), format: text(event.class?.generalClassCard),
    startDate: timestamp(event.date || event.startDate), endDate: timestamp(event.endDate),
    venue: { ground: text(venue.fullName || event.location), city: text(venue.address?.city), country: text(venue.address?.country), capacity: venue.capacity ?? null },
    battingTeamId,
    scores: scores.sort((a,b) => (a.inningsId || 0) - (b.inningsId || 0)),
    playerOfTheMatch: (status.featuredAthletes || []).filter((a) => a.abbreviation === 'POTM').map((a) => a.athlete?.displayName || a.athlete?.name),
    matchAwards: (status.featuredAthletes || []).filter(a => a.abbreviation === 'POTM').map(a => ({ playerId: a.athlete?.id ? String(a.athlete.id) : null, name: text(a.athlete?.displayName || a.athlete?.name) })).filter(a => a.name),
    upstream: event.links?.find((l) => l.rel?.includes('summary'))?.href || event.link || '',
    source: 'espn-site',
  };
}

export function normalizeEspnScoreboard(raw) {
  return (raw.events || []).map((e) => normalizeEspnEvent(e, raw.leagues?.[0]));
}

async function request(op, id, url, normalize, ttl = TTL.live) {
  if (DATA_MODE === 'fixtures') {
    const fx = resolveFixture(op, id);
    if (!fx) { const err = new UpstreamError(`no fixture recorded for ${op}`, { status: 404 }); err.code = 'NO_FIXTURE'; throw err; }
    return { data: normalize(fx.data), meta: { source: 'fixture', fixtureFile: fx.file, cached: false } };
  }
  // Normalized responses depend on the operation (live/recent/upcoming share
  // the same header URL). Never reuse a category-filtered result for another.
  return cached(`${op}:${id ?? ''}:${url}`, ttl, async () => {
    const { json } = await fetchJson(url, { headers, retries: 0 });
    return { data: normalize(json), meta: { source: 'live', upstream: url, fetchedAt: new Date().toISOString(), cached: false } };
  });
}

export async function fetchEspnHeader(kind) {
  return request(`espn.${kind}`, undefined, HEADER, (raw) => {
    const matches = raw.sports ? raw.sports.flatMap((s) => (s.leagues || []).flatMap((l) => (l.events || []).map((e) => normalizeEspnEvent(e,l)))) : normalizeEspnScoreboard(raw);
    return matches.filter((m) => !kind || m.category === kind);
  });
}
export const getEspnMatches = fetchEspnHeader;
export function getEspnSeries(league, date) {
  return request('espn.series', league, `${SITE}/apis/site/v2/sports/cricket/${league}/scoreboard${date ? `?dates=${encodeURIComponent(date)}` : ''}`, normalizeEspnScoreboard, TTL.liveScore);
}
export async function getEspnMatch(league, id, date, squads = false, reads = {}) {
  if (squads) return getEspnRosters(league, id);
  // A scoreboard outage must not prevent an identity-checked exact-event
  // summary from serving historical match detail and scorecards.
  let result;
  try { result = await (reads.series || getEspnSeries)(league, date); }
  catch (err) {
    if (!(err instanceof UpstreamError)) throw err;
    result = { data: [], meta: { source: 'unavailable', error: err.message } };
  }
  let match = result.data.find((m) => m.matchId === id);
  const summaryUrl = `${WEB}/apis/site/v2/sports/cricket/${league}/summary?event=${id}&lang=en&region=in`;
  let summaryResult;
  async function summary() {
    if (!summaryResult && reads.summary) {
      summaryResult = await reads.summary(league, id);
      if (text(summaryResult.data?.header?.id) !== text(id)) throw new UpstreamError('ESPN summary event identity mismatch');
    }
    if (!summaryResult) summaryResult = await request('espn.detail', id, summaryUrl, raw => {
      if (text(raw.header?.id) !== text(id)) throw new UpstreamError('ESPN summary event identity mismatch');
      return raw;
    }, TTL.liveScore);
    return summaryResult;
  }
  // Historical events can disappear from a date-filtered scoreboard while the
  // exact-event summary remains published. Never substitute a different event.
  if (!match) {
    try {
      const s = await summary();
      const h = s.data.header;
      match = normalizeEspnEvent({ ...h, date: h.date || h.competitions?.[0]?.date,
        venue: s.data.gameInfo?.venue }, { id: league });
      if (!match.team1.id || !match.team2.id) match = null;
      else result = { ...result, meta: { ...s.meta, scoreboard: result.meta } };
    } catch (err) { if (!(err instanceof UpstreamError)) throw err; }
    if (!match) throw new UpstreamError('match not found in league scoreboard or identity-checked summary; supply date=YYYYMMDD for historical matches', { status: 404 });
  }
  let details = { toss: null, officials: null, pitch: null };
  let publishedVenue = null;
  let detailMeta;
  try {
    const s = await summary();
    details = normalizeEspnDetail(s.data, [match.team1, match.team2]);
    const v=s.data.gameInfo?.venue;
    if(v) publishedVenue={ground:text(v.fullName),city:text(v.address?.city),country:text(v.address?.country),capacity:v.capacity ?? null};
    detailMeta = s.meta;
  } catch (err) {
    if (!(err instanceof UpstreamError)) throw err;
    detailMeta = { source: 'unavailable', error: err.message };
  }
  return { data: { ...match, ...details, venue: { ...match.venue, ...(publishedVenue ? Object.fromEntries(Object.entries(publishedVenue).filter(([,v])=>v!=null && v!=='')) : {}) } }, meta: { ...result.meta, detail: detailMeta } };
}
export function normalizeEspnStandings(raw, league) {
  const groups = [];
  function visit(node) {
    if (Array.isArray(node.standings?.entries)) groups.push({
      id: text(node.id), name: text(node.name || node.standings.displayName),
      season: node.standings.season ?? null,
      entries: node.standings.entries.map((e) => ({
        team: teamAssets({ id: text(e.team?.id), name: text(e.team?.displayName), short: text(e.team?.abbreviation), imageUrl: e.team?.logos?.[0]?.href || null }),
        stats: Object.fromEntries((e.stats || []).filter((s) => s.value != null && s.value !== '').map((s) => [s.name, s.value])),
        displayStats: Object.fromEntries((e.stats || []).filter((s) => s.displayValue != null).map((s) => [s.name, s.displayValue])),
      })),
    });
    for (const child of node.children || []) visit(child);
  }
  visit(raw);
  return { leagueId: league, name: text(raw.name), season: raw.season || null, groups };
}
export function getEspnStandings(league, season = null) {
  return request('espn.standings', league, `${SITE}/apis/v2/sports/cricket/${league}/standings${season ? `?season=${season}` : ''}`,
    (raw) => {
      const published = raw.season?.year ?? raw.season;
      if (season && String(published) !== String(season)) throw new UpstreamError('Requested season was not confirmed by the standings source', {status:404});
      return normalizeEspnStandings(raw, league);
    }, TTL.pointsTable);
}

const numberOrNull = (v) => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);

/** Observed summary.header.competitions[].competitors[].linescores[] fields.
 * Never infer missing sections from a partial commentary page or bowling sums.
 */
export function normalizeEspnInningsDetails(raw) {
  return (raw.header?.competitions || []).flatMap((c) => (c.competitors || []).flatMap((side) =>
    (side.linescores || []).filter((line) => line.isBatting === true).map((line) => {
      const stats = Object.fromEntries((line.statistics?.categories || []).flatMap((c) => c.stats || []).map((s) => [s.name, s.value]));
      const extras = { total: numberOrNull(stats.extras), byes: numberOrNull(stats.byes),
        legByes: numberOrNull(stats.legbyes), wides: numberOrNull(stats.wides),
        noBalls: numberOrNull(stats.noballs), penalties: numberOrNull(stats.penalties) };
      const endpoint = (v) => v ? { overs: text(v.overs), runs: numberOrNull(v.runs), wickets: numberOrNull(v.wickets) } : null;
      return { inningsId: Number(line.period), teamId: text(side.team?.id || side.id),
        extras: Object.values(extras).some((v) => v !== null) ? extras : null,
        fallOfWickets: Array.isArray(line.fow) ? line.fow.map((w) => ({
          wicketNumber: numberOrNull(w.wicketNumber), overs: text(w.wicketOver),
          runs: numberOrNull(w.runs), type: text(w.fowType),
          batsman: { id: text(w.athlete?.id), name: text(w.athlete?.displayName || w.athlete?.name) },
          batsmanRuns: numberOrNull(w.runsScored), ballsFaced: numberOrNull(w.ballsFaced),
        })) : null,
        partnerships: Array.isArray(line.partnerships) ? line.partnerships.map((p) => ({
          wicketNumber: numberOrNull(p.wicketNumber), type: text(p.fowType),
          runs: numberOrNull(p.runs), overs: text(p.overs), runRate: numberOrNull(p.runRate),
          start: endpoint(p.start), end: endpoint(p.end),
          batsmen: (p.batsmen || []).map((b) => ({ id: text(b.athlete?.id), name: text(b.athlete?.displayName || b.athlete?.name), runs: numberOrNull(b.runs), balls: numberOrNull(b.balls) })),
        })) : null,
      };
    })));
}

/** Match-specific statistics live on roster[].linescores[], not career totals.
 * Ignore nested per-over linescores: the parent already contains innings totals.
 */
export function normalizeEspnPlayerInnings(rosters = []) {
  const innings = new Map();
  for (const side of rosters) for (const player of side.roster || []) {
    for (const line of player.linescores || []) {
      const stats = Object.fromEntries((line.statistics?.categories || [])
        .flatMap((c) => c.stats || []).map((s) => [s.name, s.value]));
      const period = Number(stats.inningsNumber || line.period);
      if (!period || (!stats.batted && !stats.inningsBowled)) continue;
      if (!innings.has(period)) innings.set(period, { inningsId: period, batsmen: [], bowlers: [] });
      const inn = innings.get(period);
      const athlete = player.athlete || {};
      const base = { id: text(athlete.id), name: text(athlete.displayName || athlete.name), teamId: text(side.team?.id) };
      if (Number(stats.batted) > 0) {
        inn.team = text(side.team?.abbreviation || side.team?.displayName);
        inn.batsmen.push({ ...base, position: stats.battingPosition ?? null,
          runs: stats.runs ?? null, balls: stats.ballsFaced ?? null,
          fours: stats.fours ?? null, sixes: stats.sixes ?? null, strikeRate: stats.strikeRate ?? null,
          dismissal: line.statistics?.batting?.outDetails?.shortText || (Number(stats.notouts) > 0 ? 'not out' : ''),
          isBatting: !!line.statistics?.batting?.active,
        });
      }
      if (Number(stats.inningsBowled) > 0) inn.bowlers.push({ ...base,
        overs: text(stats.overs), maidens: stats.maidens ?? null, runs: stats.conceded ?? null,
        wickets: stats.wickets ?? null, economy: stats.economyRate ?? null,
        wides: stats.wides ?? null, noBalls: stats.noballs ?? null,
      });
    }
  }
  return [...innings.values()].sort((a,b) => a.inningsId - b.inningsId)
    .map((i) => ({ ...i, batsmen: i.batsmen.sort((a,b) => (a.position ?? 100) - (b.position ?? 100)) }));
}

export function mergeEspnScorecardInnings(totals, rows, sections) {
  // Summary player rows can outlive scoreboard innings totals. Preserve their
  // periods without inventing a score or treating missing totals as 0/0.
  const periods = [...new Set([...totals, ...rows, ...sections].map((i) => i.inningsId))];
  return periods.sort((a, b) => a - b).map((period) => {
    const row = rows.find((i) => i.inningsId === period);
    return { ...(row || {}), ...(totals.find((i) => i.inningsId === period) || { inningsId: period }),
      ...(sections.find((i) => i.inningsId === period) || { extras: null, fallOfWickets: null, partnerships: null }),
      batsmen: row?.batsmen || [], bowlers: row?.bowlers || [] };
  });
}

export async function getEspnScorecard(league, id, date) {
  // Summary and scoreboard have independent coverage. Preserve totals if the
  // summary fails, while explicitly reporting the unavailable player statistics.
  const detail = await getEspnMatch(league, id, date);
  let summary;
  try { summary = await getEspnRosters(league, id, true); }
  catch (err) {
    return { data: { matchId: id, innings: detail.data.scores.map((i) => ({ ...i, extras: null, fallOfWickets: null, partnerships: null })), coverage: 'innings totals only', warnings: [err.message] }, meta: detail.meta };
  }
  const rows = normalizeEspnPlayerInnings(summary.data.teams);
  const totals = detail.data.scores;
  const sections = summary.data.inningsDetails || [];
  const innings = mergeEspnScorecardInnings(totals, rows, sections);
  return { data: { matchId: id, innings,
    coverage: rows.length ? 'innings totals and available player statistics' : 'innings totals only',
  }, meta: { ...detail.meta, playerStatistics: summary.meta } };
}

export function normalizeEspnCommentary(raw) {
  if (!raw.commentary || !Array.isArray(raw.commentary.items)) throw new UpstreamError('ESPN commentary payload missing');
  const c = raw.commentary;
  return {
    page: c.pageIndex, pageSize: c.pageSize, pageCount: c.pageCount, total: c.count,
    commentary: c.items.map((p) => ({
      id: text(p.id), inningsId: p.innings?.number ?? p.period ?? null,
      over: p.over?.actual ?? p.over?.overs ?? null, ball: p.over?.ball ?? null,
      event: text(p.playType?.description), text: text(p.text || p.shortText),
      runs: p.scoreValue ?? null, batsman: text(p.batsman?.athlete?.displayName),
      bowler: text(p.bowler?.athlete?.displayName),
      // In this feed totalRuns is the delivery contribution; runs is cumulative.
      score: p.innings?.runs != null ? `${p.innings.runs}/${p.innings.wickets ?? 0}` : null,
      wicket: !!p.dismissal?.dismissal,
    })),
  };
}
export function getEspnCommentary(league, id, page = 1) {
  return request('espn.commentary', id,
    `${WEB}/apis/site/v2/sports/cricket/${league}/playbyplay?event=${id}&page=${page}`,
    normalizeEspnCommentary, TTL.commentary);
}

export function normalizeEspnSquads(rosters = []) {
  return rosters.map((side) => ({
    teamId: text(side.team?.id), teamName: text(side.team?.displayName),
    isAnnounced: confirmedXI(side.roster || []),
    players: (side.roster || []).map((p) => ({
      id: text(p.athlete?.id), name: text(p.athlete?.displayName || p.athlete?.name),
      role: playerRole(p.position?.name ?? p.athlete?.position?.name),
      isCaptain: !!p.captain, isStarter: !!p.starter,
      battingStyle: text(p.athlete?.style?.find((s) => s.type === 'batting')?.description),
      bowlingStyle: text(p.athlete?.style?.find((s) => s.type === 'bowling')?.description),
    })),
  }));
}


function getEspnRosters(league, id, statistics = false) {
  // Playing squads change slowly; their embedded live stats do not. Keep
  // separate cache entries/TTLs so squads cannot freeze a live scorecard.
  return request(statistics ? 'espn.playerStats' : 'espn.squads', id,
    `${WEB}/apis/site/v2/sports/cricket/${league}/summary?event=${id}&lang=en&region=in`,
    (raw) => {
      if (!Array.isArray(raw.rosters) && !(statistics && raw.header?.competitions)) throw new UpstreamError('ESPN summary rosters missing');
      return { matchId: id, teams: raw.rosters || [], inningsDetails: statistics ? normalizeEspnInningsDetails(raw) : undefined };
    }, statistics ? TTL.liveScore : TTL.squads);
}

/** Fixed-origin public HTML, using only an exact-event link returned by ESPN. */
export async function getEspnAnalytics(league, id, date, reads = {}) {
  const match = await (reads.match || getEspnMatch)(league, id, date);
  const sourceUrl = oversPageUrl(match.data.upstream, id);
  const empty = { matchId: id, sourceUrl: null, innings: [], coverage: 'Over-by-over data unavailable from the published source.' };
  if (DATA_MODE === 'fixtures' && !reads.html && !reads.page) return { data: empty, meta: match.meta };
  if (sourceUrl) try {
    const html = reads.html ? await reads.html(sourceUrl) : (await fetchText(sourceUrl, { retries: 0, timeoutMs: 8000 })).text;
    const parsed = parseOversComparison(html, id);
    if (parsed?.innings.some(i => i.points.length)) return { data: parsed, meta: { ...match.meta, analyticsSource: sourceUrl } };
  } catch { /* Public HTML may refuse access. Use the public ESPN feed, not a bypass. */ }
  const endpoint = `${WEB}/apis/site/v2/sports/cricket/${league}/playbyplay?event=${id}&page=1`;
  const collect = async () => {
    const deadline = Date.now() + 35000;
    const readPage = reads.page || (async (page, period) => (await fetchJson(endpoint.replace(/page=1$/, `page=${page}`) + `&period=${period}`, { retries: 0, timeoutMs: Math.min(8000, Math.max(1,deadline-Date.now())) })).json);
    try {
      const periods = [...new Set((match.data.scores || []).map(s=>s.inningsId).filter(p=>Number.isInteger(p) && p > 0 && p <= 8))];
      if (!periods.length) periods.push(1);
      const pages = []; let unavailable = 0, totalPages = 0;
      const cap = Math.min(32, Math.floor(48/periods.length));
      for (const period of periods) {
        if (Date.now() >= deadline) { unavailable++; continue; }
        const first = await readPage(1,period).catch(()=>null);
        const pageCount = first?.commentary?.pageCount;
        if (!Number.isInteger(pageCount) || pageCount < 1) { unavailable++; continue; }
        totalPages += pageCount; pages.push(first);
        for (let start = 2; start <= Math.min(pageCount,cap) && Date.now() < deadline; start += 8) {
          const batch = Array.from({ length: Math.min(8, Math.min(pageCount,cap)-start+1) }, (_,i) => start+i);
          const results = await Promise.all(batch.map(page => readPage(page,period).catch(() => null)));
          unavailable += results.filter(p => !p).length; pages.push(...results.filter(Boolean));
        }
      }
      const innings = overObservations(pages, match.data);
      return { data: { matchId: id, sourceUrl: endpoint, innings,
        coverage: `Published completed-over snapshots from ESPN. ${pages.length}/${totalPages} commentary pages read across ${periods.length} innings; ${unavailable} unavailable. Gaps and in-progress overs are not invented.${totalPages > pages.length ? ' Bounded load or missing pages; coverage is partial.' : ''}` },
        meta: { ...match.meta, analyticsSource: endpoint } };
    } catch { return { data: empty, meta: { ...match.meta, analyticsSource: 'unavailable' } }; }
  };
  return reads.page ? collect() : cached(`espn:analytics:${league}:${id}`, 30, collect);
}
