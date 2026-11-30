import {getArchive,getArchiveTable} from '../src/competition-archives.js';
export async function verifyPslSeasons(){
 for(let year=2016;year<=2026;year++){
  try{const a=await getArchive(year);for(const c of a.data.competitions.filter(c=>/pakistan super league/i.test(c.name))){try{const t=await getArchiveTable(year,c.id);console.log('PSL_SEASON',JSON.stringify({year,id:c.id,name:c.name,groups:t.data.groups.map(g=>({name:g.name,rows:g.rows.length}))}));}catch(e){console.log('PSL_FAILURE',JSON.stringify({year,...c,error:e.message}));}}}catch(e){console.log('PSL_ARCHIVE_FAILURE',year,e.message)}
 }
}
