import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCrexLivePage, parseCrexScorecard} from '../src/crex-detail.js';
const upstream = 'https://crex.com/cricket-live-score/brd-vs-del-match-updates-1415';
const seed = {matchId:'1415',upstream,team1:{id:'',name:'Baroda',short:'BRD'},team2:{id:'',name:'Delhi',short:'DEL'},scores:[],venue:{ground:''}};
const state = {
 'match-1415': {fkey:'1415',v:'Nagpur',sf:'2K9'},
 'https://api.goscorer.com/api/v3/getSV3': {mt:'T20',team1short:'DEL',team1_f_n:'Delhi',score1:'133-3',over1:'15.2'},
 'https://content.crickapi.com/commentary/v1/getBallFeeds': [
  {type:'b',mfkey:'1415',inning:0,o:'14.6',b:'4',ball_db_id:'a',c1:'Bowler to Batter',c2:'<b>FOUR!</b> Through cover.',s:'132/3'},
  {type:'pl',mfkey:'1415',c:'A poll'},
  {type:'b',mfkey:'9999',inning:0,o:'14.5',b:'6',c1:'Other match'},
 ],
};
const transfer = `<script id="app-root-state">${JSON.stringify(state).replace(/&/g,'&a;').replace(/"/g,'&q;')}</script>`;
const live = `<link rel="canonical" href="${upstream}">${transfer}<div><div class="team-name">DEL<span class="inning-f"></span></div><div class="team-score"><div class="runs"><span>133-3</span><span class="over-text">15.2</span></div></div></div>`;
const table = (headers,rows) => `<table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const batter = '<a href="/player/yash-dhull-7JE">Yash Dhull</a><div class="decision">Batting</div>';
const scorecard = `<link rel="canonical" href="${upstream}/match-scorecard">${transfer}<div class="team-flag"><h2>DEL</h2></div>`
 +table(['Batter','R','B','4s','6s','SR'],[[batter,'50','35','7','0','142.86']])
 +table(['Bowler','O','M','R','W','ER'],[['<a href="/player/atit-sheth-139">Atit Sheth</a>','4.0','0','43','2','10.75']])
 +table(['Batter','Score','Overs'],[['<a href="/player/priyansh-arya-7AR">Priyansh Arya</a>','38-1','4.4']])
 +'<div class="c-rate-or-extras">1(b 0, lb 0, w 1, nb 0, p 0)</div>';
test('CREX live preserves exact team identity, fresh scores and only matching ball feeds',()=>{
 const result=parseCrexLivePage(live,seed);
 assert.deepEqual(result.detail.scores,[{team:'Delhi',score:'133/3',overs:'15.2',declared:false}]);
 assert.equal(result.detail.venue.ground,'Nagpur');
 assert.equal(result.commentary.length,1);
 assert.equal(result.commentary[0].text,'Bowler to Batter. FOUR! Through cover.');
 assert.equal(result.commentary[0].event,'four');assert.equal(result.commentary[0].inningsId,1);
});
test('CREX detail rejects wrong canonical identity',()=>assert.throws(()=>parseCrexLivePage(live.replace('match-updates-1415','match-updates-9999'),seed)));
test('CREX scorecard parses published tables without guessing packed fields',()=>{
 const r=parseCrexScorecard(scorecard,seed);const i=r.innings[0];
 assert.equal(i.team,'Delhi');assert.equal(i.score,'133/3');
 assert.equal(i.batsmen[0].id,'7JE');assert.equal(i.batsmen[0].isBatting,true);
 assert.equal(i.bowlers[0].wickets,2);assert.equal(i.extras.wides,1);
 assert.equal(i.fallOfWickets[0].wicketNumber,1);
});
test('CREX scorecard rejects unknown team or changed tables',()=>{
 assert.throws(()=>parseCrexScorecard(scorecard.replace('<h2>DEL</h2>','<h2>XYZ</h2>'),seed));
 assert.throws(()=>parseCrexScorecard(scorecard.replace(/<table>[\s\S]*?<\/table>/g,''),seed));
});
