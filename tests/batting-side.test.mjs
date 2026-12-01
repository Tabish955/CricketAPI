import {test} from 'node:test';import assert from 'node:assert/strict';
import {currentBattingTeamId} from '../src/batting-side.js';
import {normalizeModernMatchInfo} from '../src/normalize.js';
import {normalizeEspnEvent} from '../src/espn.js';
test('published Cricbuzz current batting ID is preserved only for a known live side',()=>{
 const info={matchId:1,currBatTeamId:2,state:'In Progress',team1:{teamId:1},team2:{teamId:2}};
 assert.equal(normalizeModernMatchInfo(info).battingTeamId,'2');
 for(const state of ['Complete','Innings Break','Stumps'])assert.equal(normalizeModernMatchInfo({...info,state}).battingTeamId,null);
 assert.equal(normalizeModernMatchInfo({...info,currBatTeamId:999}).battingTeamId,null);
 assert.equal(currentBattingTeamId(null,[{id:1}],true),null);
});
test('ESPN distinguishes current batting innings from mirrored bowling linescores',()=>{
 const competitor=(id,isBatting)=>({team:{id,displayName:id},linescores:[{period:2,runs:10,wickets:1,isCurrent:1,isBatting}]});
 const e={status:{type:{state:'in'}},competitors:[competitor('1',false),competitor('2',true)]};
 assert.equal(normalizeEspnEvent(e).battingTeamId,'2');
 assert.equal(normalizeEspnEvent({...e,status:{type:{state:'post'}}}).battingTeamId,null);
 assert.equal(normalizeEspnEvent({...e,competitors:[competitor('1',true),competitor('2',true)]}).battingTeamId,null);
});
