import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCricbuzzDirectory, discoverCricbuzzTeamLogos } from '../scripts/discover-cricbuzz-team-logos.mjs';
const link = (name='Example Team',id='92',src='https://static.cricbuzz.com/a/img/v1/72x54/i1/c123/example-team.jpg') => `<a href="/cricket-team/example-team/${id}"><img alt="${name.toLowerCase().replaceAll(' ','-')}" src="${src}">${name}</a>`;
test('directory images retain published CB ID and URL, not target ID templates',()=>{
  assert.deepEqual(parseCricbuzzDirectory(link())[0],{name:'Example Team',url:'https://static.cricbuzz.com/a/img/v1/72x54/i1/c123/example-team.jpg',source:'https://www.cricbuzz.com/cricket-team/example-team/92',sourceProvider:'cb',sourceTeamId:'92'});
  assert.equal(parseCricbuzzDirectory(link().replace('alt="example-team"','alt="Other"')).length,0);
  assert.equal(parseCricbuzzDirectory(link('Example Team','92','https://evil.test/logo.jpg')).length,0);
});
test('directory discovery requires exact unambiguous name, preserving women/A distinction',async()=>{
  const result=await discoverCricbuzzTeamLogos([{id:'999',name:'Example Team'},{id:'12',name:'Example Team Women'}],async()=>new Response(link()));
  assert.equal(result.candidates.length,1);assert.equal(result.candidates[0].id,'999');
  const ambiguous=await discoverCricbuzzTeamLogos([{id:'999',name:'Example Team'}],async()=>new Response(link()+link('Example Team','93')));
  assert.equal(ambiguous.candidates.length,0);
});
