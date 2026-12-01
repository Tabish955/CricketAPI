import {archiveCategory} from './archive-category.js';
import {readFileSync} from 'node:fs';
const pcbSnapshots=JSON.parse(readFileSync(new URL('./historical-pcb-tables.json',import.meta.url),'utf8'));
import {findPageObjects} from './cricbuzz-page-state.js';
import {load} from 'cheerio';
import {cached} from './cache.js';
import {fetchText,UpstreamError} from './http.js';
import {CRICBUZZ_HTML_HEADERS} from './config.js';
const BASE='https://www.cricbuzz.com';
const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
export function parseArchive(html,year){
 const $=load(html),found=new Map();
 // Only archive entries use the published name/date span pair; sidebar links
 // must not leak current competitions into a selected historical year.
 $('a[href]').each((_,node)=>{const a=$(node),m=(a.attr('href')||'').match(/^\/cricket-series\/(\d+)\/([a-z0-9-]+)\/matches\/?$/);
  if(!m||a.children('span').length<2)return;
  const name=clean(a.children('span').first().text());if(!name)return;
  found.set(m[1],{provider:'cb',id:m[1],name,category:archiveCategory(name),year:String(year),dates:clean(a.children('span').last().text()),path:`/cricket-series/${m[1]}/${m[2]}/points-table`,sourceUrl:BASE+a.attr('href')});
 });
 if(!found.size)throw new UpstreamError('No archive entries found for this year; coverage is not confirmed',{status:502});
 return [...found.values()];
}
export function getArchive(year){
 if(!/^\d{4}$/.test(String(year))||Number(year)<1800||Number(year)>new Date().getUTCFullYear())throw new UpstreamError('Invalid archive year',{status:400});
 return cached(`archive:cb:${year}`,3600,async()=>{const upstream=`${BASE}/cricket-scorecard-archives/${year}`;const {text}=await fetchText(upstream,{headers:CRICBUZZ_HTML_HEADERS,retries:0,timeoutMs:10000});return {data:{year:String(year),competitions:parseArchive(text,year),coverage:'Published archive entries for the selected year; not every competition has a points table.'},meta:{source:'live',upstream,fetchedAt:new Date().toISOString()}}});
}

export function parseArchiveTable(html,id){
 const raw=findPageObjects(html,v=>String(v.seriesId)===String(id)&&Array.isArray(v.pointsTable))[0];
 if(!raw)throw new UpstreamError('Points-table identity or published data missing; no substitute table returned',{status:502});
 const fields=['teamFullName','matchesPlayed','matchesWon','matchesLost','matchesTied','noRes','matchesDrawn','points','nrr'];
 return {seriesId:String(id),name:clean(raw.seriesName),groups:raw.pointsTable.map(g=>({name:clean(g.groupName),columns:['Team','P','W','L','T','NR','Drawn','Pts','NRR'],rows:(g.pointsTableInfo||[]).map(r=>fields.map(k=>r[k]==null||String(r[k]).startsWith('$')?'—':String(r[k])))}))};
}
export async function getArchiveTable(year,id){
 const archive=await getArchive(year);const entry=archive.data.competitions.find(c=>c.id===String(id));
 if(!entry)throw new UpstreamError('Competition not present in the selected archive; select its published archive year',{status:404});
 return cached(`archive:cb:table:${year}:${id}`,300,async()=>{
  const upstream=BASE+entry.path;const {text}=await fetchText(upstream,{headers:CRICBUZZ_HTML_HEADERS,retries:0,timeoutMs:10000});
  let data;
  try{data=parseArchiveTable(text,id)}catch(error){
   const official=officialHistoricalTable(year,id);
   // Only an explicitly published empty state on this exact season may use a snapshot.
   const $=load(text),canonical=$('link[rel="canonical"]').attr('href')||'';
   let identity=false;try{const u=new URL(canonical);identity=u.origin===BASE&&u.pathname.startsWith(`/cricket-series/${id}/`)}catch{}
   if(!official||!identity||clean($('h1').text())!==entry.name||!$('body').text().includes('Table Yet to Turn!'))throw error;
   return {data:{...official,archiveYear:String(year)},meta:{source:'historical-snapshot',upstream:official.sourceUrl,primaryUpstream:upstream,verifiedOn:official.snapshotVerifiedOn}};
  }
  return {data:{...data,archiveYear:String(year),sourceUrl:upstream},meta:{source:'live',upstream,fetchedAt:new Date().toISOString()}};
 });
}

