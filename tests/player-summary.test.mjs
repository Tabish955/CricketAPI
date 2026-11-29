import test from 'node:test';
import assert from 'node:assert/strict';
import {loadEspnPlayerSummary} from '../src/espn-player.js';
import {cacheClear} from '../src/cache.js';
test('summary returns identity and verified portrait without career/search/page dependencies',async()=>{
 cacheClear();let reads=0,checks=0;
 const r=await loadEspnPlayerSummary('253802',{
 readAthlete:async()=>{reads++;return {athlete:{id:'253802',type:'cricket',displayName:'Virat Kohli',headshot:{href:'https://a.espncdn.com/i/headshots/cricket/players/full/253802.png'}}}},
 readPortrait:async()=>{checks++;return {valid:true}},
 });
 assert.equal(reads,1);assert.equal(checks,1);assert.equal(r.data.name,'Virat Kohli');assert.match(r.data.imageUrl,/253802.png$/);
 assert.equal(r.data.biography,null);assert.equal(r.data.careerStats.batting,null);
});
test('summary rejects mismatched identity before portrait lookup',async()=>{
 let checks=0;await assert.rejects(loadEspnPlayerSummary('253802',{readAthlete:async()=>({athlete:{id:'99',type:'cricket',displayName:'Other'}}),readPortrait:async()=>{checks++;return {valid:true}}}),/identity/);
 assert.equal(checks,0);
});
