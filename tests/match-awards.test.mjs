import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cricbuzzMatchAwards} from '../src/match-awards.js';
test('only published match awards are exposed, including shared awards',()=>{
 assert.deepEqual(cricbuzzMatchAwards({playersOfTheMatch:[{id:1,fullName:'First Player'},{id:2,name:'Second Player'}]}),[{playerId:'1',name:'First Player'},{playerId:'2',name:'Second Player'}]);
 assert.deepEqual(cricbuzzMatchAwards({playersOfTheSeries:[{id:1,name:'Not match award'}]}),[]);
 assert.deepEqual(cricbuzzMatchAwards({playersOfTheMatch:[null,{},'Unknown']}),[]);
});
