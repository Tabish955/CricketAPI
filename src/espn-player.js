import { cricinfoImage, parseCricinfoProfile } from './cricinfo-pages.js';
import { inspectPortrait, verifiedPlayerPortrait, verifiedCricbuzzPortrait } from './player-portrait.js';
import { playerRole } from './espn-detail.js';
import { DATA_MODE, TTL, CRICBUZZ_HTML_HEADERS } from './config.js';
import { fetchJson, fetchText, UpstreamError } from './http.js';
import { cached } from './cache.js';
import { resolveFixture } from './fixtures.js';
import { parseProfileHtml } from './providers.js';
import { playerProfileLinks } from './player-profile-links.js';
import { discoverCricbuzzProfile, normalizedPlayerName } from './player-discovery.js';

const clean = (v) => typeof v === 'string' && v.trim() ? v.trim() : null;
const sameName = (a, b) => !!normalizedPlayerName(a) && normalizedPlayerName(a) === normalizedPlayerName(b);
const pad = (v) => String(v).padStart(2, '0');
export function espnBirthDate(v) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v || '');
  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : null;
}
export function cricbuzzBirthDate(v) {
  const m = /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\b/i.exec(v || '');
  if (!m) return null;
  const month = ['january','february','march','april','may','june','july','august','september','october','november','december'].indexOf(m[1].toLowerCase()) + 1;
  return `${m[3]}-${pad(month)}-${pad(m[2])}`;
}

export function normalizeEspnPlayer(raw, id) {
  const a = raw?.athlete;
  // Ignore switcher athletes and never accept a different identity/sport.
  if (!a || String(a.id) !== String(id) || a.type !== 'cricket' || !clean(a.displayName)) {
    throw new UpstreamError('upstream player identity could not be verified', { status: 502 });
  }
  const style = (v) => Array.isArray(v) ? v.map((s) => clean(s.description)).filter(Boolean).join(', ') || null : null;
  return {
    provider: 'espn', playerId: String(id), found: true,
    name: clean(a.displayName), shortName: clean(a.shortName),
    personalInfo: { born: clean(a.displayDOB), birthDate: espnBirthDate(a.displayDOB),
      role: playerRole(a.position?.name), battingStyle: style(a.batStyle), bowlingStyle: style(a.bowlStyle) },
    // Team is provider-published membership, not inferred nationality.
    team: a.team?.id ? { id: String(a.team.id), name: clean(a.team.displayName) } : null,
    imageUrl: null, biography: null, biographySourceUrl: null, biographyProvider: null,
    teams: [], teamsCoverage: 'Membership history not supplied; no current/former status is inferred.', careerStats: { batting: null, bowling: null },
    profileUrl: `https://www.cricinfo.com/ci/content/player/${id}.html`,
    careerSourceUrl: null, careerProvider: null, careerPlayerId: null,
    careerUpdatedAt: null,
    careerCoverage: 'No identity-verified career profile is available from the provider for this player.',
  };
}

export function attachReviewedCareer(player, cb, link) {
  const allowed = (name) => link.names.some((n) => sameName(name, n));
  if (!allowed(player.name) && !allowed(player.shortName)) return false;
  if (!cb.found || String(cb.playerId) !== link.cricbuzzId || cb.publishedPlayerId !== link.cricbuzzId || !allowed(cb.name)
      || player.personalInfo.birthDate !== link.born || cricbuzzBirthDate(cb.personalInfo?.born) !== link.born) return false;
  // Fill only missing personal fields from this independently verified identity.
  for (const key of ['role', 'battingStyle', 'bowlingStyle']) {
    if (!player.personalInfo[key] && clean(cb.personalInfo?.[key])) player.personalInfo[key] = clean(cb.personalInfo[key]);
  }
  player.biography = cb.biography;
  if (Array.isArray(cb.teams)) {
    player.teams = cb.teams.map(name => ({ provider: 'cb', id: null, name, status: 'unspecified', sourceUrl: link.url }));
    if (player.teams.length) player.teamsCoverage = 'Teams listed on the verified Cricbuzz profile; current/former status and dates are not supplied.';
  }
  player.careerStats = cb.careerStats;
  player.careerSourceUrl = link.url;
  player.careerProvider = 'cricbuzz';
  player.careerPlayerId = link.cricbuzzId;
  player.careerCoverage = 'Provider-published career coverage; totals may lag recent matches. Retrieval time is not the statistics update date.';
  return true;
}

// Share athlete metadata across lightweight portraits and full career requests.
async function readAthleteMetadata(url) {
  const r=await cached(`espn:athlete:${url}`, 3600, async()=>({data:(await fetchJson(url,{retries:0,timeoutMs:6000})).json,meta:{}}));
  return r.data;
}
export async function loadEspnPlayerSummary(id, {readAthlete=readAthleteMetadata,readPortrait}={}) {
  const url=`https://site.web.api.espn.com/apis/common/v3/sports/cricket/200/athletes/${id}`;
  const raw=await readAthlete(url);
  const player=normalizeEspnPlayer(raw,id);
  player.imageUrl=await verifiedPlayerPortrait(raw,id,readPortrait).catch(()=>null);
  return {data:player,meta:{source:'live',upstream:url,fetchedAt:new Date().toISOString(),cached:false}};
}
export async function getEspnPlayerSummary(id) {
  if (!/^[1-9]\d{0,11}$/.test(id)) throw new UpstreamError('invalid ESPN player ID',{status:400});
  if(DATA_MODE==='fixtures')return getEspnPlayer(id);
  return cached(`espn:player-summary:${id}`,300,()=>loadEspnPlayerSummary(id));
}

