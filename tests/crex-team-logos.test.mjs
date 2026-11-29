import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCrexTeamLogos,discoverCrexTeamLogos} from '../scripts/discover-crex-team-logos.mjs';
const image=(name='Pakistan A',url='https://cricketvectors.akamaized.net/Teams/RJ.png')=>`<a href="/cricket-live-score/pak-a-vs-sl-a-final-match-updates-1516"><img alt="${name}" src="${url}"></a>`;
test('CREX published linked labels retain identity, never guessed CDN paths',()=>{
 assert.equal(parseCrexTeamLogos(image())[0].name,'Pakistan A');
 assert.equal(parseCrexTeamLogos(image('Pakistan A','https://evil.test/Teams/RJ.png')).length,0);
});
test('CREX exact full names only, reject ambiguous assets and distinguish variants',async()=>{
 const teams=[{id:'2938',name:'Pakistan A'},{id:'7',name:'Pakistan'},{id:'8',name:'Pakistan A Women'}];
 const r=await discoverCrexTeamLogos(teams,async()=>new Response(image()));
 assert.equal(r.candidates.length,1);assert.equal(r.candidates[0].id,'2938');
 const ambiguous=await discoverCrexTeamLogos(teams,async()=>new Response(image()+image('Pakistan A','https://cricketvectors.akamaized.net/Teams/XX.png')));
 assert.equal(ambiguous.candidates.length,0);
});