// Exact season crosswalks; these IDs remain in the Cricbuzz namespace.
export function officialHistoricalTable(year,id){
 const snapshot=pcbSnapshots[String(id)];
 if(!snapshot||snapshot.year!==String(year))return null;
 return {seriesId:String(id),name:snapshot.name,groups:[{name:'Teams',columns:[...snapshot.columns],rows:snapshot.rows.map(r=>[...r])}],sourceUrl:snapshot.sourceUrl,sourceProvider:'pcb',snapshotVerifiedOn:snapshot.snapshotVerifiedOn,coverage:'Verified historical snapshot of the official PCB table for this completed season. Cricbuzz currently publishes no table; this is not a live PCB feed.'};
}

/** Discover historical fixtures from the selected season, never sidebar cards. */
export function parseArchiveMatches(html, id) {
 const wrappers=findPageObjects(html,v=>v.matchInfo && String(v.matchInfo.seriesId)===String(id));
 const matches=new Map();
 for(const wrapper of wrappers){
  const info=wrapper.matchInfo;
  if(!/^\d{1,12}$/.test(String(info.matchId)) || !info.team1 || !info.team2)continue;
  matches.set(String(info.matchId),{
   matchId:String(info.matchId),seriesId:String(id),matchDesc:clean(info.matchDesc),format:clean(info.matchFormat),
   team1:clean(info.team1.teamName),team2:clean(info.team2.teamName),status:clean(info.status),
   startDate:info.startDate && Number.isFinite(Number(info.startDate))?Number(info.startDate):null,
   venue:clean(info.venueInfo?.ground),detail:`/cb/match/${info.matchId}`
  });
 }
 if(!matches.size)throw new UpstreamError('No identity-verified fixtures published for this archive season',{status:502});
 return [...matches.values()].sort((a,b)=>(a.startDate??Infinity)-(b.startDate??Infinity));
}
export async function getArchiveMatches(year,id){
 const archive=await getArchive(year);const entry=archive.data.competitions.find(c=>c.id===String(id));
 if(!entry)throw new UpstreamError('Competition not present in the selected archive year',{status:404});
 return cached(`archive:cb:matches:${year}:${id}`,3600,async()=>{
  const upstream=entry.sourceUrl;const {text}=await fetchText(upstream,{headers:CRICBUZZ_HTML_HEADERS,retries:0,timeoutMs:10000});
  const matches=parseArchiveMatches(text,id);
  return {data:{seriesId:String(id),archiveYear:String(year),name:entry.name,count:matches.length,matches,sourceUrl:upstream},meta:{source:'live',upstream,fetchedAt:new Date().toISOString()}};
 });
}

/** Bounded multi-year discovery. Partial upstream failures remain explicit. */
export async function getArchiveRange(from,to,read=getArchive){
 const current=new Date().getUTCFullYear();
 if(!/^\d{4}$/.test(String(from))||!/^\d{4}$/.test(String(to))||Number(from)<1800||Number(to)>current||Number(to)<Number(from)||Number(to)-Number(from)>2)throw new UpstreamError('Select between one and three archive years',{status:400});
 const years=Array.from({length:Number(to)-Number(from)+1},(_,i)=>String(Number(to)-i));
 const results=await Promise.allSettled(years.map(year=>read(year)));
 const competitions=[],failures=[];
 results.forEach((r,i)=>{if(r.status==='fulfilled')competitions.push(...r.value.data.competitions);else failures.push({year:years[i],error:'Archive year unavailable'});});
 if(failures.length===years.length)throw new UpstreamError('All selected archive years are unavailable',{status:502});
 return {data:{from:String(from),to:String(to),competitions,failures,coverage:'Published competitions across the selected years and all competition types. Category is a title-based browsing aid, not an official classification. Missing years are reported, never replaced.'},meta:{source:'live',years,partial:failures.length>0}};
}
