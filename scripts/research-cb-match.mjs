import {fetchText} from '../src/http.js';import {findPageObjects} from '../src/cricbuzz-page-state.js';import {CRICBUZZ_HTML_HEADERS} from '../src/config.js';
for(const path of ['/live-cricket-scores/178613','/cricket-match-squads/178613','/cricket-scorecard-archives/2024'])try{
 const {text}=await fetchText('https://www.cricbuzz.com'+path,{headers:CRICBUZZ_HTML_HEADERS,retries:0});
 const relevant=findPageObjects(text,v=>Object.keys(v).some(k=>/commentaryList|matchSquad|squads|squadDetails|pointsTableData/.test(k)));
 console.log('MATCH_RESEARCH',JSON.stringify({path,objects:relevant.map(o=>({keys:Object.keys(o),sample:JSON.stringify(o).slice(0,5000)})).slice(0,6)}));
 if(path.includes('archives')){const {parseArchive}=await import('../src/competition-archives.js');console.log('MAJOR_LEAGUES',JSON.stringify(parseArchive(text,'2024').filter(c=>/Premier League|Big Bash|Super League/.test(c.name))))}
}catch(e){console.log('RESEARCH_ERROR',path,e.message)}
