import { load } from 'cheerio';
const SOURCE='https://crex.com/schedule';
const nameKey=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
/** Published identity labels only. CREX CDN tokens are never used as ESPN IDs. */
export function parseCrexTeamLogos(html) {
  const $=load(html),rows=[];
  $('a[href*="match-updates-"] img[alt]').each((_,img)=>{
    try {
      const a=$(img).closest('a');const source=new URL(a.attr('href'),SOURCE);
      const url=new URL($(img).attr('src')||$(img).attr('data-src')||'',SOURCE);
      const name=$(img).attr('alt')?.trim();
      if(!name || source.origin!=='https://crex.com' || !/^\/cricket-live-score\/[a-z0-9-]+match-updates-[a-z0-9]+\/?$/i.test(source.pathname))return;
      if(url.origin!=='https://cricketvectors.akamaized.net' || url.search || url.hash || !/^\/Teams\/[a-z0-9]+\.png$/i.test(url.pathname))return;
      rows.push({name,url:url.href,source:source.href,sourceProvider:'crex'});
    }catch{}
  });return rows;
}
export async function discoverCrexTeamLogos(teams,transport=fetch) {
  try {
    const response=await transport(SOURCE,{redirect:'error',signal:AbortSignal.timeout(8000)});
    if(response.status!==200){await response.body?.cancel();return {candidates:[],diagnostics:[{source:SOURCE,status:response.status}]};}
    const reader=response.body?.getReader();let size=0;const chunks=[];
    if(reader)try{for(;;){const p=await reader.read();if(p.done)break;size+=p.value.byteLength;if(size>2097152){await reader.cancel();throw Error('size limit');}chunks.push(Buffer.from(p.value));}}finally{reader.releaseLock();}
    const rows=parseCrexTeamLogos(Buffer.concat(chunks).toString());
    const candidates=[];
    for(const team of teams){
      if(!/^\d+$/.test(String(team.id))||!team.name)continue;
      const hits=rows.filter(r=>nameKey(r.name)===nameKey(team.name));
      if(new Set(hits.map(r=>r.url)).size===1)candidates.push({...hits[0],id:String(team.id),name:team.name});
    }
    return {candidates,diagnostics:[{source:SOURCE,status:200,linkedImages:rows.length,matched:candidates.length}]};
  }catch(e){return {candidates:[],diagnostics:[{source:SOURCE,error:e.message}]};}
}
