import {test} from 'node:test';
import assert from 'node:assert/strict';
import {counterpartMatches,fillMissingInformation,enrichMatchInformation} from '../src/detail-enrichment.js';
const primary={matchId:'155815',source:'cricbuzz-modern',series:{id:'cb-series'},team1:{id:'cb1',name:'India Women U19'},team2:{id:'cb2',name:'England Women U19'},startDate:Date.UTC(2026,11,1,12,30),format:'T20',scores:[{score:'26/1'}],venue:{ground:'Primary ground',city:'',capacity:0},toss:{winner:'India'},status:'Live'};
const secondary={...primary,matchId:'1554273',source:'espn-site',team1:{id:'espn1',name:'India Women Under-19s'},team2:{id:'espn2',name:'England Women Under-19s'},format:"Women's T20",venue:{ground:'Other published spelling',city:'Surat',country:'India',capacity:10000},officials:{umpires:['Published umpire']},scores:[{score:'999/0'}],toss:{winnerTeamId:'espn1',choice:'bat'}};
test('verified women U19 aliases preserve category identity and reject mismatches',()=>{
 assert.equal(counterpartMatches(primary,secondary),true);
 for(const overrides of [{team1:{name:'India Women'}},{startDate:primary.startDate+86400000},{format:'ODI'},{startDate:null}])assert.equal(counterpartMatches(primary,{...secondary,...overrides}),false);
});
test('only missing information fills; primary IDs scores toss status ground remain untouched',()=>{
 const r=fillMissingInformation(primary,secondary);
 assert.equal(r.data.venue.ground,'Primary ground');assert.equal(r.data.venue.city,'Surat');assert.equal(r.data.venue.capacity,10000);
 for(const key of ['matchId','source','team1','team2','scores','toss','status'])assert.deepEqual(r.data[key],primary[key]);
 assert.equal(primary.venue.city,'');assert.ok(r.filled.includes('venue.city'));
});
test('reverse enrichment preserves ESPN identity and adds only missing CB information',async()=>{
 const p={...secondary,venue:{ground:'',city:'Surat'}};
 const r=await enrichMatchInformation(p,'espn',{force:true,cbInventory:async()=>({data:[primary]}),cbDetail:async()=>({data:primary})});
 assert.equal(r.data.matchId,'1554273');assert.equal(r.data.venue.ground,'Primary ground');assert.equal(r.meta.provider,'cb');
});
test('unique counterpart enriches but outage ambiguity and wrong detail ID fail safely',async()=>{
 const reads={force:true,espnInventory:async()=>({data:[secondary]}),espnDetail:async()=>({data:secondary})};
 assert.equal((await enrichMatchInformation(primary,'cb',reads)).meta.status,'enriched');
 assert.equal((await enrichMatchInformation(primary,'cb',{...reads,espnInventory:async()=>({data:[secondary,{...secondary,matchId:'other'}]})})).meta.status,'ambiguous');
 assert.equal((await enrichMatchInformation(primary,'cb',{...reads,espnDetail:async()=>({data:{...secondary,matchId:'wrong'}})})).meta.status,'identity-rejected');
 assert.equal((await enrichMatchInformation(primary,'cb',{...reads,espnInventory:async()=>{throw Error('blocked')}})).data,primary);
});
