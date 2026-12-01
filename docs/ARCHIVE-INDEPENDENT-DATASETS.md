# Independent archive discovery and scoreboard correction

The website scoreboard uses a white header and typographic current-side emphasis: confirmed batting team and score bold/dark, opposing side muted. No colored row panel, accent stripe or visible Batting badge. Accessible row labels retain current-side information. Unknown current side leaves neutral typography; existing conservative provider-ID checks remain.

GET /competitions/archive/datasets discovers JSON ZIP datasets from Cricsheet's published downloads tables. It preserves Cricsheet IDs and exact same-origin download URLs; does not fabricate year mappings, scorecard routes, standings or counterpart IDs. Recent-only bundles are excluded. Cricsheet failures are separate from existing competition archive failures. Publisher coverage and withheld-match policies apply. The website clearly separates these external datasets from year/category-filtered competition results. Name search applies to both sections.

This adds one independent source, not a claim that all board/associate/historical archives are integrated. Existing official PCB historical snapshots remain exact-season fallbacks; Cricbuzz historical fixtures remain in their own namespace. Further board and associate adapters require individually verified parsers and rights/coverage review.

Validation: API parser rejects foreign hosts, query-bearing URLs and missing data, deduplicates downloads and preserves explicitly published gender. No new image assets.
