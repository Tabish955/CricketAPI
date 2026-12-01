# Designated match inventory sources

This policy supersedes the ESPN-first cross-provider deduplication policy in FIXTURE-DEDUPLICATION.md.

- `/matches/live`, `/matches/recent`, `/matches/upcoming`: Cricbuzz for international and national representative cricket; ESPN for domestic/franchise cricket.
- Representative teams include women's/youth/A/XI/emerging/rising-star sides and England Lions. The country/suffix classification is only a routing decision: names, IDs, flag logic and payload identities are not rewritten. Country-prefixed franchise clubs do not become national teams.
- Cricbuzz's published International matchType is retained internally to cover representative identities not yet in the country vocabulary. Both named national teams are checked before a Domestic/League/Women label; rising-star tournaments may be grouped as leagues.
- Other fully named teams are treated as domestic. Nameless/unknown rows are excluded and counted. Classification cannot promise every future supplier naming convention; add tested vocabulary when a new case is reported.
- No CREX or independent Cricinfo collection in automatic inventories. No CREX fallback in legacy Cricbuzz list chains. Existing direct CREX routes remain opt-in for compatibility with saved links; they are not automatic website providers. `/sources/status` remains a legacy diagnostic, not the configured inventory-source roster.
- No cross-provider score, ID or asset merging. Same-provider repeated IDs are removed. A designated-provider outage/omission can reduce coverage: do not silently substitute another source. Diagnostics list retrieval failures and policy exclusion counts.

Reported regression: India Women U19/England Women U19 (CB155815), India Women Under-19s/England Women Under-19s (ESPN1554273), CREX122S must produce only the Cricbuzz entry, regardless of ordinal/date/venue differences. The policy also applies consistently to live, recent and upcoming lists.

This changes match discovery only. Player biographies/career enrichment, rankings, archives, scorecards and legacy provider-specific saved URLs are not removed. Domestic Cricbuzz-only fixtures will intentionally no longer appear on the combined board when ESPN does not publish them; this is a consequence of strict source separation.
