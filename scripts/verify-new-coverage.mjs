import assert from 'node:assert/strict';
export async function verifyNewCoverage(base){
 for(const id of ['12201','1484113']){
  const r=await fetch(`${base}/cb/player/${id}`);const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.result.player.publishedPlayerId,id);
  const url=b.result.player.imageUrl;
  if(id==='1484113')assert.equal(url,null,'Generic silhouette must stay null');
  if(url){const {inspectPortrait}=await import('../src/player-portrait.js');const evidence=await inspectPortrait(url);assert.equal(evidence.valid,true);console.log('PLAYER_PORTRAIT_VERIFIED',JSON.stringify({id,url,...evidence}));}
 }
 const analyticsResponse=await fetch(`${base}/cb/match/178613/analytics`);const analytics=await analyticsResponse.json();assert.equal(analyticsResponse.status,200,JSON.stringify(analytics));assert.ok(analytics.result.innings.some(i=>i.points.length));
 console.log('CB_ANALYTICS_VERIFIED',JSON.stringify(analytics.result));
 for(const kind of ['commentary','squads']){
  const r=await fetch(`${base}/cb/match/178613/${kind}`);const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));
  if(kind==='commentary')assert.ok(b.result.commentary.some(c=>c.ball!=null&&c.text));else assert.ok(b.result.teams.length===2&&b.result.teams.every(t=>t.players.length>=11));
  console.log('CB_SECTION_VERIFIED',JSON.stringify({kind,count:b.result.commentary?.length,teams:b.result.teams?.map(t=>({name:t.teamName,players:t.players.length}))}));
 }
 for(const [id,count] of [['7492',6],['8535',8]]){
  const r=await fetch(`${base}/competitions/cb/${id}/standings?year=2024`);const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.result.groups[0].rows.length,count);
  console.log('MAJOR_TABLE_VERIFIED',JSON.stringify({id,name:b.result.name,teams:count}));
 }
 for(const year of ['2024','2010']){
  const r=await fetch(`${base}/competitions/archive/${year}`);const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));assert.ok(b.result.competitions.length>10);
  console.log('ARCHIVE_VERIFIED',JSON.stringify({year,count:b.result.competitions.length}));
 }
 const tableResponse=await fetch(`${base}/competitions/cb/7607/standings?year=2024`);const table=await tableResponse.json();assert.equal(tableResponse.status,200,JSON.stringify(table));assert.equal(table.result.groups[0].rows.length,10);assert.equal(table.result.groups[0].rows[0][7],'20');assert.equal(table.result.groups[0].rows[0][8],'+1.428');
 console.log('ARCHIVE_TABLE_VERIFIED',JSON.stringify(table.result.groups.map(g=>({name:g.name,rows:g.rows.length,first:g.rows[0]}))));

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
