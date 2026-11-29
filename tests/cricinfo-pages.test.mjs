import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCricinfoProfile, parseOversComparison, oversPageUrl } from '../src/cricinfo-pages.js';
import { loadEspnPlayer } from '../src/espn-player.js';
import { parseTeamLogo } from '../scripts/discover-team-logos.mjs';
const player = { playerId: '253802', name: 'Virat Kohli', shortName: 'Virat Kohli' };
// Synthetic markup exercises structures observed on the public pages; not a raw capture.
const profile = `<link rel="canonical" href="https://www.cricinfo.com/cricketers/virat-kohli-253802"><h1>Virat Kohli HOME</h1>
<img alt="Other Player" src="https://img1.hscicdn.com/image/upload/other.png">
<img alt="Virat Kohli" src="https://img1.hscicdn.com/image/upload/photo.png">
<a href="/team/delhi-1668" title="Virat Kohli's Delhi cricket team profile">Delhi</a>
<a href="/team/other-8">Other</a>
<h2>Virat Kohli player profile</h2><div><p>Provider biography.</p><p>Second paragraph.</p></div><h2>News</h2><p>Not biography</p>`;
test('profile needs canonical exact ID and main heading, not switcher IDs', () => {
  assert.equal(parseCricinfoProfile(profile, { ...player, playerId: '999' }), null);
  assert.equal(parseCricinfoProfile(profile, { ...player, name: 'Other', shortName: '' }), null);
  const parsed = parseCricinfoProfile(profile, player);
  assert.equal(parsed.biography, 'Provider biography.\n\nSecond paragraph.');
  assert.equal(parsed.teams.length, 1);
  assert.equal(parsed.teams[0].id, '1668');
  assert.equal(parsed.teams[0].status, 'unspecified');
  assert.equal(parsed.portraitCandidate, 'https://img1.hscicdn.com/image/upload/photo.png');
});
test('Cricinfo biography is independent of Cricbuzz availability and has its own provenance', async () => {
  const raw = JSON.parse(readFileSync(new URL('../fixtures/espn-player-253802.json', import.meta.url)));
  const response = await loadEspnPlayer('253802', {
    readAthlete: async () => raw, readCricinfo: async () => profile,
    readCareer: async () => { throw Error('down'); }, readPortrait: async () => ({ valid: false }),
  });
  assert.equal(response.data.biographyProvider, 'cricinfo');
  assert.equal(response.data.biography, 'Provider biography.\n\nSecond paragraph.');
  assert.equal(response.data.teams[0].name, 'Delhi');
  assert.equal(response.data.imageUrl, null);
});
const url = 'https://www.cricinfo.com/series/asia-cup-1562333/pakistan-a-vs-sri-lanka-a-final-1562356/match-overs-comparison';
const overs = `<link rel="canonical" href="${url}"><table><thead><tr><th>Ovs</th><th>Pakistan A</th><th>Sri Lanka A (yet to bat)</th></tr></thead><tbody>
<tr><td>1</td><td>4/0(4 runs, 0 wkt)</td><td></td></tr><tr><td>2</td><td>13/0(9 runs, 0 wkt)</td><td></td></tr>
<tr><td>3</td><td>13/1(0 runs, 1 wkt)</td><td></td></tr></tbody></table>`;
test('over table retains zero, separates innings, never fills absent overs', () => {
  const data = parseOversComparison(overs, '1562356');
  assert.equal(data.innings[0].points.length, 3);
  assert.equal(data.innings[0].points[2].overRuns, 0);
  assert.equal(data.innings[0].points[2].overWickets, 1);
  assert.equal(data.innings[0].points[1].legalBalls, 12);
  assert.equal(data.innings[1].points.length, 0);
  assert.equal(parseOversComparison(overs, '999'), null);
});
test('only exact observed match links can become over-comparison requests', () => {
  assert.equal(oversPageUrl(url.replace('match-overs-comparison','live-cricket-score'), '1562356'), url);
  for (const invalid of [url.replace('www.cricinfo.com','evil.test'), url.replace('1562356','999'), url+'?next=https://evil.test']) assert.equal(oversPageUrl(invalid,'1562356'), null);
});
test('explicit domestic crest is preferred to generic social banner with exact team identity', () => {
  const html = '<link rel="canonical" href="https://www.cricinfo.com/team/delhi-1668"><title>Delhi Cricket Team</title><meta property="og:image" content="https://img1.hscicdn.com/image/upload/banner.jpg"><img alt="Delhi logo" src="https://img1.hscicdn.com/image/upload/lsci/db/PICTURES/CMS/313300/313301.logo.png">';
  assert.match(parseTeamLogo(html,{ id:'1668',name:'Delhi' }).url,/313301.logo.png$/);
  assert.equal(parseTeamLogo(html,{ id:'1669',name:'Delhi' }),null);
  assert.equal(parseTeamLogo(html,{ id:'1668',name:'India' }),null);
});

import { overObservations } from '../src/over-observations.js';
import { getEspnAnalytics } from '../src/espn.js';
const observedMatch = { matchId: '1562356', upstream: '', team1: { id:'2938', name:'Pakistan A' }, team2:{ id:'3590',name:'Sri Lanka A' } };
const observation = (n, runs, contribution) => ({ team: {id:'2938'}, innings: {number:1,runs,wickets:0}, over: {number:n,complete:true,runs:contribution,wickets:0} });
test('ESPN completed-over snapshots do not require sums or contiguous commentary', () => {
  const result = overObservations([{ commentary: { items: [observation(1,4,4), observation(3,13,0), {...observation(4,14,1),over:{number:4,complete:false,runs:1,wickets:0}}] } }],observedMatch);
  assert.deepEqual(result[0].points.map(p=>p.legalBalls),[6,18]);
  assert.equal(result[0].points[1].overRuns,0);
});
test('analytics bounded feed fallback survives an unavailable page without inventing totals', async () => {
  const result = await getEspnAnalytics('1562333','1562356',null,{ match: async()=>({data:observedMatch,meta:{}}), page:async page=>{
    if(page===2) throw Error('outage');
    return {commentary:{pageCount:2,items:[observation(1,4,4)]}};
  } });
  assert.equal(result.data.innings[0].points[0].runs,4);
  assert.match(result.data.coverage,/1 unavailable/);
  assert.match(result.data.sourceUrl,/event=1562356/);
});
test('each known innings requests its own ESPN period, rather than repeating innings one', async () => {
  const requested=[];
  const result=await getEspnAnalytics('1562333','1562356',null,{ match:async()=>({data:{...observedMatch,scores:[{inningsId:2},{inningsId:1}]},meta:{}}),page:async(page,period)=>{
    requested.push(period);
    const p=observation(1,4,4);p.innings.number=period;p.team.id=period===2?'3590':'2938';
    return {commentary:{pageCount:1,items:[p]}};
  }});
  assert.deepEqual(requested,[2,1]);
  assert.deepEqual(result.data.innings.map(i=>i.team),['Pakistan A','Sri Lanka A']);
});
