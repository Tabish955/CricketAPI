import {test} from 'node:test';import assert from 'node:assert/strict';
import {sortMatches} from '../src/match-order.js';
test('international, emerging, U19, PSL, leagues, domestic, other; stable ties',()=>{
 const names=['Ranji Trophy','IPL','PSL','ICC U19 World Cup','Asia Cup Rising Stars','England tour of Pakistan','Unknown'];
 const rows=names.map(seriesName=>({seriesName}));
 assert.deepEqual(sortMatches(rows).map(r=>r.seriesName),[names[5],names[4],names[3],names[2],names[1],names[0],names[6]]);
 assert.deepEqual(rows.map(r=>r.seriesName),names);
});

test('API list series strings also put PSL before other leagues',()=>{assert.deepEqual(sortMatches([{series:'IPL',matchId:'1'},{series:'PSL',matchId:'2'}]).map(m=>m.matchId),['2','1']);});
