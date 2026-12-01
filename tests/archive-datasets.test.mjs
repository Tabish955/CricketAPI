import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseArchiveDatasets} from '../src/archive-datasets.js';
test('independent archive retains published links and rejects offsite, traversal and recent datasets',()=>{
 const data=parseArchiveDatasets(`<table><tr><td>Women's internationals</td><td><a href="/downloads/odis_female_json.zip">JSON</a><a href="/downloads/odis_female_json.zip">duplicate</a><a href="https://evil.test/downloads/all_json.zip">bad</a><a href="/downloads/recently_added_2_json.zip">recent</a><a href="/downloads/odis_json.zip?redirect=x">bad query</a></td></tr></table>`);
 assert.equal(data.length,1);assert.equal(data[0].gender,'women');assert.equal(data[0].provider,'cricsheet');assert.equal(data[0].downloadUrl,'https://cricsheet.org/downloads/odis_female_json.zip');
});
test('missing datasets are explicit failures, not invented links',()=>assert.throws(()=>parseArchiveDatasets('<p>unavailable</p>'),/No published/));
