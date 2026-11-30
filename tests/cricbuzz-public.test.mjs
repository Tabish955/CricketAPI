import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCricbuzzPublicInventory } from '../src/cricbuzz-public.js';
const payload = { typeMatches: [{ matchType: 'International', seriesMatches: [{ seriesAdWrapper: { matches: [{ matchInfo: { matchId: 161296, state: 'Stumps', status: 'Day 4', team1: {teamId: 13, teamName: 'New Zealand'}, team2: {teamId: 2, teamName: 'India'} }, matchScore: {} }] } }] }] };
test('decodes public Next flight records without executing scripts', () => {
 const flight = `a:${JSON.stringify(['$', 'div', null, { data: JSON.stringify(payload) }])}\n`;
 const html = `<script>self.__next_f.push(${JSON.stringify([1, flight])})</script>`;
 assert.equal(parseCricbuzzPublicInventory(html)[0].matchId, '161296');
});
test('rejects missing or changed public bootstrap', () => {
 assert.throws(() => parseCricbuzzPublicInventory('<h1>Access Denied</h1>'));
});
