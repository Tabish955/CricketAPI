import {findPageObjects} from '../src/cricbuzz-page-state.js';
import {load} from 'cheerio';
export async function research(){
 const {getScorecard}=await import('../src/providers.js');
 for(const id of ['165363','178611'])try{const r=await getScorecard(id);console.log('CB_SCORECARD_VERIFIED '+JSON.stringify({id,innings:r.data.innings.map(i=>({team:i.team,batters:i.batsmen.length,bowlers:i.bowlers.length})),meta:r.meta}));}catch(e){console.log('CB_SCORECARD_FAILED '+id+' '+e.message)}
 for(const url of ['https://www.cricbuzz.com/live-cricket-scorecard/165363','https://www.cricbuzz.com/cricket-stats/icc-rankings/men/batting','https://www.cricbuzz.com/cricket-stats/icc-rankings/men/teams','https://www.cricbuzz.com/cricket-stats/icc-rankings/women/bowling'])try{
 const r=await fetch(url,{signal:AbortSignal.timeout(12000)}); const html=await r.text();const $=load(html);
 console.log('CB_RESEARCH '+JSON.stringify({url,status:r.status,canonical:$('link[rel=canonical]').attr('href'),tables:$('table').length}));
 for(const v of findPageObjects(html,v=>Object.values(v).some(x=>x&&typeof x==='object'&&!Array.isArray(x)&&Array.isArray(x.rank))))console.log('CB_RANK_CONTAINER '+JSON.stringify(Object.fromEntries(Object.entries(v).map(([k,x])=>[k,x?.rank?{first:x.rank[0],length:x.rank.length}:typeof x]))));
 for(const s of $('script:not([src])').toArray()){
 const text=$(s).text();if(!text.startsWith('self.__next_f.push('))continue;
 function walk(v){if(typeof v==='string'){for(const line of v.split('\n')){try{walk(JSON.parse(line.slice(line.indexOf(':')+1)))}catch{}}}else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object'){
 for(const [k,x] of Object.entries(v)){if(/scorecardApiData/i.test(k))console.log('CB_SCORE_META '+JSON.stringify({url,k,keys:Object.keys(x),header:x.matchHeader,innings:x.scoreCard?.map(i=>({id:i.inningsId,team:i.batTeamDetails?.batTeamName,batters:Object.keys(i.batTeamDetails?.batsmenData||{}).length}))})); else if(/rank/i.test(k))console.log('CB_RANK_STATE '+JSON.stringify({url,k,keys:Object.keys(v),context:Object.fromEntries(Object.entries(v).filter(([key])=>key!=='rank')),sample:Array.isArray(x)?x[0]:x}).slice(0,2500));else if(typeof x==='object')walk(x);}
 }}
 try{walk(JSON.parse(text.slice('self.__next_f.push('.length,-1)))}catch{}
 }
 console.log('CB_RANK_HTML '+JSON.stringify({url,html:$.html($('a[href*=profiles]').last().parent().parent()).slice(0,5000)}));
 for(const t of $('table').toArray().slice(0,2))console.log('CB_TABLE '+JSON.stringify({url,html:$.html(t).slice(0,8000)}));
 }catch(e){console.log('CB_RESEARCH_ERROR '+e.message)}
}
