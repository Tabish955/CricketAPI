import test from 'node:test';import assert from 'node:assert/strict';
import {parsePublicCommentary,parsePublicSquads} from '../src/cricbuzz-match-pages.js';
import {normalizeModernScorecard} from '../src/normalize.js';
const page=(path,v)=>`<link rel="canonical" href="https://www.cricbuzz.com/${path}/178613"><script>self.__next_f.push(${JSON.stringify([1,'a:'+JSON.stringify(v)+'\n'])})</script>`;
test('public commentary identifies match, separates notes, preserves wides and observed over summaries',()=>{
 const raw={matchId:178613,commentaryPageData:{matchCommentary:{a:{matchId:178613,inningsId:1,ballMetric:3.2,commText:'Bowler to Batter, 1 run',event:['none','all'],timestamp:3},b:{matchId:178613,inningsId:1,commText:'<b>New batter</b>',event:['none'],timestamp:2},c:{matchId:178613,inningsId:1,commType:'over-separator',overSeparator:{overNumber:3,overRuns:3,overSummary:'1 1 W 0 1 W',batTeamObj:{teamName:'CRS',teamScore:'12-5'}}}}}};
 const r=parsePublicCommentary(page('live-cricket-scores',raw),'178613');assert.equal(r.lines[0].ball,2);assert.equal(r.lines[0].event,'NORMAL');assert.equal(r.lines[0].runs,1);assert.equal(r.lines[1].ball,null);assert.equal(r.lines[1].text,'New batter');assert.equal(r.analytics.innings[0].points[0].overWickets,2);
 assert.throws(()=>parsePublicCommentary(page('live-cricket-scores',raw),'99'));
 raw.commentaryPageData.matchCommentary.a.matchId=77;assert.throws(()=>parsePublicCommentary(page('live-cricket-scores',raw),'178613'));
});
test('public squads preserve explicit XI and bench flags and clean Flight undefined sentinels',()=>{
 const p={id:4,teamId:5,teamName:'CRS',name:'Player',captain:true,bowlingStyle:'$undefined'};
 const r=parsePublicSquads(page('cricket-match-squads',{'playing XI':[p],bench:[{...p,id:6}]}),'178613');assert.equal(r.teams[0].players[0].isStarter,true);assert.equal(r.teams[0].players[1].isStarter,false);assert.equal(r.teams[0].players[0].bowlingStyle,'');
 assert.throws(()=>parsePublicSquads(page('cricket-match-squads',{}),'178613'));
});
test('published bowlerId is retained, never replaced by bowl_1 ordinal',()=>{
 const r=normalizeModernScorecard({scoreCard:[{inningsId:1,bowlTeamDetails:{bowlersData:{bowl_1:{bowlerId:9773,bowlName:'Kate Cross'}}}}]});assert.equal(r.innings[0].bowlers[0].id,'9773');
});
