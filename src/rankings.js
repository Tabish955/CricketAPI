import {findPageObjects} from './cricbuzz-page-state.js';
import {fetchText,UpstreamError} from './http.js';
import {cached} from './cache.js';
import {teamAssets} from './team-assets.js';
export function parseRankings(html,category){
 const raw=findPageObjects(html,v=>['odi','test','t20'].some(f=>Array.isArray(v[f]?.rank)))[0];
 if(!raw)throw new UpstreamError('Rankings page structure unavailable',{status:502});
 const formats=Object.fromEntries(['test','odi','t20'].map(format=>[format,(raw[format]?.rank||[]).flatMap(r=>{
  if(!/^\d+$/.test(String(r.rank)) || !r.name || !/^\d+$/.test(String(r.rating)))return [];
  const country=category==='teams'?r.name:r.country;
  return [{id:String(r.id),rank:Number(r.rank),name:r.name,rating:Number(r.rating),points:/^\d+$/.test(String(r.points))?Number(r.points):null,
   matches:/^\d+$/.test(String(r.matches))?Number(r.matches):null,country:typeof country==='string'&&!country.startsWith('$')?country:null,
   team:country&&!String(country).startsWith('$')?teamAssets({name:country,imageUrl:null}):null}];
 })]));
 return {formats,coverage:'Published rankings window; unavailable formats are empty. This is not guaranteed to include every ranked player or team.'};
}
export function getRankings(gender,category){
 if(!['men','women'].includes(gender)||!['teams','batting','bowling','all-rounder'].includes(category))throw new UpstreamError('Invalid rankings category',{status:400});
 return cached(`rankings:${gender}:${category}`,300,async()=>{
  const upstream=`https://www.cricbuzz.com/cricket-stats/icc-rankings/${gender}/${category}`;
  const {text}=await fetchText(upstream,{retries:0,timeoutMs:8000});
  const fetchedAt=new Date().toISOString();
  return {data:{gender,category,...parseRankings(text,category),fetchedAt,sourceUrl:upstream},meta:{source:'live',upstream,fetchedAt}};
 });
}
