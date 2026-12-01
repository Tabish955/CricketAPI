import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {normalizeArchiveMatch,parseArchiveZip,archivePage} from '../src/archive-matches.js';
const sample={info:{teams:['A','B'],dates:['2024-01-01'],balls_per_over:6,outcome:{winner:'A',by:{runs:1}}},innings:[{team:'A',penalty_runs:{pre:5,post:5},overs:[{over:0,deliveries:[{runs:{total:2},extras:{wides:2}},{runs:{total:1},extras:{noballs:1}},{runs:{total:0},wickets:[{kind:'retired hurt'}]},{runs:{total:4},wickets:[{kind:'run out'}]}]}]}]};
test('renders source records, penalties, legal balls and wicket exclusions without cross-provider links',()=>{
 const m=normalizeArchiveMatch(sample,'123');assert.equal(m.innings[0].runs,17);assert.equal(m.innings[0].wickets,1);assert.equal(m.innings[0].overs,'0.2');assert.equal(m.result,'A won by 1 run');assert.equal(m.provider,'cricsheet');assert.equal(m.detail,undefined);
});
test('ZIP ignores non-match and traversal filenames; filters and paginates by actual date',()=>{
 const matches=parseArchiveZip(zipSync({'123.json':strToU8(JSON.stringify(sample)),'../999.json':strToU8('{}'),'README.txt':strToU8('test')}));
 assert.equal(matches.length,1);assert.equal(archivePage(matches,{year:'2024',q:'A'}).total,1);assert.equal(archivePage(matches,{year:'2023'}).total,0);assert.throws(()=>archivePage(matches,{page:'0'}));assert.throws(()=>parseArchiveZip(zipSync({})));
});
test('ingestion fetches a published archive and returns records, not a download-only response',async()=>{
 const {getIndependentMatches}=await import('../src/archive-matches.js');
 const {cacheClear}=await import('../src/cache.js');cacheClear();
 const original=globalThis.fetch,calls=[];
 globalThis.fetch=async url=>{calls.push(String(url));return String(url).endsWith('/downloads/')?new Response('<table><tr><td>Example collection</td><td><a href="/downloads/example_json.zip">JSON</a></td></tr></table>'):new Response(zipSync({'123.json':strToU8(JSON.stringify(sample))}));};
 try{const result=await getIndependentMatches('example',{year:'2024'});assert.equal(result.data.total,1);assert.equal(result.data.matches[0].innings[0].runs,17);assert.equal(result.data.downloadUrl,undefined);assert.deepEqual(calls,['https://cricsheet.org/downloads/','https://cricsheet.org/downloads/example_json.zip']);await assert.rejects(getIndependentMatches('not_published'),/not published/);}finally{globalThis.fetch=original;cacheClear()}
});
test('archive decompression rejects oversized records before parsing',()=>{
 const bytes=zipSync({'123.json':strToU8(' '.repeat(2*1024*1024+1))});assert.throws(()=>parseArchiveZip(bytes),/safe processing limits/);
});
