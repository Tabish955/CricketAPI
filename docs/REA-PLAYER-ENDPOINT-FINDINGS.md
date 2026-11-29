# REA follow-up: endpoint discovery is not endpoint availability

## Reproducible static evidence

Examined public reference repository
https://github.com/200561971/Cricket_Analysis_Dashboard at
4fd25e0923972fd94deceaaa2dc99a78749b87e5, utils/constants.py,
models/player_detailed.py and player_profile.py. No scraper modules were executed.
Compiled constants.py inertly with CPython py_compile; ran REA 6.10.1
`inspect-python-pyc` against the resulting artifact. Local full evidence:
research/rea-cricinfo-endpoints.json (excluded research, not production data).
Parent evidence ev_0f02cd3dcdaeff0bff9a1e107240ea6fc5cdc34613e63cabfbcd866721c477d9.
This is inspection of an open-source client artifact, **not Cricinfo browser
bundle capture or proof of current schema**.

Recovered public endpoint:
https://hs-consumer-api.espncricinfo.com/v1/pages/player/home?playerId=253802
Reference parser uses player.objectId and content.careerAverages.stats, with
BATTING/BOWLING rows. player objectId is Cricinfo's public ID, not a Cricbuzz ID.

Vercel build dpl_GGywdGV7XXFniRt7J7Pdif9Gb5y7 tested this endpoint for
253802 and 1339105: both HTTP403, 431 bytes, no JSON keys/content. Page reader
also failed to retrieve JSON. Thus this release does NOT claim wider live
Cricinfo biography/career coverage. No synthetic JSON parser is enabled against
an unobserved modern response. Existing Cricinfo-first HTML biography adapter
and identity-verified Cricbuzz fallback remain independent failure boundaries.

The environment permits outbound shell access only to specified package/GitHub
hosts; a live REA browser capture of Cricinfo cannot be completed here. No
challenge bypass, alternate-origin proxy or fabricated browser evidence used.

## Rates root causes and fixes

Observed ESPN competitor.score contains `38/1 (4.3/50 ov, target 217)` whereas
linescores has only runs/wickets/overs. Normalization discarded target/allowance.
The additive score target and ballLimit now require exact runs/wickets/overs
and current-innings match before emission. No DLS target is derived from the
opponent total. Website computes both rates on every score render, including
zero-ball RRR. Direct-route polling now follows fetched detail.live as well as
list seed. This remains upstream polling, not push/real-time guaranteed data.

## Flags and interactive statistics

Existing flagUrl identity mappings and w40 fallback remain unchanged. New
flagHighResUrl is w320 from the same explicit identity and is emitted only with
successful independent image byte/MIME/size validation. Eight additional
associate country identities plus explicit variants; no club-country inference.
Website circular flags use cover (edges intentionally cropped), crests contain.
The explicit high-resolution national flag is preferred only when supplied;
existing club crests and approved local West Indies asset remain intact.

Screenshots require shot endpoints, pitch coordinates, control and handedness.
None verified accessible. Interactive player scorecard summaries are added as
an explicitly labelled alternative, NOT claimed to be wagon or line-length maps.
