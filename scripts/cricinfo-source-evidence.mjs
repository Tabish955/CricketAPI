import { load } from 'cheerio';
// Fixed public sources from user/ESPN responses. Build-only diagnostic; no proxy.
export async function cricinfoSourceEvidence(base) {
  if (base) try {
    const r = await fetch(`${base}/espn/match/1562356/analytics?league=1562333&date=20261129`, { signal: AbortSignal.timeout(45000) });
    const body = await r.json();
    console.log('OVER_ANALYTICS_EVIDENCE '+JSON.stringify({ status:r.status, cacheControl:r.headers.get('cache-control'), ...body.result }));
  } catch(e) { console.log('OVER_ANALYTICS_EVIDENCE '+JSON.stringify({error:e.message})); }
  for (const id of ['253802','1339105']) try {
    const url = `https://hs-consumer-api.espncricinfo.com/v1/pages/player/home?playerId=${id}`;
    const r = await fetch(url, {signal:AbortSignal.timeout(8000)}); const text = await r.text();
    let body; try { body=JSON.parse(text); } catch {}
    console.log('CRICINFO_JSON_EVIDENCE '+JSON.stringify({url,status:r.status,bytes:Buffer.byteLength(text),keys:Object.keys(body||{}),player:body?.player,contentKeys:Object.keys(body?.content||{}),career:body?.content?.careerAverages,bio:body?.content?.bios}));
  } catch(e) { console.log('CRICINFO_JSON_EVIDENCE '+JSON.stringify({id,error:e.message})); }
  for (const url of [
    'https://www.cricinfo.com/ci/content/player/253802.html',
    'https://www.cricinfo.com/cricketers/virat-kohli-253802',
    'https://www.cricinfo.com/series/asia-cup-rising-stars-50-overs-2026-27-1562333/pakistan-a-vs-sri-lanka-a-final-1562356/match-overs-comparison',
    'https://www.espn.in/cricket/series/1562333/game/1562356/pakistan-a-vs-sri-lanka-a-final-asia-cup-rising-stars-50-overs-2026-27',
  ]) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const html = await r.text(); const $ = load(html);
      console.log('CRICINFO_SOURCE_EVIDENCE '+JSON.stringify({ url, finalUrl: r.url, status: r.status, bytes: Buffer.byteLength(html),
        canonical: $('link[rel="canonical"]').attr('href'), h1: $('h1').first().text().slice(0,160),
        headings: $('h2,h3').toArray().map(n=>$(n).text().trim()).filter(t=>/profile|teams|bio|overs/i.test(t)).slice(0,8),
        tables: $('table').length, nextData: $('#__NEXT_DATA__').length,
        links: $('a[href]').toArray().map(a=>$(a).attr('href')).filter(h=>h?.includes('1562356') && /cricinfo|comparison/.test(h)).slice(0,5) }));
    } catch(e) { console.log('CRICINFO_SOURCE_EVIDENCE '+JSON.stringify({url,error:e.message})); }
  }
}
