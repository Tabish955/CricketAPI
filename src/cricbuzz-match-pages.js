import {load} from 'cheerio';
import {findPageObjects} from './cricbuzz-page-state.js';
import {fetchText,UpstreamError} from './http.js';
import {CRICBUZZ_HTML_HEADERS} from './config.js';
import {cached} from './cache.js';
const clean=v=>v==null||String(v).startsWith('$')?'':String(v);
function identity(html,id,path){
 const $=load(html);const canonical=$('link[rel="canonical"]').attr('href');
 try{const u=new URL(canonical);if(u.origin==='https://www.cricbuzz.com'&&new RegExp(`^/${path}/${id}(?:/|$)`).test(u.pathname))return;}catch{}
 throw new UpstreamError('Public match-page identity missing or mismatched',{status:502});
}
export function parsePublicCommentary(html,id){
 identity(html,id,'live-cricket-scores');
 const root=findPageObjects(html,v=>String(v.matchId)===String(id)&&v.commentaryPageData?.matchCommentary)[0];
 if(!root)throw new UpstreamError('Public commentary bootstrap missing',{status:502});
 const entries=Object.entries(root.commentaryPageData.matchCommentary);
 if(entries.some(([,c])=>String(c.matchId)!==String(id)))throw new UpstreamError('Mixed match identities in commentary',{status:502});
 const $=load('');
 const lines=entries.filter(([,c])=>c.commText).map(([key,c])=>{
  const text=$('<div>').html(c.commText).text();const metric=/^\d+\.[0-9]+$/.test(String(c.ballMetric))?String(c.ballMetric):null;
  const events=Array.isArray(c.event)?c.event.map(e=>String(e).toLowerCase()):[];
  const amount=/\b(\d+) runs?\b/i.exec(text);
  const runs=/\bno run\b/i.test(text)?0:events.includes('six')||/\bSIX\b/.test(text)?6:events.includes('four')||/\bFOUR\b/.test(text)?4:amount?Number(amount[1]):null;
  return {id:`cb:${id}:${key}`,inningsId:Number(c.inningsId)||null,over:metric?Number(metric.split('.')[0]):null,ball:metric?Number(metric.split('.')[1]):null,event:metric?(events.filter(e=>!['none','all','over-break'].includes(e)).join(' ').toUpperCase()||'NORMAL'):'INFO',text,runs,batsman:clean(c.batsmanDetails?.playerName),bowler:clean(c.bowlerDetails?.playerName),score:null,wicket:events.includes('wicket'),timestamp:c.timestamp??null};
 }).sort((a,b)=>(b.timestamp||0)-(a.timestamp||0));
 const innings=new Map();
 for(const [,c] of entries){const o=c.overSeparator;if(!o)continue;
  const score=/^(\d+)[/-](\d+)$/.exec(String(o.batTeamObj?.teamScore));const over=Number(o.overNumber);const overRuns=Number(o.overRuns);
  if(!score||!Number.isInteger(over)||over<1||!Number.isInteger(overRuns)||overRuns<0||!Number.isInteger(Number(c.inningsId)))continue;
  const key=Number(c.inningsId);const inn=innings.get(key)||{inningsId:key,team:clean(o.batTeamObj?.teamName),points:[]};
  if(!inn.points.some(p=>p.legalBalls===over*6))inn.points.push({over:String(over),legalBalls:over*6,runs:Number(score[1]),wickets:Number(score[2]),overRuns,overWickets:(clean(o.overSummary).match(/\bW\b/g)||[]).length});
  innings.set(key,inn);
 }
 const analytics={matchId:String(id),sourceUrl:`https://www.cricbuzz.com/live-cricket-scores/${id}`,coverage:'Published over summaries in the current commentary window only; gaps are not interpolated.',innings:[...innings.values()].map(i=>({...i,points:i.points.sort((a,b)=>a.legalBalls-b.legalBalls)}))};
 return {matchId:String(id),lines,analytics,extras:null,coverage:'Published commentary window only; older deliveries are not guaranteed.',pageCount:1};
}
export function parsePublicSquads(html,id){
 identity(html,id,'cricket-match-squads');
 const groups=findPageObjects(html,v=>Array.isArray(v['playing XI'])||Array.isArray(v.bench));
 const teams=new Map();
 for(const group of groups)for(const kind of ['playing XI','bench'])for(const p of group[kind]||[]){
  if(!/^\d+$/.test(String(p.teamId))||!/^\d+$/.test(String(p.id))||!clean(p.name))continue;
  const team=teams.get(String(p.teamId))||{teamId:String(p.teamId),teamName:clean(p.teamName),players:[]};
  if(!team.players.some(x=>x.id===String(p.id)))team.players.push({id:String(p.id),name:clean(p.name),role:clean(p.role),isCaptain:p.captain===true,isWk:p.keeper===true,isStarter:kind==='playing XI',battingStyle:clean(p.battingStyle),bowlingStyle:clean(p.bowlingStyle)});
  teams.set(team.teamId,team);
 }
 if(!teams.size)throw new UpstreamError('Public squads are not published',{status:502});
 return {matchId:String(id),teams:[...teams.values()],source:'cricbuzz-public-squads'};
}
export function readMatchPage(id,kind){
 if(!/^\d{1,12}$/.test(String(id))||!['commentary','squads'].includes(kind))throw new UpstreamError('Invalid match page',{status:400});
 return cached(`cb:public:${kind}:${id}`,kind==='squads'?120:10,async()=>{
  const upstream=`https://www.cricbuzz.com/${kind==='squads'?'cricket-match-squads':'live-cricket-scores'}/${id}`;
  const {text}=await fetchText(upstream,{headers:CRICBUZZ_HTML_HEADERS,retries:0,timeoutMs:8000});
  return {data:(kind==='squads'?parsePublicSquads:parsePublicCommentary)(text,id),meta:{source:'live',upstream,adapter:'public-page-bootstrap',fetchedAt:new Date().toISOString()}};
 });
}
