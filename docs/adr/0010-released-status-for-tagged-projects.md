# 10. A `released` status for tagged projects that aren't deployed

Date: 2026-12-02
Status: Accepted. Extends ADR 0006.

## Context
synthetic-cohort has `v0.1.0` and `v0.2.0` tagged, and FHIR over MCP and Coverage Check install it from a pinned tag. It is finished enough to use, but it isn't deployed: it's a dataset, not a service, so it has no live URL. Its card still said Building.

ADR 0006 allows only `live | building | planned | next`. `live` means deployed at depth 2 or more, and only `artifacts[]` holds it. There was no honest word for "released, used by others, not deployed".

## Options considered
1. **A new status, `released`, allowed in `in_flight[]`.** One enum value, one label, one sort position. The entry stays in `in_flight[]`, so the kit still ignores it (ADR 0006's reason holds).
2. **Move it to `artifacts[]` as `live`.** Says something false (nothing is deployed), and the kit's résumé rebuilder, LinkedIn scorer and screen grader would count its skills as proven.
3. **Move it to `side_projects[]`.** It isn't made for its own sake: it exists to serve two projects here. It would also leave the lineup on home and /work/.

## Decision
Option 1.
- **`released`** means a tagged release exists and other work uses it, and nothing is deployed. The label is "Released".
- It is valid only in `in_flight[]`, at depth 0 or 1. `artifacts[]` still requires `live`; `side_projects[]` is unchanged.
- It sorts after Live and before Building: Live, Released, Building, Planned, Next.
- A project moves to `artifacts[]` only if it is deployed (live, depth 2 or more, with its URL), as ADR 0006 says.
- The card's wording says only what is true: released, the tag, and its existing evidence.

Like the rest of the record, the status is edited in `documents/portfolio/portfolio.json` and mirrored here (ADR 0002).

## Consequences
- The kit still sees only shipped work: `released` entries stay in `in_flight[]`.
- The build now accepts `released` in `in_flight[]` and rejects it anywhere else.
- Any later "tagged but not deployed" project uses the same status; nothing new to decide.
- If the kit later filters by depth everywhere, a new ADR can revisit where released projects live (as ADR 0006 notes for `in_flight[]`).
