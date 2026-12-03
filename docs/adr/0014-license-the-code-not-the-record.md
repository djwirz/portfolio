# 14. MIT for the code, all rights reserved for the record and writing

Date: 2026-12-03
Status: Accepted. Superseded by ADR 0015 (the file layout, not the intent).

## Context
This repo holds both the site's code and Dan's career record, case studies and résumé. The other project repos are MIT. The portfolio repo is pinned on the GitHub profile, and a public repo with no licence reads as unfinished (the kit's GitHub scorer flags it). But the record and the writing are Dan's own account of their work, not something to hand out for reuse, and a licence once published is hard to take back.

## Options considered
1. **MIT for everything.** Matches the other repos and is one file, but lets anyone republish the record and case studies.
2. **No licence.** Keeps everything reserved, but the repo shows as unlicensed and nobody can reuse even the site code.
3. **MIT for the code, content reserved.** The LICENSE file states its scope and the README says which paths are content.

## Decision
Option 3. `LICENSE` is the MIT text with a short scope note above it: the code in `src/`, `scripts/`, config and tests is MIT; the record paths (`portfolio.json`, `brag/`, `case-studies/`, `decisions/`, `reading/`), the résumé PDF and the site's wording are all rights reserved. The README's License section says the same.

## Consequences
- The repo shows a licence and the pin no longer looks unlicensed, while the record stays Dan's.
- The scope note changes the MIT text, so GitHub may not detect it as MIT; if so the licence badge is blank but the file stands, and the note can move to the README with a plain MIT file (a new ADR).
- Anyone adding content under a record path should know it is not covered; the scope note lists the paths.
- Revisit if Dan decides the record may be reused.
