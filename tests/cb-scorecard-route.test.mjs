import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from '../src/server.js';
test('CB scorecard HTTP response retains legacy envelope and exposes shared innings',async()=>{
 const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const r=await fetch(`http://127.0.0.1:${server.address().port}/cb/match/53373/scorecard`);const b=await r.json();
 assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);assert.ok(b.result.innings.length);assert.deepEqual(b.result.innings,b.result.scorecard.innings);
 const invalid=await fetch(`http://127.0.0.1:${server.address().port}/espn/standings/20921?season=wrong`);assert.equal(invalid.status,400);
 }finally{server.closeIdleConnections?.();await new Promise(r=>server.close(r));}
});
