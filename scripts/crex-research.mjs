import {parseCrexSchedule} from '../src/crex.js';
import {parseCrexLivePage,parseCrexScorecard} from '../src/crex-detail.js';
export async function crexResearch(){
 const schedule=await (await fetch('https://crex.com/schedule',{signal:AbortSignal.timeout(10000)})).text();
 const seeds=parseCrexSchedule(schedule);
 const seed=seeds.find(m=>m.matchId==='1415') || seeds.find(m=>m.category==='live');
 if(!seed)throw Error('No current CREX match available for verification');
 const live=await (await fetch(seed.upstream,{signal:AbortSignal.timeout(10000)})).text();
 const parsed=parseCrexLivePage(live,seed);
 console.log('CREX_DETAIL_VERIFIED '+JSON.stringify({id:seed.matchId,scores:parsed.detail.scores,commentary:parsed.commentary.slice(0,2),count:parsed.commentary.length}));
 const html=await (await fetch(seed.upstream+'/match-scorecard',{signal:AbortSignal.timeout(10000)})).text();
 const scorecard=parseCrexScorecard(html,seed);
 console.log('CREX_SCORECARD_VERIFIED '+JSON.stringify(scorecard));
}
