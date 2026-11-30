import {findPageObjects} from './cricbuzz-page-state.js';
import {fetchText,UpstreamError} from './http.js';
import {cached} from './cache.js';
import {CRICBUZZ_HTML_HEADERS} from './config.js';
export function parsePublicScorecard(text,id){
 const raw=findPageObjects(text,v=>Array.isArray(v.scoreCard)&&v.scoreCard.some(i=>String(i.matchId)===String(id)))[0];
 if(!raw || raw.scoreCard.some(i=>String(i.matchId)!==String(id)) || (raw.matchHeader?.matchId!=null && String(raw.matchHeader.matchId)!==String(id)))throw new UpstreamError('Cricbuzz scorecard identity missing or mismatched',{status:502});
 return raw;
}
export function readPublicScorecard(id){
 if(!/^\d{1,12}$/.test(String(id)))throw new UpstreamError('Invalid match ID',{status:400});
 return cached(`cb:public-scorecard:${id}`,10,async()=>{
  const upstream=`https://www.cricbuzz.com/live-cricket-scorecard/${id}`;
  const {text}=await fetchText(upstream,{headers:CRICBUZZ_HTML_HEADERS,retries:0,timeoutMs:8000});
  return {data:parsePublicScorecard(text,id),meta:{source:'live',upstream,adapter:'public-page-bootstrap',fetchedAt:new Date().toISOString()}};
 });
}
