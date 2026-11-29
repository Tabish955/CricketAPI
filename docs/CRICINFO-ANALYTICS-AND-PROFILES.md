# Cricinfo profiles, over-end analytics, domestic assets and CRR

## Source observations

Public reader observations from the user's reference pages (not browser/HAR captures):
- https://www.cricinfo.com/cricketers/virat-kohli-253802 : exact-name profile portrait, named team-profile links, `Virat Kohli player profile` heading and paragraphs. Team history lists India, Delhi, RCB and other sides but does not distinguish current/former memberships or publish dates per membership.
- https://www.cricinfo.com/series/asia-cup-rising-stars-50-overs-2026-27-1562333/pakistan-a-vs-sri-lanka-a-final-1562356/match-statistics : scoring breakdown, partnerships, Manhattan, cumulative run rate and worm; shot/length visualizations require richer delivery observations not exposed here.
- Same match `/match-overs-comparison`: Ovs/Pakistan A/Sri Lanka A table; first three over-end totals 4/0, 13/0, 13/1, contributions 4/0, 9/0, 0/1. Source observations include dates beyond the session date; they are provider content, not a clock override.

REA 6.10.1 runs through `npx -p node@26.12.1 -p rea-agents@6.10.1`.
The system Node 22.22.3 is unsupported. REA browser bundle capture requires a
loopback CDP browser; direct target access fails TLS in this sandbox. No network
trace or private endpoint discovery is claimed. Markup tests are synthetic,
not saved raw HTML captures. Live adapter compatibility must be checked on preview.

## Additive API

`GET /espn/match/:id/analytics?league=ID&date=YYYYMMDD`
uses only an exact-match public link returned by ESPN, validates its origin/path,
then requests its observed over-comparison sibling. Absent link/table or source
outage yields empty innings with explicit coverage, not invented chart data.
Exact canonical match ID is mandatory. Supplied zero is retained; duplicates or
regressing totals fail closed. This is over-end, not ball-by-ball analytics.

Player responses add biographyProvider/biographySourceUrl independently of
careerSourceUrl (career tables remain Cricbuzz). Cricinfo biography is preferred,
with identity-checked Cricbuzz fallback. Canonical player ID and exact main heading
are mandatory for the HTML profile. Player portraits prefer existing verified
ESPN headshot, then a name-labelled Cricinfo profile image, then verified Cricbuzz.
All emitted portraits still require GET200, image MIME and measured 1..204800 bytes.
Teams are provider-namespaced, status=unspecified, with source attribution.

Domestic crest discovery now accepts an explicitly named crest on an exact-ID,
exact-name provider page, without requiring it to equal the social banner. This
addresses small-team pages using generic OG art. Existing build validation still
checks each candidate and preserves the nationality mapping/flag suppliers. No
new static unverified URLs or club-country flag substitutes are added. Recovered
coverage depends on live build discovery; no numeric expansion is claimed yet.

## Separate website delivery

Statistics tab includes metric switching, innings selection, SVG hover/focus
values, exact-value table and existing partnerships. Charts do not bridge gaps
larger than one over or sum partial commentary. Missing spatial/shot data is
explicit. Boundary totals are shown only for full-coverage batting rows.
CRR selection uses the unique highest innings ID, not the last array row, and
omits ambiguous/multi-innings aggregate scores. Six legal balls per over are used;
no decimal-overs division. Existing .6 completion notation remains accepted.

Website source is never committed/pushed with the API. ZIP contains only website
changes relative to its current ab2bd2a baseline.

## Deployed findings and fallback

Vercel public GETs of both Cricinfo profile formats and the reference comparison
return 403 Access Denied. The HTML adapter is best-effort, not live-proven.
Cricbuzz's exact-identity profile supplies a labelled Teams list, retained as
provider cb, id null (no invented team IDs), unspecified current/former status.
The website validates that attribution separately from Cricinfo team links.

The accessible ESPN public playbyplay endpoint exposes innings.runs (cumulative),
innings.wickets and over.runs/wickets (published over totals). Only complete:true
over observations are retained, never sums of partial commentary. Separate
period selectors are requested for known innings; pages, time and concurrency
are bounded. Missing pages are disclosed and gaps are not connected by charts.
The deployed reference produced 50 Pakistan A over-end observations ending at
216/9; the second innings had no completed over and is not synthesized.

Static exact-source crest candidates are byte-validated at build time, including
Delhi and two WBBL teams. Candidates without recorded exact-name source evidence
were removed even if the image GET succeeded: transport success is not identity.
