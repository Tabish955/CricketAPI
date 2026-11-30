import {load} from 'cheerio';
export async function crexResearch(){
 const page='https://crex.com/cricket-live-score/brd-vs-del-116th-t20-syed-mushtaq-ali-trophy-elite-2026-match-updates-1415/match-scorecard';
 const r=await fetch(page,{signal:AbortSignal.timeout(10000)}); const html=await r.text();const $=load(html);$('svg,style').remove();
 const state=JSON.parse($('#app-root-state').text().replace(/&q;/g,'"').replace(/&l;/g,'<').replace(/&g;/g,'>').replace(/&s;/g,"'").replace(/&a;/g,'&'));
 for(const [key,value] of Object.entries(state)) console.log('CREX_SCORE_STATE '+JSON.stringify({key,value}).slice(0,15000));
 for(const n of $('table').toArray()) console.log('CREX_SCORE_TABLE '+JSON.stringify({html:$.html(n).slice(0,9000),parent:$(n).parent().attr('class')}));
 console.log('CREX_SCORE_STRUCTURE '+JSON.stringify({headings:$('h2,h3').map((i,n)=>({text:$(n).text(),parent:$(n).parent().attr('class')})).get(), classes:[...new Set($('[class]').map((i,n)=>$(n).attr('class')).get())].filter(c=>/inning|score|bat|bowl|extra|wicket/.test(c))}));
}
