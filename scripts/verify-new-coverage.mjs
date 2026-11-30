import assert from 'node:assert/strict';
export async function verifyNewCoverage(base){
 for(const id of ['165363','178611'])for(const suffix of ['', '/scorecard']){
  const response=await fetch(`${base}/cb/match/${id}${suffix}`,{signal:AbortSignal.timeout(30000)});
  const body=await response.json();assert.equal(response.status,200,JSON.stringify(body));assert.equal(body.success,true);
  assert.match(response.headers.get('cache-control'),/no-store/);
  if(suffix){assert.ok(body.result.innings?.some(i=>i.batsmen.length&&i.bowlers.length));assert.equal(String(body.result.matchId),id)}
  else assert.equal(String(body.result.match.matchId),id);
  console.log('CB_HTTP_VERIFIED '+JSON.stringify({id,suffix,status:response.status,innings:body.result.innings?.map(i=>({team:i.team,batters:i.batsmen.length,bowlers:i.bowlers.length}))}));
 }
 for(const gender of ['men','women'])for(const category of ['teams','batting','bowling','all-rounder']){
  const response=await fetch(`${base}/rankings/${gender}/${category}`,{signal:AbortSignal.timeout(15000)});const b=await response.json();
  assert.equal(response.status,200,JSON.stringify(b));assert.ok(Object.values(b.result.formats).some(v=>v.length>0));
  console.log('RANKINGS_VERIFIED '+JSON.stringify({gender,category,counts:Object.fromEntries(Object.entries(b.result.formats).map(([k,v])=>[k,v.length]))}));
 }
}
