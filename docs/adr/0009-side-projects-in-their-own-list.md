# 9. Side projects go in `side_projects[]` and show only on the Workbench

Date: 2026-11-30
Status: Accepted. Extends ADR 0006.

## Context
Dan has projects made for their own sake (Crapless is the first) that don't back a career story. Listed beside the work, they dilute it: the home page says each project rebuilds an employer problem, and the résumé listed Crapless as proof.

ADR 0006 found that the kit's scripts read `artifacts[]` and ignore top-level keys they don't know.

## Options considered
1. **A `side` flag on entries in `artifacts[]`.** The site could filter on it, but the kit ignores unknown fields, so its résumé rebuilder, LinkedIn scorer and screen grader would still treat the project as career proof.
2. **A sibling list, `side_projects[]`.** The kit ignores it with no change to the kit.
3. **A site-only data file.** Splits the record in two, against "one record, many views".

## Decision
Option 2, with the same entry shape as `artifacts[]`.
- The site shows `side_projects[]` on `/workbench/`, linked in the header after Work. Not on home, `/work/`, `/recruiters/` or `/resume/`.
- Each keeps a page at `/work/<slug>/`, so a project that moves between lists keeps its address.
- The build requires a status ("live" at depth 2 or more, otherwise depth 0 or 1) and an empty `backs`.
- A side project is listed once it has a repo.

## Consequences
- The kit no longer sees side projects: not on a rebuilt résumé, not counted as proven skills, not expected to be pinned, and their live links aren't checked by `portfolio_audit.py`. Checking those links is by hand.
- A skill only a side project uses stops showing as proven (for Crapless: WebSockets, and React outside the work history).
- The kit's portfolio scorer reads up to five linked pages whose address contains words like "work"; `/workbench/` matches, so it takes one of those.
