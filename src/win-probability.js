import {load} from 'cheerio';
import {findPageObjects} from './cricbuzz-page-state.js';
import {readCricinfoProbability} from './cricinfo-probability.js';
import {fetchEspnHeader,normalizeEspnEvent} from './espn.js';
import {loadCricbuzzPublicInventory} from './cricbuzz-public.js';
import {counterpartMatches} from './detail-enrichment.js';
import {fetchJson,fetchText,UpstreamError} from './http.js';
import {cached} from './cache.js';
import {CRICBUZZ_API_HEADERS,CRICBUZZ_HTML_HEADERS} from './config.js';
const pct=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
const id=v=>/^\d{1,12}$/.test(String(v))?String(v):null;
export function normalizeCbProbability(raw,matchId){
 const h=raw?.matchHeader,p=raw?.winProbability;
 if(String(h?.matchId)!==String(matchId))throw new UpstreamError('Probability match identity mismatch',{status:502});
 if(!p)return null;
 const teams=[h.team1,h.team2];
 if(String(p.matchId)!==String(matchId)||!teams.every(t=>id(t?.id))||teams[0].id===teams[1].id)return null;
 if(!id(p.team1?.id)||!id(p.team2?.id)||String(p.team1.id)===String(p.team2.id)||!teams.every(t=>[String(p.team1.id),String(p.team2.id)].includes(String(t.id))))return null;
 const draw=p.drawTiePercent??p.drawPercent??0;
 if(!pct(p.team1.percent)||!pct(p.team2.percent)||!pct(draw)||Math.abs(p.team1.percent+p.team2.percent+draw-100)>1)return null;
 return {teams:teams.map(t=>({id:String(t.id),name:t.name||t.shortName||String(t.id),percent:String(t.id)===String(p.team1.id)?p.team1.percent:p.team2.percent})),drawPercent:draw,over:typeof p.lastUpdatedOver==='number'?p.lastUpdatedOver:null,sourceUpdatedAt:typeof raw.responseLastUpdated==='number'?new Date(raw.responseLastUpdated*1000).toISOString():null};
}
/** ESPN percentages are home/away fractions, never inferred from odds or score order. */
export function normalizeEspnProbability(raw,matchId){
 if(String(raw?.header?.id)!==String(matchId))throw new UpstreamError('Probability match identity mismatch',{status:502});
 const teams=raw.header.competitions?.[0]?.competitors;
 const rows=raw.winprobability;
 if(!Array.isArray(teams)||teams.length!==2||!Array.isArray(rows))return null;
 const home=teams.find(t=>t.homeAway==='home'),away=teams.find(t=>t.homeAway==='away');
 if(!id(home?.team?.id)||!id(away?.team?.id)||String(home.team.id)===String(away.team.id))return null;
 const p=rows.at(-1);
 if(typeof p?.homeWinPercentage!=='number'||typeof p?.awayWinPercentage!=='number')return null;
 const hp=p.homeWinPercentage*100,ap=p.awayWinPercentage*100;
 if(!pct(hp)||!pct(ap)||Math.abs(hp+ap-100)>0.5)return null;
 return {teams:[{id:String(home.team.id),name:home.team.displayName||home.team.name,percent:hp},{id:String(away.team.id),name:away.team.displayName||away.team.name,percent:ap}],drawPercent:0,over:null,sourceUpdatedAt:null};
}
/** Missing-only cross-provider enrichment; never reassign another fixture's IDs. */
export function remapCounterpartProbability(primary,raw){
 const h=raw?.matchHeader;
 if(!h)return null;
 const candidate={matchId:String(h.matchId),team1:h.team1,team2:h.team2,startDate:h.matchStartTimestamp,format:h.matchFormat,matchDesc:h.matchDescription};
 if(!counterpartMatches(primary,candidate))return null;
 const p=normalizeCbProbability(raw,h.matchId);if(!p)return null;
 const name=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
 const sides=[primary.team1,primary.team2];
 const mapped=p.teams.map(t=>{const hits=sides.filter(s=>name(s?.name)===name(t.name));return hits.length===1&&id(hits[0].id)?{...t,id:String(hits[0].id),name:hits[0].name}:null});
 if(mapped.some(t=>!t)||mapped[0].id===mapped[1].id)return null;
 return {...p,teams:mapped,sourceProvider:'cb',sourceMatchId:String(h.matchId)};
}
export function parseCbProbabilityPage(html,matchId){
 const $=load(html);let canonical;try{canonical=new URL($('link[rel="canonical"]').attr('href'))}catch{return null}
 if(canonical.origin!=='https://www.cricbuzz.com'||!new RegExp(`^/live-cricket-scores/${matchId}(?:/|$)`).test(canonical.pathname))return null;
 const headers=findPageObjects(html,v=>String(v.matchId)===String(matchId)&&v.team1?.id&&v.team2?.id&&v.matchStartTimestamp);
 const probabilities=findPageObjects(html,v=>String(v.matchId)===String(matchId)&&v.team1?.percent!=null&&v.team2?.percent!=null);
 if(!headers.length||!probabilities.length)return null;
 const raw={matchHeader:headers[0],winProbability:probabilities[0]};
 return normalizeCbProbability(raw,matchId)?raw:null;
}
async function readCbProbability(matchId){
 let api,error;
 try{api=await fetchJson(`https://www.cricbuzz.com/api/mcenter/comm/${matchId}`,{headers:CRICBUZZ_API_HEADERS,retries:0,timeoutMs:6000});if(normalizeCbProbability(api.json,matchId))return api}catch(e){error=e}
 try{const {text}=await fetchText(`https://www.cricbuzz.com/live-cricket-scores/${matchId}`,{headers:CRICBUZZ_HTML_HEADERS,retries:0,timeoutMs:6000});const json=parseCbProbabilityPage(text,matchId);if(json)return {json}}catch{}
 if(api)return api;
 throw error||new UpstreamError('Cricbuzz probability unavailable',{status:502});
}
export async function getWinProbability(provider,matchId,league){
 if(!['cb','espn'].includes(provider)||!id(matchId)||(provider==='espn'&&!id(league)))throw new UpstreamError('Invalid probability match or league',{status:400});
 const upstream=provider==='cb'?`https://www.cricbuzz.com/api/mcenter/comm/${matchId}`:`https://site.web.api.espn.com/apis/site/v2/sports/cricket/${league}/summary?event=${matchId}&lang=en&region=in`;
 return cached(`probability:${provider}:${league||''}:${matchId}`,15,async()=>{
  const {json}=await (provider==='cb'?readCbProbability(matchId):fetchJson(upstream,{headers:{Accept:'application/json'},retries:0,timeoutMs:8000}));
  const attempts=[{provider,status:'read'}];
  let current=(provider==='cb'?normalizeCbProbability:normalizeEspnProbability)(json,matchId);
  if(provider==='espn'&&!current){
   try{
    let primary=normalizeEspnEvent(json.header,{id:league});
    // Summary headers may omit class/format; corroborate with the same ESPN
    // event in its published current header, never infer format from league.
    if(!primary.format){
     const header=await fetchEspnHeader('live');
     const same=header.data.filter(m=>String(m.matchId)===String(matchId)&&String(m.series?.id)===String(league));
     if(same.length===1)primary=same[0];
    }
    try{current=await readCricinfoProbability(primary);attempts.push({provider:'cricinfo',status:current?'available':'not-published'})}catch(error){attempts.push({provider:'cricinfo',status:'unavailable',httpStatus:error.status||null})}
    if(!current){
    const inventory=await cached('probability:cb:inventory',30,()=>loadCricbuzzPublicInventory('live'));
    const candidates=inventory.data.filter(m=>counterpartMatches(primary,m));
    if(candidates.length===1){
     const {json:counterpart}=await readCbProbability(candidates[0].matchId);
     if(String(counterpart.matchHeader?.matchId)===String(candidates[0].matchId))current=remapCounterpartProbability(primary,counterpart);
    }
    }
   }catch{attempts.push({provider:'cb',status:'unavailable'})}
  }
  if(current&&!current.sourceProvider)current={...current,sourceProvider:provider,sourceMatchId:String(matchId)};
  return {data:{matchId:String(matchId),provider,available:!!current,current,attempts,coverage:current?'Provider-published probability, not a guaranteed outcome. The graph records snapshots while this page is open; it is not full-match historical data.':'No verified win probability published in this provider response.'},meta:{source:'live',upstream,fetchedAt:new Date().toISOString()}};
 });
}
