# Archive, match ordering and player profile expansion

## Ordering
Combined API inventories and the website matchboard use stable tiers: senior international, emerging/A/Lions, U19, PSL, other leagues, domestic, other. Age-group and representative classification precedes ICC/tour labels, so an U19 World Cup cannot displace senior international fixtures. PSL leads leagues, not internationals. Provider choice, IDs, flags and field ownership are unchanged. Unpublished categories cannot always be classified; original feed order is preserved within a tier.

## Historical fixtures
`GET /competitions/cb/:id/matches?year=YYYY` expands an existing year-discovered competition into its published match list. The competition must exist in that year's archive, and each fixture must carry that exact series ID. Results are chronological. No current fixtures, alternate seasons, fabricated results, or guessed archive IDs are substituted. This expands navigable match coverage beyond points tables, including competitions without tables; it does not promise every historical year is available. Old match detail availability remains provider-dependent.

## Player fallback
ESPN profiles already had independently identity-checked Cricbuzz career/biography fallback, plus direct Cricbuzz player routes. Improvements: use Cricbuzz HTML request headers and bounded timeout; tolerate one failed alias search when another exact name/full-DOB query succeeds; fill missing bowling/batting styles and role only after the existing exact name/DOB/provider-ID checks. ESPN values remain authoritative when present. Website portrait fallback now also runs after a failed lightweight summary instead of requiring summary success. No new image URL is generated or imported by this change.

Missing full DOB, ambiguous names, and unverifiable profile IDs remain unfilled. An ESPN ID must never be sent to a Cricbuzz route as though the namespaces were interchangeable.