/** Injectable reads let tests verify failure behavior without hitting live sources. */
export async function loadEspnPlayer(id, { readAthlete, readCareer, searchPlayers, readPortrait, readCricinfo } = {}) {
  const url = `https://site.web.api.espn.com/apis/common/v3/sports/cricket/200/athletes/${id}`;
  const raw = await (readAthlete ? readAthlete(url) : readAthleteMetadata(url));
  const player = normalizeEspnPlayer(raw, id);
  // Portrait failure is independent of personal details and career coverage.
  // Injectable validation keeps offline tests off the network.
  const portrait = verifiedPlayerPortrait(raw, id, readPortrait).catch(() => null);
  // Independent failure boundaries: page outages never hide the athlete response.
  const page = (async () => {
    try {
      // Offline injected reads never silently trigger a real network read.
      const html = readCricinfo ? await readCricinfo(player.profileUrl) : readAthlete ? null
        : (await fetchText(player.profileUrl, { retries: 0, timeoutMs: 8000 })).text;
      return html ? parseCricinfoProfile(html, player) : null;
    } catch { return null; }
  })();
  let fallbackPortrait = null;
  try {
    // Reviewed entries are a fast path, not an eligibility list. Every other
    // player uses bounded exact-name/DOB discovery with independent revalidation.
    let link = playerProfileLinks[id];
    if (!link) {
      const discovery = await discoverCricbuzzProfile(player, searchPlayers);
      link = discovery.link;
      if (!link) {
        const reasons = {
          identity_unavailable: 'Career lookup requires a published full birth date and name; personal details remain available.',
          ambiguous: 'Multiple career identities match; no career data has been imported.',
          no_match: 'No matching career profile was found at the provider; personal details remain available.',
        };
        player.careerCoverage = reasons[discovery.status];
      }
    }
    if (link) {
      const cb = readCareer ? await readCareer(link) : parseProfileHtml((await fetchText(link.url, { retries: 0, timeoutMs: 8000, headers: CRICBUZZ_HTML_HEADERS })).text, link.cricbuzzId);
      if (!attachReviewedCareer(player, cb, link)) player.careerCoverage = 'Career profile identity checks did not pass; no career data has been imported.';
      else if (!await portrait) fallbackPortrait = await verifiedCricbuzzPortrait(cb, link.cricbuzzId, readPortrait);
    }
  } catch {
    // Search/profile outages must not hide the valid ESPN personal profile.
    player.careerCoverage = 'The career provider is temporarily unavailable. Personal details are from ESPN.';
  }
  if (player.biography) {
    player.biographySourceUrl = player.careerSourceUrl;
    player.biographyProvider = 'cricbuzz';
  }
  const ci = await page;
  if (ci) {
    if (ci.biography) {
      player.biography = ci.biography;
      player.biographySourceUrl = ci.sourceUrl;
      player.biographyProvider = 'cricinfo';
    }
    if (ci.teams.length) player.teams = ci.teams;
    if (ci.teams.length) player.teamsCoverage = 'Teams listed on the Cricinfo profile; current/former status and dates are not supplied.';
  }
  let pagePortrait = null;
  if (!await portrait && ci?.portraitCandidate && cricinfoImage(ci.portraitCandidate)) {
    try {
      const evidence = await (readPortrait || inspectPortrait)(ci.portraitCandidate);
      if (evidence.valid) pagePortrait = ci.portraitCandidate;
    } catch { /* An image outage must not hide the profile or verified fallback. */ }
  }
  player.imageUrl = await portrait || pagePortrait || fallbackPortrait;
  return { data: player, meta: { source: 'live', upstream: url, fetchedAt: new Date().toISOString(), cached: false } };
}

export async function getEspnPlayer(id) {
  if (!/^[1-9]\d{0,11}$/.test(id)) throw new UpstreamError('invalid ESPN player ID', { status: 400 });
  if (DATA_MODE === 'fixtures') {
    const fx = resolveFixture('espn.player', id);
    if (!fx) { const e = new UpstreamError('no fixture recorded for espn.player', { status: 404 }); e.code = 'NO_FIXTURE'; throw e; }
    const data = normalizeEspnPlayer(fx.data, id);
    data.careerCoverage = 'This offline fixture records personal details only; no career data is substituted.';
    return { data, meta: { source: 'fixture', fixtureFile: fx.file, cached: false } };
  }
  return cached(`espn:player:${id}`, Math.min(TTL.playerProfile, 3600), () => loadEspnPlayer(id));
}
