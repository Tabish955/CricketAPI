import test from 'node:test';import assert from 'node:assert/strict';
import {parseRankings} from '../src/rankings.js';import {parsePublicScorecard} from '../src/cricbuzz-scorecard-page.js';
const html=v=>`<script>self.__next_f.push(${JSON.stringify([1,'b:'+JSON.stringify(v)+'\n'])})</script>`;
test('rankings preserve explicit format, all published rows, zero and empty formats',()=>{
 const r=parseRankings(html({odi:{rank:[{id:'2',rank:'1',name:'India',rating:'116',points:'0',matches:'40'}]},test:{rank:[]},t20:{rank:[{id:'9',rank:'1',name:'England',rating:'270'}]}}),'teams');
 assert.equal(r.formats.odi[0].name,'India');assert.equal(r.formats.odi[0].points,0);assert.equal(r.formats.t20[0].name,'England');assert.deepEqual(r.formats.test,[]);
 assert.throws(()=>parseRankings('<html/>','teams'));
});
test('public scorecards reject mixed match identities and missing bootstraps',()=>{
 const raw={scoreCard:[{matchId:165363}],matchHeader:{matchId:165363}};
 assert.deepEqual(parsePublicScorecard(html(raw),'165363'),raw);
 assert.throws(()=>parsePublicScorecard(html(raw),'178611'));
 assert.throws(()=>parsePublicScorecard(html({...raw,scoreCard:[...raw.scoreCard,{matchId:178611}]}),'165363'));
});
