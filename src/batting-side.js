/** Only provider-published current-side IDs; never infer from scores or toss. */
export function currentBattingTeamId(id, teams, live, state = '') {
 if (!live || /break|stump|lunch|tea\b|rain|delay|abandon|complete|result|drawn/i.test(state)) return null;
 const value = id == null ? '' : String(id);
 return value && teams.filter(t => String(t?.id ?? t?.teamId ?? '') === value).length === 1 ? value : null;
}
