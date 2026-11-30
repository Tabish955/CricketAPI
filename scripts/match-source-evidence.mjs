import {load} from 'cheerio';
// Build-only inspection of public pages; no cookies, credentials or bypass.
export async function matchSourceEvidence(){
 const urls=['https://www.cricbuzz.com/cricket-match/live-scores','https://www.cricinfo.com/live-cricket-score','https://crex.com/cricket-live-score/brd-vs-del-116th-t20-syed-mushtaq-ali-trophy-elite-2026-match-updates-1415'];
 for(const url of urls)try{
 const r=await fetch(url,{signal:AbortSignal.timeout(10000)});const html=await r.text();const $=load(html);
 console.log('MATCH_SOURCE '+JSON.stringify({url,status:r.status,bytes:html.length,canonical:$('link[rel=canonical]').attr('href'),h1:$('h1').text(),scripts:$('script[src]').toArray().map(n=>$(n).attr('src')),inline:$('script:not([src])').toArray().map(n=>({id:$(n).attr('id'),type:$(n).attr('type'),text:$(n).text().slice(0,300)})).slice(0,6),links:$('a[href]').toArray().map(n=>({text:$(n).text().trim().slice(0,40),href:$(n).attr('href')})).filter(a=>/1415|scorecard|commentary|live-cricket-scores|live-cricket-score\//.test(a.href)).slice(0,14),tables:$('table').toArray().slice(0,2).map(n=>$.html(n).slice(0,7000)),nodes:$('[class]').toArray().filter(n=>/commentary|ball-by|score-card|scorecard|batsman|batter|bowler|match-card|match-data/i.test($(n).attr('class'))).slice(0,16).map(n=>$.html(n).slice(0,2600))}));
 // Inert, bounded bootstrap sample for parser research. Never evaluated.
 const next=$('#__NEXT_DATA__').text();if(next)console.log('MATCH_BOOTSTRAP '+JSON.stringify({url,keys:Object.keys(JSON.parse(next)?.props?.pageProps||{}),sample:next.slice(0,18000)}));
 }catch(e){console.log('MATCH_SOURCE '+JSON.stringify({url,error:e.message}));}
}
