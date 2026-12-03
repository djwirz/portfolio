# 12. `deployed` and `measured` statuses for projects without a public demo

Date: 2026-12-03
Status: Accepted. Extends ADR 0006 and ADR 0010.

## Context
ADR 0006 allows `live` in `artifacts[]`, meaning deployed at depth 2 or more. A review found that "Live" overstates two shapes of project: ones deployed on a host with no public demo to open (Token Keeper, FHIR over MCP), and one brought up for a demo window, measured and then destroyed (Coverage Check). A reader sees "Live" and expects something to click.

## Options considered
1. **Two new statuses, `deployed` and `measured`, allowed in `artifacts[]`.** The projects are still depth 2 or more with a case study, so they stay where the kit counts their skills as shipped work.
2. **Keep `live` and explain in the card text.** The badge is the first thing read, and it would stay wrong.
3. **Move them to `in_flight[]`.** Says the work isn't built, which is false, and drops their skills from the résumé.

## Decision
Option 1.
- **`live`**: deployed, with a public demo a reader can open. Label "Live".
- **`deployed`**: running on a host, but there is no public demo to open. Label "Deployed".
- **`measured`**: run and measured in a demo window, then taken down. Label "Built and measured".
- `deployed` and `measured` are valid only in `artifacts[]`, at depth 2 or more, and are rejected in `in_flight[]`. `side_projects[]` is unchanged.
- Order: Live, Deployed, Built and measured, Released, Building, Planned, Next.
- The project page says plainly that nothing is open to visit; the card shows only the badge.

Like the rest of the record, a status is edited in `documents/portfolio/portfolio.json` and mirrored here (ADR 0002). This change adds the statuses only; no card changes in the same PR.

## Consequences
- Existing records build unchanged; each card moves in its own record change.
- The kit still counts `deployed` and `measured` skills as shipped work, since they stay in `artifacts[]`.
- A project that is later torn down or put back up is a one-line status change, with nothing new to decide.
