import { load } from 'cheerio';
const ROOT = 'https://www.cricbuzz.com/cricket-team';
const norm = s => String(s || '').replace(/\s+/g,' ').trim().toLowerCase();
/** Only linked, labelled directory images. No CDN ID templates or fuzzy aliases. */
export function parseCricbuzzDirectory(html, source = ROOT) {
  const $=load(html), rows=[];
  $('a[href]').each((_,a)=>{
    try {
      const link=new URL($(a).attr('href'),source);
      const id=link.pathname.match(/^\/cricket-team\/[a-z0-9-]+\/([1-9]\d*)$/)?.[1];
      if(link.origin!=='https://www.cricbuzz.com' || link.search || link.hash || !id)return;
      const name=$(a).text().replace(/\s+/g,' ').trim();
      const img=$(a).find('img').first();
      const alt=norm(img.attr('alt')).replace(/-/g,' ');
      if(!name || alt!==norm(name).replace(/-/g,' '))return;
      const image=new URL(img.attr('src') || img.attr('data-src') || '',source);
      if(image.origin!=='https://static.cricbuzz.com' || image.username || image.password || image.hash || !/^\/a\/img\/v1\//.test(image.pathname))return;
      rows.push({name,url:image.href,source:link.href,sourceProvider:'cb',sourceTeamId:id});
    }catch{}
  });
  return rows;
}
export async function discoverCricbuzzTeamLogos(teams, transport=fetch) {
  const pages=[ROOT], rows=[], diagnostics=[];
  for(let i=0;i<pages.length && i<4;i++) {
    const source=pages[i];
    try {
      const response=await transport(source,{redirect:'error',signal:AbortSignal.timeout(8000)});
      if(response.status!==200){await response.body?.cancel();diagnostics.push({source,status:response.status});continue;}
      let bytes=0;const chunks=[];const reader=response.body?.getReader();
      if(reader)try{for(;;){const p=await reader.read();if(p.done)break;bytes+=p.value.byteLength;if(bytes>2097152){await reader.cancel();break;}chunks.push(Buffer.from(p.value));}}finally{reader.releaseLock();}
      if(bytes>2097152){diagnostics.push({source,status:200,reason:'size limit'});continue;}
      const html=Buffer.concat(chunks).toString();const parsed=parseCricbuzzDirectory(html,source);rows.push(...parsed);
      diagnostics.push({source,status:200,linkedImages:parsed.length});
      const $=load(html);
      $('a[href]').each((_,a)=>{try{
        const u=new URL($(a).attr('href'),source);
        // Follow only directory category links actually published in the page.
        if(u.origin==='https://www.cricbuzz.com' && /^\/cricket-team(?:\/(?:domestic|league|women))?$/.test(u.pathname) && !u.hash && !pages.includes(u.href))pages.push(u.href);
      }catch{}});
    }catch(e){diagnostics.push({source,error:e.message});}
  }
  const result=[];
  for(const team of teams){
    if(!/^\d+$/.test(String(team.id)) || !team.name)continue;
    // Full names only, unique source team ID. A/XI/women identities stay distinct.
    const matches=rows.filter(r=>norm(r.name)===norm(team.name));
    if(new Set(matches.map(r=>r.sourceTeamId)).size!==1)continue;
    result.push({...matches[0],id:String(team.id),name:team.name});
  }
  return {candidates:[...new Map(result.map(r=>[`${r.id}:${r.name}`,r])).values()],diagnostics};
}
