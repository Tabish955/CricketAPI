import {load} from 'cheerio';
// Build-only inspection of public pages; no cookies, credentials or bypass.
export async function matchSourceEvidence(){
 const urls=['https://www.cricbuzz.com/cricket-match/live-scores','https://www.cricinfo.com/live-cricket-score','https://crex.com/cricket-live-score/brd-vs-del-116th-t20-syed-mushtaq-ali-trophy-elite-2026-match-updates-1415'];
 for(const url of urls)try{
 const r=await fetch(url,{signal:AbortSignal.timeout(10000)});const html=await r.text();const $=load(html);
 console.log('MATCH_SOURCE '+JSON.stringify({url,status:r.status,bytes:html.length,canonical:$('link[rel=canonical]').attr('href')}));
 for(const n of $('script:not([src])').toArray()) { const t=$(n).text(); const id=$(n).attr('id'); if(id || /matchInfo|typeMatches|matchId/.test(t)) console.log('MATCH_SCRIPT '+JSON.stringify({url,id,length:t.length,sample:t.slice(Math.max(0,t.search(/matchInfo|typeMatches|matchId/)-100),Math.max(0,t.search(/matchInfo|typeMatches|matchId/)-100)+1400)})); }
 const classes=[...new Set($('[class]').toArray().map(n=>$(n).attr('class')).filter(c=>/commentary|ball-|scorecard|batsman|batter|bowler|match-card|team-name|team-score/i.test(c)))];
 console.log('MATCH_CLASSES '+JSON.stringify({url,classes:classes.slice(0,90)}));
 for(const cls of classes.filter(c=>/commentary|ball-by|scorecard|batsman|batter|bowler/.test(c)).slice(0,12)){const n=$('[class]').filter((i,n)=>$(n).attr('class')===cls).first();console.log('MATCH_NODE '+JSON.stringify({url,cls,html:$.html(n).slice(0,1800)}));}
 for(const n of $('a,span,div').toArray().filter(n=>/^(Scorecard|Match info)$/.test($(n).text().trim())).slice(0,3)) console.log('MATCH_TAB '+JSON.stringify({url,html:$.html($(n).parent()).slice(0,1700)}));
 // Inert, bounded bootstrap sample for parser research. Never evaluated.
 const next=$('#__NEXT_DATA__').text();if(next)console.log('MATCH_BOOTSTRAP '+JSON.stringify({url,keys:Object.keys(JSON.parse(next)?.props?.pageProps||{}),sample:next.slice(0,18000)}));
 }catch(e){console.log('MATCH_SOURCE '+JSON.stringify({url,error:e.message}));}
}
