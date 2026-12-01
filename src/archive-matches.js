import {unzipSync,strFromU8} from 'fflate';
import {getArchiveDatasets} from './archive-datasets.js';
import {readBoundedBody} from './response-body.js';
import {UpstreamError} from './http.js';
import {singleFlight} from './cache.js';
const store=new Map();
let active=0;
const bad=message=>new UpstreamError(message,{status:502});
export function normalizeArchiveMatch(raw,id){
 const info=raw?.info;
 if(!info||!Array.isArray(info.teams)||info.teams.length!==2||!info.teams.every(t=>typeof t==='string')||!Array.isArray(info.dates)||!info.dates.length||!Array.isArray(raw.innings))throw bad('Invalid Cricsheet match structure');
 const bpo=Number(info.balls_per_over);
 if(!Number.isInteger(bpo)||bpo<1||bpo>10||!info.dates.every(d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d))))throw bad('Invalid published match dates or balls per over');
 const innings=raw.innings.map((inn,index)=>{
  if(!info.teams.includes(inn.team)||!Array.isArray(inn.overs))throw bad('Invalid innings identity');
  let runs=Number(inn.penalty_runs?.pre)||0,wickets=0,balls=0;
  const overs=[];
  for(const over of inn.overs||[]){
   let overRuns=0,overWickets=0;
   for(const d of over.deliveries||[]){
    if(!Number.isInteger(d.runs?.total)||d.runs.total<0)throw bad('Invalid delivery runs');
    runs+=d.runs.total;overRuns+=d.runs.total;
    if(!d.extras?.wides&&!d.extras?.noballs)balls++;
    const outs=(d.wickets||[]).filter(w=>!['retired hurt','retired not out'].includes(w.kind)).length;
    wickets+=outs;overWickets+=outs;
   }
   overs.push({over:Number(over.over)+1,runs:overRuns,wickets:overWickets,total:runs});
  }
  runs+=Number(inn.penalty_runs?.post)||0;
  return {inningsId:index+1,team:inn.team,runs,wickets,overs:`${Math.floor(balls/bpo)}.${balls%bpo}`,superOver:inn.super_over===true,overHistory:overs};
 });
 const out=info.outcome||{};
 const margin=out.by?Object.entries(out.by).map(([unit,n])=>`${n} ${Number(n)===1?({runs:'run',wickets:'wicket'}[unit]||unit):unit}`).join(', '):'';
 const result=out.winner?`${out.winner} won${margin?` by ${margin}`:''}${out.method?` (${out.method})`:''}`:out.result||'Result not published';
 return {provider:'cricsheet',matchId:String(id),teams:info.teams,dates:info.dates.map(String),venue:info.venue||null,city:info.city||null,format:info.match_type||null,gender:info.gender||null,event:info.event?.name||null,season:info.season==null?null:String(info.season),result,eliminator:out.eliminator||null,bowlOut:out.bowl_out||null,playerOfMatch:info.player_of_match||[],toss:info.toss||null,innings};
}
export function parseArchiveZip(bytes){
 let total=0,count=0;
 const files=unzipSync(bytes,{filter:f=>{
  if(!/^\d+\.json$/.test(f.name))return false;
  total+=f.originalSize;count++;
  if(f.originalSize>2*1024*1024||total>96*1024*1024||count>6000)throw bad('Archive exceeds safe processing limits; choose a smaller competition or year');
  return true;
 }});
 const matches=Object.entries(files).map(([name,bytes])=>normalizeArchiveMatch(JSON.parse(strFromU8(bytes)),name.replace('.json','')));
 if(!matches.length)throw bad('No published match records in this dataset');
 return matches.sort((a,b)=>b.dates[0].localeCompare(a.dates[0])||a.matchId.localeCompare(b.matchId));
}
export function archivePage(matches,{year=null,q='',page='1'}={}){
 if(year!=null&&!/^\d{4}$/.test(year))throw new UpstreamError('Invalid year',{status:400});
 if(!/^[1-9]\d{0,2}$/.test(String(page))||String(q).length>120)throw new UpstreamError('Invalid archive page or search',{status:400});
 const search=String(q).toLowerCase().trim();
 const filtered=matches.filter(m=>(!year||m.dates.some(d=>d.startsWith(year)))&&(!search||[...m.teams,m.event,m.venue,m.city,m.result].filter(Boolean).join(' ').toLowerCase().includes(search)));
 const offset=(Number(page)-1)*20;
 return {matches:filtered.slice(offset,offset+20),total:filtered.length,page:Number(page),pageSize:20,hasNext:offset+20<filtered.length};
}
export async function getIndependentMatches(id,options={}){
 if(!/^[a-z0-9_]{1,80}$/.test(id))throw new UpstreamError('Invalid dataset ID',{status:400});
 // Validate user input before any upstream work.
 archivePage([],options);
 const catalog=await getArchiveDatasets();
 const dataset=catalog.data.datasets.find(d=>d.id===id);
 if(!dataset)throw new UpstreamError('Dataset not published in source catalog',{status:404});
 const result=await singleFlight(`archive:ingest:${id}`,async()=>{
  const hit=store.get(id);if(hit&&hit.expires>Date.now())return hit;
  if(active>=2)throw new UpstreamError('Archive reader busy; retry shortly',{status:503});
  active++;
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
  try{
   const response=await fetch(dataset.downloadUrl,{signal:controller.signal,redirect:'error'});
   if(!response.ok)throw bad(`Archive source HTTP ${response.status}`);
   const matches=parseArchiveZip(await readBoundedBody(response,12*1024*1024));
   const value={matches,expires:Date.now()+3600000,fetchedAt:new Date().toISOString()};
   if(store.size>=2)store.delete(store.keys().next().value);store.set(id,value);return value;
  }finally{clearTimeout(timer);active--}
 });
 return {data:{...archivePage(result.matches,options),dataset:{id:dataset.id,name:dataset.name,provider:'cricsheet'},coverage:'Cricsheet match records rendered in Cricline. Totals calculated from published deliveries and penalty runs; missing records are not substituted. Source coverage and withheld matches apply.'},meta:{source:'live',upstream:dataset.sourceUrl,fetchedAt:result.fetchedAt}};
}
