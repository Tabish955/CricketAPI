import {load} from 'cheerio';
import {cached} from './cache.js';
import {fetchText,UpstreamError} from './http.js';
const upstream='https://cricsheet.org/downloads/';
/** Independent historical data discovery, NOT substitute scorecards or standings. */
export function parseArchiveDatasets(html){
 const $=load(html),seen=new Map();
 $('table tr').each((_,row)=>{
  const name=$(row).children('th,td').first().text().replace(/\s+/g,' ').trim();
  if(!name)return;
  $(row).find('a[href]').each((_,a)=>{
   let url;try{url=new URL($(a).attr('href'),upstream)}catch{return}
   if(url.origin!=='https://cricsheet.org'||!/^\/downloads\/[a-z0-9_]+_json\.zip$/.test(url.pathname)||url.search||url.hash)return;
   const id=url.pathname.split('/').pop().replace(/_json\.zip$/,'');
   if(/^recently_/.test(id))return;
   seen.set(id,{provider:'cricsheet',id,name,gender:/_female(?:_|$)/.test(id)?'women':/_male(?:_|$)/.test(id)?'men':'all',format:'json',sourceUrl:upstream,downloadUrl:url.href});
  });
 });
 if(!seen.size)throw new UpstreamError('No published Cricsheet archive datasets found',{status:502});
 return [...seen.values()];
}
export function getArchiveDatasets(){
 return cached('archive:cricsheet:datasets',3600,async()=>{
  const {text}=await fetchText(upstream,{retries:0,timeoutMs:10000});
  return {data:{datasets:parseArchiveDatasets(text),coverage:'Independent Cricsheet ball-by-ball downloads. These open external ZIP datasets, not in-app scorecards or points tables. Coverage and withheld matches follow the publisher; year and gender are only those explicitly published.'},meta:{source:'live',upstream,fetchedAt:new Date().toISOString()}};
 });
}
