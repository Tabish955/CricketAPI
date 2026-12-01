import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deduplicateFixtures} from '../src/fixture-deduplication.js';
import {mergeInventories} from '../src/match-inventory.js';
const time = Date.UTC(2026,11,1,8);
const fixture = (source, matchId, overrides={}) => ({source,matchId,category:'live',
 team1:{name:'South Africa A'},team2:{name:source==='crex'?'England A':'England Lions'},
 format:'ODI',startDate:time,venue:{ground:'City Oval'},
 upstream:'https://example.com/south-africa-a-vs-england-lions-1st-unofficial-odi-2026',...overrides});
const espn=fixture('espn-site','1563424',{format:'List A',startDate:time-1800000,venue:{ground:'City Oval, Pietermaritzburg'},scores:[{score:'233/5'}]});
const cb=fixture('cricbuzz-modern','178113',{scores:[{score:'142/4'}]});
const crex=fixture('crex','128L',{startDate:null,format:'',venue:{ground:''},upstream:'https://crex.com/cricket-live-score/eng-a-vs-sa-a-1st-one-day-england-a-tour-of-south-africa-2026-match-updates-128L'});
test('reported Lions triple selects untouched ESPN record regardless of input order',()=>{
 for(const rows of [[cb,crex,espn],[espn,cb,crex],[crex,espn,cb]]){
  const r=deduplicateFixtures(rows,'live');assert.equal(r.matches.length,1);assert.equal(r.matches[0],espn);assert.equal(r.suppressed,2);
 }
});
test('falls back to Cricbuzz then CREX without borrowing other provider scores',()=>{
 assert.equal(deduplicateFixtures([crex,cb],'live').matches[0],cb);
 assert.equal(deduplicateFixtures([crex],'live').matches[0],crex);
});
test('reported senior and women fixtures support reversed sides and format spelling',()=>{
 for(const names of [['South Africa','Bangladesh'],['Melbourne Renegades Women','Brisbane Heat Women']]){
  const a=fixture('espn-site','1',{team1:{name:names[0]},team2:{name:names[1]},format:"Women's T20"});
  const b=fixture('cricbuzz-modern','2',{team1:{name:names[1]},team2:{name:names[0]},format:'T20'});
  assert.deepEqual(deduplicateFixtures([b,a],'live').matches,[a]);
 }
});
test('never conflates women, A, U19, XI or abbreviated-only identities',()=>{
 for(const name of ['South Africa','South Africa Women','South Africa Under-19s','South Africa XI','SA A']){
  const other=fixture('cricbuzz-modern','different',{team1:{name}});
  assert.equal(deduplicateFixtures([espn,other],'live').matches.length,2);
 }
});
test('different day, distant time, round, venue or format stays separate',()=>{
 for(const overrides of [{startDate:time+86400000},{startDate:time+7200000},{matchDesc:'2nd ODI',upstream:''},{venue:{ground:'Other Oval'}},{format:'T20'}]){
  assert.equal(deduplicateFixtures([espn,fixture('cricbuzz-modern','other',overrides)],'live').matches.length,2);
 }
});
test('undated rows require a corroborated live round and year, never names alone',()=>{
 for(const row of [{...crex,upstream:''},{...crex,upstream:crex.upstream.replace('2026','2025')},{...crex,upstream:crex.upstream.replace('1st','2nd')}]){
  assert.equal(deduplicateFixtures([espn,row],'live').matches.length,2);
 }
 for(const kind of ['upcoming','recent'])assert.equal(deduplicateFixtures([espn,crex],kind).matches.length,2);
 assert.equal(deduplicateFixtures([{...espn,startDate:null},crex],'live').matches.length,2);
});
test('ambiguous doubleheaders and same-provider IDs are not suppressed',()=>{
 const second={...espn,matchId:'second'};
 assert.equal(deduplicateFixtures([espn,second,cb],'live').matches.length,3);
 assert.equal(deduplicateFixtures([espn,cb,{...cb,matchId:'second'}],'live').matches.length,3);
});
test('combined list keeps unmatched coverage and diagnostics when a provider fails',()=>{
 const result=mergeInventories([{provider:'cb',result:{data:[cb]}},{provider:'espn',error:Error('down')},{provider:'crex',result:{data:[crex,fixture('crex','unique',{team1:{name:'Other Club'}})]}}],'live');
 assert.equal(result.data.length,2);assert.equal(result.data[0],cb);assert.equal(result.meta.providers[1].available,false);assert.equal(result.meta.deduplication.suppressed,1);
});
