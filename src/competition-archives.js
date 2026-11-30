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
  found.set(m[1],{provider:'cb',id:m[1],name,year:String(year),dates:clean(a.children('span').last().text()),path:`/cricket-series/${m[1]}/${m[2]}/points-table`,sourceUrl:BASE+a.attr('href')});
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
