import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DATA_MODE = 'auto';
const {createServer} = await import('../src/server.js');
const originalFetch = globalThis.fetch;
const upstream = 'https://crex.com/cricket-live-score/a-vs-b-match-updates-Ab12';
const state = {'match-Ab12':{fkey:'Ab12'}, 'https://api.goscorer.com/api/v3/getSV3':{team1short:'A',team1_f_n:'Alpha',score1:'20-1',over1:'3.0'}};
const transfer = `<script id="app-root-state">${JSON.stringify(state).replace(/"/g,'&q;')}</script>`;
const page = `<link rel="canonical" href="${upstream}">${transfer}<div><div class="team-name">A</div><div class="team-score"><div class="runs"><span>20-1</span><span class="over-text">3.0</span></div></div></div><script id="live-schema">${JSON.stringify({liveBlogUpdate:[{articleBody:'2.6 Bowler to Batter FOUR!',datePublished:'2026-11-24T12:00:00Z'}]})}</script>`;
const scorecard = `<link rel="canonical" href="${upstream}/match-scorecard">${transfer}<div class="team-flag"><h2>A</h2></div><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody><tr><td><a href="/player/batter-X1">Batter</a><div class="decision">Batting</div></td><td>20</td><td>18</td><td>2</td><td>0</td><td>111.11</td></tr></tbody></table>`;
test('CREX list links and detail family are usable without ESPN league context', async () => {
 const server = createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${server.address().port}`;
 const calls=[];
 globalThis.fetch=async (input,opts)=>{
  const url=String(input);if(url.startsWith(base))return originalFetch(input,opts);
  calls.push(url);
  if(url==='https://crex.com/schedule')return new Response(`<a class="match-card-wrapper" href="${upstream}"><div class="team-info"><img alt="Alpha"><span class="team-name">A</span><span class="team-score">20-1</span></div><div class="result"><span>Live</span></div><div class="team-info"><img alt="Beta"><span class="team-name">B</span></div></a>`);
  if(url===upstream)return new Response(page);
  if(url===upstream+'/match-scorecard')return new Response(scorecard);
  throw Error('Unexpected upstream: '+url);
 };
 try {
  const list=await (await fetch(base+'/crex/live')).json();
  assert.equal(list.result.matches[0].detail,base+'/crex/match/Ab12');
  assert.equal(list.result.matches[0].scorecard,base+'/crex/match/Ab12/scorecard');
  for(const suffix of ['', '/scorecard', '/commentary?page=1']) {
   const response=await fetch(base+'/crex/match/Ab12'+suffix);
   assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
   const json=await response.json();assert.equal(json.success,true);
   if(suffix==='/scorecard')assert.equal(json.result.innings[0].batsmen[0].name,'Batter');
   if(suffix.startsWith('/commentary'))assert.equal(json.result.commentary[0].text,'Bowler to Batter FOUR!');
  }
  assert.equal((await fetch(base+'/crex/match/Ab12/commentary?page=2')).status,400);
  assert.equal((await fetch(base+'/crex/match/notfound')).status,404);
  assert.ok(calls.every(url=>url.startsWith('https://crex.com/')));
 }finally{globalThis.fetch=originalFetch;server.closeIdleConnections?.();await new Promise(r=>server.close(r));}
});
