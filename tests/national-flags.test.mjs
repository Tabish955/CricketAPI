import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nationalFlag} from '../src/national-flags.js';
import {teamAssets,applyValidatedAssets,sanitizeTeamPayload} from '../src/team-assets.js';
import {inspectAsset} from '../scripts/validate-team-assets.mjs';
test('explicit national identities, never club substring inference',()=>{
  assert.equal(nationalFlag({name:'Bangladesh A'}),'https://flagcdn.com/w40/bd.png');
  assert.equal(nationalFlag({name:'Pakistan A'}),'https://flagcdn.com/w40/pk.png');
  assert.equal(nationalFlag({name:'England'}),'https://flagcdn.com/w40/gb-eng.png');
  for(const name of ['West Indies','India Capitals','Pakistan-administered Kashmir Region','Surrey']) assert.equal(nationalFlag({name,short:'IND'}),null);
});
test('unverified assets null; verification changes only asset values',()=>{
  delete process.env.ASSET_DISCOVERY;
  const bd='https://flagcdn.com/w40/bd.png';
  applyValidatedAssets({[bd]:{verdict:'green'}});
  const t=teamAssets({id:'668',name:'Bangladesh A',imageUrl:'https://example.org/dead'});
  assert.equal(t.flagUrl,bd);assert.equal(t.imageUrl,null);
  const scores=[{team:'BAN-A',teamId:'668',score:'169/5'}];
  assert.deepEqual(sanitizeTeamPayload({team1:t,scores}).scores,scores);
  assert.equal(teamAssets({name:'Pakistan A'}).flagUrl,null);
});
test('strict transport status, scheme, MIME and actual size checks',async()=>{
  for(const [url,status,mime,body] of [
    ['http://example.org/a',200,'image/png','x'],
    ['https://example.org/a',201,'image/png','x'],
    ['https://example.org/a',200,'text/html','x'],
    ['https://example.org/a',200,'image/png','x'.repeat(204801)],
  ]) assert.notEqual((await inspectAsset(url,async()=>new Response(body,{status,headers:{'content-type':mime}}))).verdict,'green');
});

test('Indonesia women and combined national variants map explicitly',()=>{
  for(const name of ['Indonesia Women','IDN-W','Indonesia Under-19s Women','IDN-W-U19','Indonesia A','Indonesia XI']) assert.equal(nationalFlag({name}),'https://flagcdn.com/w40/id.png');
  for(const [name,code] of [['Malaysia Women','my'],['India A','in'],['Pakistan A','pk'],['Zimbabwe A','zw'],['New Zealand','nz'],['England','gb-eng'],['Scotland','gb-sct'],['Wales','gb-wls'],['Nepal','np'],['United Arab Emirates','ae'],['Afghanistan','af'],['Sri Lanka','lk']]) assert.equal(nationalFlag({name}),`https://flagcdn.com/w40/${code}.png`);
  for(const name of ['West Indies','West Indies Women','WI-A','Indonesia Tigers','Malaysia Region']) assert.equal(nationalFlag({name}),null);
});

test('additional explicit associate identities do not turn regional clubs into countries', () => {
  for (const [name,iso] of [['Isle of Man','im'],['Croatia','hr'],['Serbia','rs'],['Bulgaria','bg'],['Slovenia','si'],['Slovakia','sk'],['Türkiye','tr'],['Israel','il']]) {
    assert.equal(nationalFlag({name}),`https://flagcdn.com/w40/${iso}.png`);
    assert.equal(nationalFlag({name:`${name} Women`}),`https://flagcdn.com/w40/${iso}.png`);
  }
  assert.equal(nationalFlag({name:'Croatia Cricket Club'}),null);
});
