import {test} from 'node:test';
import assert from 'node:assert/strict';
import {competitionScope,selectInventorySources} from '../src/inventory-policy.js';
const m=(source,id,a,b)=>({source,matchId:id,team1:{name:a},team2:{name:b}});
test('reported women U19 triple selects only Cricbuzz, without requiring spelling equivalence',()=>{
 const cb=m('cricbuzz-modern','155815','India Women U19','England Women U19');
 const espn=m('espn-site','1554273','India Women Under-19s','England Women Under-19s');
 const crex=m('crex','122S','India U19 Women','England U19 Women');
 assert.deepEqual(selectInventorySources([espn,crex,cb]).matches,[cb]);
});
test('international includes women, A, Lions, emerging and rising stars',()=>{
 for(const [a,b] of [['India','England'],['India Women','England Women'],['South Africa A','England Lions'],['Pakistan Emerging','India Emerging Players'],['Sri Lanka Rising Stars','Bangladesh Rising Stars'],['West Indies Under-19s','Australia U19']]){
  assert.equal(competitionScope(m('espn-site','1',a,b)),'international');
  assert.equal(selectInventorySources([m('espn-site','1',a,b)]).matches.length,0);
  assert.equal(selectInventorySources([m('cricbuzz-modern','2',a,b)]).matches.length,1);
 }
});
test('domestic/franchise including womens leagues is ESPN only',()=>{
 for(const [a,b] of [['Melbourne Renegades Women','Brisbane Heat Women'],['India Capitals','Gujarat Giants'],['Faisalabad Region','Islamabad Region'],['Surrey','Kent']]){
  const espn=m('espn-site','1',a,b),cb=m('cricbuzz-modern','2',a,b);
  assert.equal(competitionScope(cb),'domestic');assert.deepEqual(selectInventorySources([cb,espn]).matches,[espn]);
 }
});
test('provider-published international classification supports unregistered sides',()=>{
 assert.equal(competitionScope({...m('cricbuzz-modern','1','Representative One','Representative Two'),matchType:'International'}),'international');
});
test('no CREX inclusion or automatic source substitution during designated supplier outage',()=>{
 assert.equal(selectInventorySources([m('crex','1','Surrey','Kent'),m('cricbuzz-modern','2','Surrey','Kent'),m('espn-site','3','India','England')]).matches.length,0);
});
