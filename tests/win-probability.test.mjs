import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCbProbability as cb,normalizeEspnProbability as espn} from '../src/win-probability.js';
const raw={matchHeader:{matchId:1,team1:{id:1,name:'A'},team2:{id:2,name:'B'}},winProbability:{matchId:1,team1:{id:2,percent:70},team2:{id:1,percent:20},drawTiePercent:10}};
test('CB identity maps reversed team order and preserves draw',()=>{const p=cb(raw,'1');assert.equal(p.teams[0].percent,20);assert.equal(p.drawPercent,10);assert.throws(()=>cb(raw,'2'));});
test('rejects missing, foreign, coercible, out-of-range or nonsumming probability values',()=>{
 assert.equal(cb({matchHeader:raw.matchHeader},'1'),null);
 for(const patch of [{matchId:2},{team1:{id:3,percent:70}},{team1:{id:2,percent:null}},{team1:{id:2,percent:'70'}},{team1:{id:2,percent:170}},{drawTiePercent:0}])assert.equal(cb({...raw,winProbability:{...raw.winProbability,...patch}},'1'),null);
});
test('ESPN home-away fractions aligned by identities, absence stays unavailable',()=>{
 const header={id:'1',competitions:[{competitors:[{homeAway:'away',team:{id:1,name:'A'}},{homeAway:'home',team:{id:2,name:'B'}}]}]};
 assert.equal(espn({header},'1'),null);const p=espn({header,winprobability:[{homeWinPercentage:.7,awayWinPercentage:.3}]},'1');assert.equal(p.teams[0].id,'2');assert.equal(p.teams[0].percent,70);
});
test('missing-only counterpart probabilities remap IDs only for verified matching fixture',async()=>{
 const {remapCounterpartProbability}=await import('../src/win-probability.js');
 const primary={team1:{id:'101',name:'A'},team2:{id:'102',name:'B'},startDate:Date.UTC(2024,0,1),format:'T20'};
 const counterpart={...raw,matchHeader:{...raw.matchHeader,matchStartTimestamp:Date.UTC(2024,0,1),matchFormat:'T20'}};
 const p=remapCounterpartProbability(primary,counterpart);assert.equal(p.teams[0].id,'101');assert.equal(p.teams[0].percent,20);assert.equal(p.sourceMatchId,'1');assert.equal(remapCounterpartProbability({...primary,startDate:Date.UTC(2024,0,2)},counterpart),null);
});
test('Cricbuzz public bootstrap fallback requires canonical identity and exact team percentages',async()=>{
 const {parseCbProbabilityPage}=await import('../src/win-probability.js');
 const data={...raw,matchHeader:{...raw.matchHeader,matchStartTimestamp:Date.UTC(2024,0,1)}};
 const html=`<link rel="canonical" href="https://www.cricbuzz.com/live-cricket-scores/1/example"><script type="application/json">${JSON.stringify(data)}</script>`;
 assert.equal(parseCbProbabilityPage(html,'1').winProbability.team1.percent,70);assert.equal(parseCbProbabilityPage(html,'2'),null);
});
