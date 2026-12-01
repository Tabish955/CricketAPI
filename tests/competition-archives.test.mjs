import test from 'node:test';import assert from 'node:assert/strict';
import {parseArchive,parseArchiveTable,getArchive} from '../src/competition-archives.js';
const page=v=>`<script>self.__next_f.push(${JSON.stringify([1,'b:'+JSON.stringify(v)+'\n'])})</script>`;
test('archives include published date/name pairs but exclude sidebar fixtures',()=>{
 const r=parseArchive('<a href="/cricket-series/7607/ipl-2024/matches"><span>IPL 2024</span><span>Mar 22 - May 26</span></a><a href="/cricket-series/12543/india-tour-2026/matches">Current fixture</a><a href="https://evil.test/cricket-series/3/x/matches"><span>bad</span><span>x</span></a>',2024);
 assert.equal(r.length,1);assert.equal(r[0].id,'7607');assert.equal(r[0].year,'2024');assert.equal(r[0].path,'/cricket-series/7607/ipl-2024/points-table');
 assert.throws(()=>parseArchive('<html/>',2024));
});
test('historical tables preserve groups, zeros, NRR signs and explicit series identity',()=>{
 const raw={seriesId:7607,seriesName:'IPL 2024',pointsTable:[{groupName:'Group A',pointsTableInfo:[{teamFullName:'Example',matchesPlayed:0,points:0,nrr:'-0.123'}]}]};
 const r=parseArchiveTable(page(raw),'7607');assert.equal(r.groups[0].rows[0][1],'0');assert.equal(r.groups[0].rows[0][7],'0');assert.equal(r.groups[0].rows[0][8],'-0.123');assert.equal(r.groups[0].rows[0][2],'—');
 assert.throws(()=>parseArchiveTable(page(raw),'999'));assert.throws(()=>getArchive('../../'));
});

test('official PSL snapshots preserve season identity, source, columns and original NRR',async()=>{
 const {officialHistoricalTable}=await import('../src/competition-archives.js');
 const a=officialHistoricalTable('2025','11372');assert.equal(a.sourceProvider,'pcb');assert.equal(a.groups[0].rows.length,6);assert.equal(a.groups[0].rows[0][8],'15');assert.equal(a.groups[0].rows[5][9],'-2.449');assert.match(a.coverage,/not a live PCB feed/);
 const b=officialHistoricalTable('2019','3150');assert.equal(b.groups[0].rows[0][9],'0.828');assert.equal(officialHistoricalTable('2024','3150'),null);assert.equal(officialHistoricalTable('2025','7492'),null);
});
test('archive fixtures reject other series and preserve chronological order',async()=>{
 const {parseArchiveMatches}=await import('../src/competition-archives.js');
 const row=(seriesId,matchId,startDate)=>({matchInfo:{seriesId,matchId,startDate,team1:{teamName:'One'},team2:{teamName:'Two'},status:'One won'}});
 const rows=parseArchiveMatches(page({items:[row(7607,2,200),row(7607,1,100),row(999,3,50)]}),'7607');
 assert.deepEqual(rows.map(r=>r.matchId),['1','2']);assert.equal(rows[0].detail,'/cb/match/1');
 assert.throws(()=>parseArchiveMatches(page({items:[row(999,1,100)]}),'7607'));
});
test('all cricket archive categories are discoverable and U19 never becomes senior World Cup',async()=>{
 const {archiveCategory}=await import('../src/archive-category.js');
 for(const [name,category] of [['ICC World Cup 2023','international'],['England tour of India','international'],['Asia Cup Emerging Teams','emerging'],['England Lions tour of Australia','emerging'],['ICC Under-19 World Cup','u19'],['Caribbean Premier League','leagues'],['Ranji Trophy','domestic'],['Quaid-e-Azam Trophy','domestic'],['Unclassified Exhibition','other']])assert.equal(archiveCategory(name),category);
});
test('bounded year-range discovery preserves international, U19 and domestic rows and reports failures',async()=>{
 const {getArchiveRange}=await import('../src/competition-archives.js');
 const result=await getArchiveRange('2022','2024',async year=>{if(year==='2023')throw Error('outage');return {data:{competitions:[{id:year,year,name:year==='2024'?'Under-19 World Cup':'Ranji Trophy'}]}}});
 assert.equal(result.data.competitions.length,2);assert.equal(result.meta.partial,true);assert.deepEqual(result.data.failures,[{year:'2023',error:'Archive year unavailable'}]);
 await assert.rejects(()=>getArchiveRange('2000','2024'),/three/);
 await assert.rejects(()=>getArchiveRange('2024','2024',async()=>{throw Error('outage')}),/unavailable/);
});
