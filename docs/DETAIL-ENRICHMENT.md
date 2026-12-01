# Missing-information enrichment

Match discovery still uses Cricbuzz for international/representative fixtures and ESPN for domestic/franchise fixtures. Detail enrichment does not add matches to the board or change source ownership.

The primary detail route optionally discovers a counterpart in the other supplier's current inventory. Both full team names (including women/youth qualifiers), same UTC date, start time within90 minutes and compatible known format are required. Under-19/U19 spelling is normalized only for this comparison. Conflicting published ordinals reject a match; multiple candidates remain unfilled. The fetched counterpart detail is checked again for match ID and fixture identity. No name-only, numeric-ID coincidence, CREX or guessed cross-provider paths.

Only missing venue fields, officials, published pitch/weather text and match description can fill. Existing nonempty fields are retained; zero/nonpositive capacity is unknown. Scores, status, toss/team/player IDs, squads, assets, primary dates, series and links are not imported. Per-request enrichment metadata records supplier/counterpart ID and filled field paths. Failure, unavailable history or ambiguous identity returns the successful primary detail unchanged. Fixture mode does not make enrichment network requests.

Discovery is limited to the suppliers' current inventory windows, not universal historical matching. Cached inventory discovery reduces repeated polling work; provider HTTP calls retain bounded deadlines. No extra public endpoint is created.

## Reported U19 finding

Production CB155815 was inspected directly: it already publishes CB Patel International Cricket Stadium, Surat, India. Its toss is `{winner, decision}`, whereas the website expected `{winnerTeamId, choice}`. That unrelated schema mismatch could discard the entire detail, including venue. The companion manual website update adapts legacy toss/official shapes before validation; incomplete toss is unavailable rather than invalidating the whole match. It translates primary-provider team names to that same provider's team IDs, never donor IDs.

Validation:151 API tests,252 website tests, website typecheck and production build. Live counterpart enrichment still needs deployment evidence; tests do not promise that suppliers publish officials/pitch/weather for every fixture.
