import test from 'node:test';import assert from 'node:assert/strict';
import {findPageObjects} from '../src/cricbuzz-page-state.js';
const html = raw => `<script>self.__next_f.push(${JSON.stringify([1,'a:'+JSON.stringify({props:raw})+'\n'])})</script>`;
test('reads inert scorecard bootstrap, not script code or another page card',()=>{
 const cards={scoreCard:[{matchId:165363,inningsId:1}]};
 assert.deepEqual(findPageObjects(html({scorecardApiData:cards}),v=>Array.isArray(v.scoreCard)),[cards]);
 assert.deepEqual(findPageObjects('<script>throw Error("never executed")</script>',()=>true),[]);
});
