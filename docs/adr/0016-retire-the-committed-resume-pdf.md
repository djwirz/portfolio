# 16. Retire the committed résumé PDF; /resume/ is the site's résumé

Date: 2026-12-07
Status: Accepted. Supersedes ADR 0011.

## Context
ADR 0011 committed a PDF of /resume/ because applications and the kit's resume scorer need a file. Applications turned out not to use it: each one has its own shorter résumé, made outside any git repo. The committed PDF is the full record at five pages, and every record change that touched /resume/ meant updating it as well as the page's snapshot. Where no browser was installed, that took a workflow run, a download and another commit.

## Options considered
1. **Keep the PDF and its check.** The upkeep stays, for a file the application process doesn't use.
2. **Commit a short résumé made by hand instead.** Reads better, but it is a second copy that nothing checks against the record.
3. **Remove the PDF.** /resume/ stays, built from the record, and prints from any browser.

## Decision
Option 3. The PDF, its script, its hash, the "Résumé PDF" workflow, the CI staleness check and the "Download PDF" links are removed. No résumé file is committed to this repo.

## Consequences
- A record change no longer needs a PDF step.
- A visitor who wants a file prints the page.
- `/dan-wirz-resume.pdf` stops resolving, so an old direct link to it breaks.
- The /resume/ snapshot test stays.
- **Revisit** if readers need a ready-made file: a script that builds a short résumé from the record would be the thing to weigh then.
