# In-app historical records and win probability

## Archive

`GET /competitions/cricsheet/:dataset/matches?year=YYYY&q=text&page=1`

The dataset ID must exist in the live Cricsheet catalog. Server reads its published JSON archive and renders paginated match records: teams, dates, ground, outcome, toss, player awards, innings scores, super-over innings and over totals. IDs stay in the Cricsheet namespace. No invented Cricbuzz/ESPN scorecard IDs; no archive ZIP links in the website UI. Existing catalog API remains backward compatible.

Twenty records/page; newest first. Year matches actual playing dates (any day of a multi-day match), not an inferred season. Search covers team/event/ground/city/result. Scores are calculated from published delivery totals and separately published pre/post penalty runs. Wide/no-ball deliveries do not advance legal balls; retired hurt/not out do not count as team wickets. An over table includes deliveries in that over; pre-innings penalties are in cumulative totals and post-innings penalties in the final score.

Resource limits: 12 MiB compressed, 96 MiB total decompressed JSON, 2 MiB per JSON, 6,000 match records. Root numeric JSON filenames only; archives never extracted to disk. Up to two simultaneous archive fetches and two cached normalized collections for one hour. Very large all-cricket collections may be refused; choose a smaller competition/year dataset. Publisher coverage and withheld matches remain limitations. No raw datasets added to Git.

## Probability

`GET /cb/match/:id/win-probability`
`GET /espn/match/:id/win-probability?league=:league`

Uses observed Cricbuzz `/api/mcenter/comm/:id` winProbability, matchHeader team identities, drawTiePercent and source time. Percentage values must be numeric, finite, in range and sum to approximately 100. Match/team mismatches return no percentage; odds are never converted to probabilities. ESPN summary.winprobability home/away fraction series is accepted only if published and identity-valid; absence is explicitly unavailable, not an invented estimate. The tested current ESPN summary did not contain probabilities; do not claim universal ESPN coverage.

Missing-only ESPN fallback: exact fixture counterpart matching (teams, format, date/time, ordinal when available), exactly one live Cricbuzz candidate, rechecked against the fetched match header, then exact team-name mapping to primary ESPN IDs. Original match identity stays unchanged; sourceProvider/sourceMatchId explicitly identify the alternate model. Failure/ambiguity leaves it unavailable.

Website graph contains up to 240 observed snapshots in the current tab, polling live matches every 20s, paused offline/in background. It is NOT an imported full-match probability curve. One point is not turned into a fabricated historical line; >60s gaps are not joined. Keyboard slider exposes observations; source and fetch timestamps distinguish provider time from retrieval. Errors retain clearly marked last observations. Refresh resets graph. No outcome accuracy guarantee.

## Additional match tools

Momentum watch shows changes of at least five percentage points since first observed model reading. Chase equation and next-over slider use only published target, innings ball allowance and overs; no assumed 20/50-over limit. Scenario is explicit, assumes no wickets/extras/target revisions and does not alter provider prediction. Test/completed/unknown-context innings are omitted.

No new image assets are emitted.
