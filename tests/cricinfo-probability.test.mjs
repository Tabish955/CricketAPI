import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCricinfoProbability as parse,discoverProbabilityPage} from '../src/cricinfo-probability.js';
const primary={matchId:'1557456',format:'Twenty20',team1:{id:'1133698',name:'Sharjah Warriorz',short:'SW'},team2:{id:'1346030',name:'Gulf Giants',short:'GG'}};
const url='https://www.cricinfo.com/series/international-league-t20-2026-27-1557442/sharjah-warriorz-vs-gulf-giants-14th-match-1557456/live-cricket-score';
const html=(widget)=>`<link rel="canonical" href="${url}"><aside>Other game A 99%</aside><section><h3>Win Probability</h3>${widget}<p>Current Over 14 • GG 118/4</p></section>`;
test('Cricinfo named widget matches published team and marks two-way complement explicitly',()=>{
 const p=parse(html('<span>GG</span><span>61.73%</span>'),primary);assert.equal(p.teams[1].percent,61.73);assert.equal(p.teams[0].percent,38.27);assert.equal(p.complementDerived,true);assert.equal(p.sourceProvider,'cricinfo');assert.equal(p.over,14);
});
test('rejects wrong canonical, unrecognised labels, Test complements and unrelated percentages',()=>{
 assert.equal(parse(html('<span>GG 61.73%</span>'),{...primary,matchId:'999'}),null);assert.equal(parse(html('<p>XX 61.73%</p>'),primary),null);assert.equal(parse(html('<p>GG 61.73%</p>'),{...primary,format:'Test'}),null);assert.equal(parse(html('<p>GG 161.73%</p>'),primary),null);assert.equal(parse(html(''),primary),null);
});
test('discovers only exact published native event URL, no invented slug',()=>{
 assert.equal(discoverProbabilityPage(`<a href="${url}">match</a><a href="${url}">duplicate</a>`,'1557456'),url);assert.equal(discoverProbabilityPage(`<a href="${url.replace('www.cricinfo.com','evil.test')}">bad</a>`,'1557456'),null);
});
