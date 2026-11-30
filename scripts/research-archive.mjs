import {fetchText} from '../src/http.js';import {findPageObjects} from '../src/cricbuzz-page-state.js';import {load} from 'cheerio';import {CRICBUZZ_HTML_HEADERS} from '../src/config.js';
for(const path of ['/cricket-series/7607/indian-premier-league-2024/points-table','/cricket-scorecard-archives/2024'])try{
 const {text}=await fetchText('https://www.cricbuzz.com'+path,{headers:CRICBUZZ_HTML_HEADERS,retries:0});const $=load(text);
 console.log('ARCH_RESEARCH',JSON.stringify({path,title:$('title').text(),tables:$('table').length,anchors:$('a[href*="7607"]').slice(0,3).map((_,e)=>$.html(e)).get()}));
 for(const o of findPageObjects(text,v=>Object.keys(v).some(k=>/point|groupName|matchesPlayed|teamMatches|nrr/i.test(k))).slice(0,8))console.log('ARCH_STATE',JSON.stringify(o).slice(0,6500));
 console.log('ARCH_DOM',$('*').filter((_,n)=>$(n).children().length===0&&$(n).text().trim()==='NRR').first().parent().parent().html()?.slice(0,6000));
}catch(e){console.log('ARCH_ERROR',e.message)}
