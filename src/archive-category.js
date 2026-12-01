/** Search aid, inferred from published title; never an official classification. */
export function archiveCategory(name) {
 const s=String(name||'');
 if(/under[ -]?19s?|\bu[ -]?19\b/i.test(s))return 'u19';
 if(/emerging|rising stars|england lions|\bA (?:tour|tri|team)|(?:Africa|Pakistan|India|Australia|England|Lanka|Zealand|Bangladesh|Ireland|Zimbabwe|Afghanistan) A\b/i.test(s))return 'emerging';
 if(/premier league|big bash|\b(?:IPL|PSL|BBL|WBBL|CPL|BPL|ILT20|SA20|MLC)\b|the hundred|league t20|major league|super league|super smash|t10 league/i.test(s))return 'leagues';
 if(/tour of|world cup|asia cup|champions trophy|ashes|world test championship|tri.nation|tri.series|international/i.test(s))return 'international';
 if(/trophy|shield|domestic|ranji|county|plunket|quaid|vijay hazare|syed mushtaq|one.day cup|super50|duleep|irani|president.s|national t20/i.test(s))return 'domestic';
 return 'other';
}
