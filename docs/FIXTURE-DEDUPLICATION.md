# Combined match inventory deduplication

## Scope

`/matches/live`, `/matches/recent` and `/matches/upcoming` still query all configured suppliers. They now select one complete record for corroborated duplicate fixtures. Preference: ESPN scoreboard, Cricinfo (ESPN identity family), Cricbuzz, CREX. Individual `/cb/*`, `/espn/*`, `/cricinfo/*`, `/crex/*` routes and saved detail URLs remain available and unchanged.

Selection never copies a score, team ID, image or link from another provider. This prevents a Cricbuzz ID from opening an ESPN scorecard, or an older alternative score from overwriting the selected provider. Preference is source priority, not a promise that ESPN always has the freshest or fullest coverage. If ESPN inventory fails, eligible Cricbuzz fixtures remain; if both fail, CREX remains.

## Evidence used

- Both full team names, order-independent; punctuation/spacing normalized. No short-name fuzzy matching. Women/A/U19/XI qualifiers retained.
- One explicit supplier naming equivalence: CREX `England A` corresponds to `England Lions`. This does not normalize either to senior England or change asset identities.
- Dated entries require the same UTC start date, start times within 90 minutes and compatible known format families. ODI/List A share the one-day family; women's T20/T20 share a format family while team names retain women's identity. Conflicting ground names or match ordinals prevent suppression.
- CREX live schedule rows can omit date, venue and format. They require the same full team pair, a published matching ordinal/round from match description or upstream slug, and a slug year corroborated by the dated record. Names alone are never enough. This exception is live-only; undated recent/upcoming entries stay separate.
- Multiple possible target groups or multiple incoming claims keep all ambiguous rows. Same-provider distinct match IDs remain separate. This deliberately favors false negatives over hiding a genuine fixture.

## Reported reproduction cases

The production combined list was inspected with the web fetch tool. It contained the following simultaneous entries:

| Fixture | ESPN | Cricbuzz | CREX |
| --- | --- | --- | --- |
| South Africa A / England Lions | 1563424, league24892 | 178113 | 128L (published England A) |
| South Africa / Bangladesh | 1525664, league24484 | 147972 | 10MB |
| Melbourne Renegades Women / Brisbane Heat Women | 1543984, league21284 | 162987 | 12Y8 |

The Lions dated sources differed by30 minutes and ODI/List A labels; grounds matched City Oval. CREX's slug contained `1st-one-day` and2026; ESPN published `1st-unofficial-odi` and the same year. Women's sources published the same full names, matching start times and Junction Oval; CREX/ESPN identified the knockout round. The fix uses these general corroboration rules, not hardcoded match IDs or scores.

`meta.source.deduplication` in the public envelope records the priority and number suppressed. Provider diagnostic counts continue to describe raw provider retrieval, not post-selection counts.

## Validation

142 offline tests pass, including priority/order independence, outage fallback, reversed sides, protected team categories, distinct dates/times/rounds/grounds/formats, undated ambiguity and doubleheaders. Existing routes remain intact. Live deployment verification must be recorded separately; local tests do not establish upstream availability.
