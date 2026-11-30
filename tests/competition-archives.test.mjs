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
