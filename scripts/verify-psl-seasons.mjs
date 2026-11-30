import {getArchive,getArchiveTable} from '../src/competition-archives.js';
export async function verifyPslSeasons(){
 let failures=0,count=0;
 for(let year=2016;year<=2026;year++){
  try{const a=await getArchive(year);for(const c of a.data.competitions.filter(c=>/pakistan super league/i.test(c.name))){try{const t=await getArchiveTable(year,c.id);count++;if(!t.data.groups.some(g=>g.rows.length))throw Error('Empty table');console.log('PSL_SEASON',JSON.stringify({year,id:c.id,name:c.name,source:t.data.sourceProvider||'cb',groups:t.data.groups.map(g=>({name:g.name,rows:g.rows.length}))}));}catch(e){failures++;console.log('PSL_FAILURE',JSON.stringify({year,...c,error:e.message}));}}}catch(e){failures++;console.log('PSL_ARCHIVE_FAILURE',year,e.message)}
 }
 if(failures||count!==11)throw Error(`PSL verification failed: ${failures} failures, ${count}/11 seasons`);
}
