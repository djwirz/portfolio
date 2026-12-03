# 15. A plain MIT file, with the scope stated in the README

Date: 2026-12-03
Status: Accepted. Supersedes the file layout in ADR 0014; its decision (MIT for the code, the record and writing reserved) stands.

## Context
ADR 0014 put a scope note above the MIT text in `LICENSE`. GitHub's detector reads that as no recognised licence (`NOASSERTION`), so the pinned repo still shows as unlicensed, which defeats the point.

## Options considered
1. **Keep the scope note in `LICENSE`.** The intent is clear to a human reader, but GitHub and the kit's scorer don't see MIT.
2. **Plain MIT `LICENSE`, scope in the README.** GitHub detects MIT. The MIT text's "associated documentation files" wording could be read to reach the record, so the README states the exclusion alongside it.
3. **A separate content licence file.** More files for the same statement.

## Decision
Option 2. `LICENSE` is the standard MIT text (the same file as token-keeper). The README's License section names what it covers and says the record, case studies, résumé PDF and site writing are copyright djwirz, all rights reserved.

## Consequences
- The repo shows MIT. The reservation of the record is stated but sits in the README, not the licence file, so it is weaker as a legal matter than a scoped licence. Dan accepted that to have the repo detected.
- If the record should be firmly reserved, a separate content licence or moving the record out of this repo would be the way; revisit then.
