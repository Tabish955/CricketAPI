import {load} from 'cheerio';
export async function crexResearch(){
 const page='https://crex.com/cricket-live-score/brd-vs-del-116th-t20-syed-mushtaq-ali-trophy-elite-2026-match-updates-1415';
 const html=await (await fetch(page)).text();const $=load(html);$('svg,style').remove();
 const state=JSON.parse($('#app-root-state').text().replace(/&q;/g,'"').replace(/&a;/g,'&').replace(/&l;/g,'<').replace(/&g;/g,'>')) ;
 for(const [key,value] of Object.entries(state)) console.log('CREX_TRANSFER '+JSON.stringify({key,value}).slice(0,8500));
 for(const n of $('script[id]').toArray()) {const t=$(n).text(); console.log('CREX_STATE '+JSON.stringify({id:$(n).attr('id'),length:t.length,sample:t.slice(0,2200)}));}
 for(const selector of ['.team-name','.team-score','[class*="comm"]','[class*="cm-"]']) console.log('CREX_DOM '+JSON.stringify({selector,html:$(selector).first().parent().html()?.slice(0,4500)}));
 const src=$('script[src*="main-es2015"]').attr('src');
 const js=await (await fetch(new URL(src,'https://crex.com/'))).text();
 for(const term of ['getScorecard','scorecard','match-info','score-card','newUrl:','apiUrl:','loadChildren','commentary']) {
 let count=0;for(const m of js.matchAll(new RegExp(term,'gi'))){ if(count++>=7)break;console.log('CREX_JS '+JSON.stringify({term,text:js.slice(Math.max(0,m.index-130),m.index+400)})); }
 }
}
