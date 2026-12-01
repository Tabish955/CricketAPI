import {load} from 'cheerio';
import {fetchText} from './http.js';
import {cached} from './cache.js';
import {CRICINFO_HEADERS} from './config.js';
const headers={...CRICINFO_HEADERS,Accept:'text/html'};
const BASE='https://www.cricinfo.com';
const origins=new Set([BASE,'https://www.espncricinfo.com']);
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
export function probabilityPageUrl(value,id){
 try{const u=new URL(value,BASE);return origins.has(u.origin)&&!u.username&&!u.password&&!u.search&&!u.hash&&new RegExp(`^/series/[^/]+/[^/]+-${id}/(?:live-cricket-score|full-scorecard)$`).test(u.pathname)?u.href:null}catch{return null}
}
export function discoverProbabilityPage(html,id){
 const $=load(html),urls=new Set();
 $('a[href]').each((_,a)=>{const url=probabilityPageUrl($(a).attr('href'),id);if(url?.endsWith('/live-cricket-score'))urls.add(url.replace('www.espncricinfo.com','www.cricinfo.com'))});
 return urls.size===1?[...urls][0]:null;
}
function nodeText(n){return n.type==='text'?n.data:(n.children||[]).map(nodeText).join(' ')}
/** Parse the named, bounded public widget, never arbitrary percentages elsewhere. */
export function parseCricinfoProbability(html,primary){
 const $=load(html),sourceUrl=probabilityPageUrl($('link[rel="canonical"]').attr('href'),primary.matchId);
 if(!sourceUrl)return null;
 const teams=[primary.team1,primary.team2];
 if(teams.some(t=>!/^\d+$/.test(String(t?.id))||!t?.name)||String(teams[0].id)===String(teams[1].id))return null;
 const labels=$('*').toArray().filter(n=>clean($(n).text())==='Win Probability'&&!$(n).children().toArray().some(c=>clean($(c).text())==='Win Probability'));
 const candidates=[];
 for(const label of labels){
  let n=label;
  for(let depth=0;n&&depth<7;depth++,n=n.parent){
   const text=clean(nodeText(n));if(text.length>3000)break;
   if(!/Current Over\s+\d+/i.test(text)||!/%/.test(text))continue;
   const values=teams.map(t=>{
    const aliases=[...new Set([t.name,t.short].filter(Boolean))];
    const found=new Set();
    for(const a of aliases){const escaped=a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');for(const m of text.matchAll(new RegExp(`(?:^|\\s)${escaped}\\s+(\\d+(?:\\.\\d+)?)\\s*%`,'gi')))found.add(Number(m[1]));}
    return found.size===1?[...found][0]:null;
   });
   if(values.every(v=>v===null))continue;
   if(values.some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>100)))return null;
   let complementDerived=false;
   if(values.filter(v=>v!==null).length===1){
    // The observed limited-overs widget is a two-way model. Do not do this
    // for Tests/draw-capable formats, or invent a missing third outcome.
    if(!/^(?:t20i?|twenty20|odi|one day international|list a|women'?s t20)$/i.test(primary.format||''))return null;
    const known=values.find(v=>v!==null);values[values[0]===null?0:1]=Number((100-known).toFixed(4));complementDerived=true;
   }
   if(values.some(v=>v===null)||Math.abs(values[0]+values[1]-100)>0.5)return null;
   const over=/Current Over\s+(\d+(?:\.\d+)?)/i.exec(text);
   candidates.push({teams:teams.map((t,i)=>({id:String(t.id),name:t.name,percent:values[i]})),drawPercent:0,over:over?Number(over[1]):null,sourceUpdatedAt:null,sourceProvider:'cricinfo',sourceMatchId:String(primary.matchId),sourceUrl,complementDerived});
   break;
  }
 }
 return candidates.length===1?candidates[0]:null;
}
export async function readCricinfoProbability(primary){
 const catalog=await cached('probability:cricinfo:index',30,async()=>({data:(await fetchText(`${BASE}/live-cricket-score`,{headers,retries:0,timeoutMs:6000})).text,meta:{}}));
 const url=discoverProbabilityPage(catalog.data,primary.matchId);if(!url)return null;
 const {text}=await fetchText(url,{headers,retries:0,timeoutMs:6000});
 return parseCricinfoProbability(text,primary);
}
