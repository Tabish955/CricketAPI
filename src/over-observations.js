/** Provider-published completed-over snapshots, never sums of commentary runs. */
export function overObservations(pages, match) {
  const groups = new Map();
  const blocked = new Set();
  for (const page of pages) for (const p of page?.commentary?.items || []) {
    const inn = p.innings, over = p.over;
    if (over?.complete !== true || !Number.isInteger(inn?.number) || inn.number < 1 || !Number.isInteger(over.number) || over.number < 1) continue;
    const teams = [match.team1, match.team2].filter(t => t?.id && String(t.id) === String(p.team?.id));
    if (teams.length !== 1) continue;
    const values = [inn.runs, inn.wickets, over.runs, over.wickets];
    if (values.some(v => !Number.isInteger(v) || v < 0) || inn.wickets > 10 || over.wickets > 10) continue;
    const key = `${inn.number}:${over.number}`;
    const point = { over: String(over.number), legalBalls: over.number * 6, runs: inn.runs, wickets: inn.wickets, overRuns: over.runs, overWickets: over.wickets };
    if (!groups.has(inn.number)) groups.set(inn.number, { inningsId: inn.number, team: teams[0].name, teamId: String(teams[0].id), points: new Map() });
    const group = groups.get(inn.number);
    if (group.teamId !== String(teams[0].id)) { blocked.add(inn.number); continue; }
    const previous = group.points.get(key);
    if (previous && JSON.stringify(previous) !== JSON.stringify(point)) { blocked.add(inn.number); continue; }
    group.points.set(key, point);
  }
  return [...groups.values()].filter(g => !blocked.has(g.inningsId)).map(g => ({ ...g, points: [...g.points.values()].sort((a,b) => a.legalBalls-b.legalBalls) }))
    .filter(g => !g.points.some((p,i,a) => i > 0 && (p.runs < a[i-1].runs || p.wickets < a[i-1].wickets)))
    .sort((a,b) => a.inningsId-b.inningsId);
}
