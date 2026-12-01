const text = v => String(v ?? '').toLowerCase();
/** Presentation only: stable order, no provider selection or identity changes. */
export function matchPriority(m) {
  const series = text(m.seriesName || (typeof m.series === 'string' ? m.series : m.series?.name));
  const teams = `${m.team1?.name || ''} ${m.team2?.name || ''}`;
  const hay = `${series} ${teams}`;
  if (/under[ -]?19s?|\bu[ -]?19\b/i.test(hay)) return 70;
  if (/emerging|rising stars|\bengland lions\b|\ba[ -]side\b/i.test(hay) || /\sA(?:\s|$)/.test(teams)) return 80;
  if (/pakistan super league|\bpsl\b/.test(series)) return 60;
  if (text(m.matchType) === 'league' || /premier league|\bipl\b|\bbbl\b|big bash|\bwbbl\b|\bcpl\b|\bbpl\b|\bilt20\b|international league|\bsa20\b|the hundred|major league cricket|\bmlc\b|\bleague\b/.test(series)) return 50;
  if (text(m.matchType) === 'international' || text(m.provider) === 'cb' || /^cricbuzz/.test(text(m.source)) || /tour of|world cup|champions trophy|asia cup|world test championship/.test(series) || /^(t20i|odi|test)$/i.test(m.format || '')) return 90;
  if (/domestic/.test(text(m.matchType)) || /trophy|shield|cup|championship|first.class|list a/.test(`${series} ${text(m.format)}`)) return 40;
  return 10;
}
export function sortMatches(matches) {
  return matches.map((m,i)=>({m,i})).sort((a,b)=>matchPriority(b.m)-matchPriority(a.m)||a.i-b.i).map(r=>r.m);
}
