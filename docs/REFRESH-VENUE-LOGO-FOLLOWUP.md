# Match-center follow-up

- ESPN's current competitor score can be one delivery ahead of its linescore.
  Normalize the complete published chase score, overs, target and allocation as
  one snapshot, only for the explicitly current/latest batting innings. Do not
  derive targets from first-innings totals or guess allocations from format.
- Website first-list rendering can identify a unique chase through an explicit
  target in its score string even when the header has no innings IDs.
- Manual website refresh must not cancel/restart in-flight snapshots or fan out
  into unrelated list feeds for ESPN detail routes. Keep last-good data and polls.
- Always retain the identity-checked summary's published venue fields even when
  scoreboard detail is present; capacity remains optional, never estimated.
- CREX's public schedule supplies exact image labels and published CDN URLs.
  Discover only full-name unambiguous matches, retaining source-page provenance;
  CREX CDN tokens are not ESPN IDs. Existing green assets are preserved. Every
  discovered image must pass the existing deployment GET/MIME/byte audit.
- CREX's own schedule adapter also preserves its published labelled team images;
  the shared response sanitizer still gates all assets on deployment validation.

## Research evidence

REA 6.10.1 / Node 26.12.1 analyzed the public Cricbuzz scraper at
`https://github.com/tusharchaudharryy/IPL-Fantasy-League/blob/main/libs/scraper.js`
and the checked-in provider adapters. It recovered the historical
`/api/html/cricket-scorecard/${matchId}` path, not a new verified spatial-data API.
Static extraction does not prove network availability. Large scratch evidence is
kept outside Git (`research/provider-endpoints.json`).

The public `https://crex.com/schedule` page independently exposed labelled
`https://cricketvectors.akamaized.net/Teams/...png` assets for current national,
A-team, domestic and league fixtures. The discovery parser uses those exact URLs,
not reconstructed CDN paths. Cricbuzz directory discovery and Cricinfo discovery
remain in place. Coverage is not universal. No authenticated or challenge-bypass
endpoints are used.

No source of verified shot coordinates/control metadata has been established.
The website removes nonfunctional chart notices rather than claiming to provide
wagon wheels or pitch maps; real scoring summaries remain available.

## Lightweight player identity / portrait loading

`GET /espn/player/:id/summary` returns the existing player envelope/personal
identity shape with a transport-verified ESPN portrait, without requesting
career pages or name/DOB discovery. Optional biography/career fields are null,
not substituted. The original full profile endpoint is unchanged. Metadata and
portrait evidence are shared through single-flight caches. The website's visible
avatars use this lightweight route and share its query cache with the progressive
profile view; biography and career tables load independently on the profile page.

Website layout follow-up: hoist the featured team-row component so score updates
do not remount loaded images; reserve a fixed rectangular badge slot across all
fallback candidates; keep score context below the total; show an explicit Venue
details section above toss/officials. No missing capacity/pitch/weather is invented.
