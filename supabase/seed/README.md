# Seed data

Everything in the database's reference tables comes from the CSVs in [`data/`](data/). Edit the
CSVs, never the generated files.

```bash
npm run seed:generate   # CSVs → seed.sql + apps/mobile/src/data/seed.generated.json
npm run db:reset        # regenerate, then rebuild the local database (migrations + seed)
```

- **`seed.sql`** is run automatically by `supabase db reset` (see `sql_paths` in
  `supabase/config.toml`). It is idempotent: every row gets a deterministic UUID (v5 of
  `<table>:<slug>`) and uses `insert … on conflict (id) do update`, so re-running never duplicates.
- **`seed.generated.json`** is bundled into the mobile app so it can run in demo mode with no
  Supabase project configured.
- The generator validates everything (campus bounds, building references, hours format, feature
  types) and refuses to write if anything is wrong. CI fails if the generated files are stale.

## CSV conventions

| Column              | Format                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| `slug`              | Stable, unique, kebab-case. **Never rename** — it determines the row's UUID.          |
| `aliases`           | Semicolon-separated: `Bizzell;the library;main library`                               |
| `mon` … `sun`       | `HH:MM-HH:MM`, comma-separate split shifts, `closed`, `24h`, or blank for _unknown_.  |
| `building_slug`     | Must match a `slug` in `buildings.csv`.                                               |
| `lat`/`lng`         | WGS84 decimal degrees. Printers/dining may leave blank to use their building's point. |
| `accepts_meal_plan` | `true`, `false`, or blank for unknown.                                                |

Columns not in the database schema (`source`, `location_verified_by`, `verified_on`,
`surveyed_by`, `region`) are for tracking our own data work and are ignored by the generator.

## Where the data came from

| File                         | Source                                                                                                                                                                                                                                                                            | Status                                                                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `buildings.csv`              | OpenStreetMap building footprints inside the OU campus boundary (way 392003756), queried via Overpass on 2026-09-24. Coordinates are footprint centroids. Four buildings OSM doesn't name (Holmberg, Monnet, Zarrow, Cross Village) were added by hand with `source=approximate`. | 93 buildings. Pins have not been spot-checked on campus; the `approximate` ones are best guesses.                                                   |
| `printers.csv`               | [OU IT WEPA page](https://itsupport.ou.edu/TDClient/30/Unified/Requests/Service/85/WEPA), checked 2026-09-24. Joined to buildings by name; kiosks are placed at their building's centroid.                                                                                        | 32 of 37 Norman locations.                                                                                                                          |
| `dining_locations.csv`       | OpenStreetMap `amenity=restaurant/cafe/fast_food` inside the campus boundary. Hours are OSM `opening_hours`.                                                                                                                                                                      | Not re-verified against OU Housing & Food, so hours may be stale.                                                                                   |
| `accessibility_features.csv` | **Placeholder data** (`surveyed_by=placeholder`), generated for 40 major buildings so the accessibility layer, building details and assistant can be demonstrated. No physical survey was done.                                                                                   | Every row has a blank `verified_at`, so the app labels each one "Not yet verified in person". Replace with surveyed rows if anyone does the survey. |
| `study_spaces.csv`           | **Placeholder data** for Tier 2: plausible study spaces and hours in 11 buildings.                                                                                                                                                                                                | Not verified.                                                                                                                                       |

## Known gaps

The team decided not to verify data on campus, so these remain open. Pick any up if time allows.

- Sutton Hall, Rhyne Hall, Gittinger Hall and Adams Center are not on the map; we couldn't place
  them reliably.
- WEPA kiosks not mapped: Airport (NC210), Disability Resource Center, Research Parkway (College
  of Business), Adams Center, Couch Practice Center.
- Kiosks sit at their building's centroid, not at the actual entrance or floor.
- Building abbreviations are filled in only where we're fairly sure of OU's class-schedule code.
- Accessibility features and study spaces are placeholders (see above).
