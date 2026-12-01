/** Published award identities only; no ranking or inferred winner. */
export function cricbuzzMatchAwards(header = {}) {
  const rows = Array.isArray(header.playersOfTheMatch) ? header.playersOfTheMatch : [];
  return rows.filter(p => p && typeof p === 'object' && typeof (p.fullName || p.name) === 'string').map(p => ({
    playerId: /^\d+$/.test(String(p.id ?? '')) ? String(p.id) : null,
    name: (p.fullName || p.name).trim(),
  })).filter(p => p.name);
}
