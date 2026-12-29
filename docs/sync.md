# Sync: which project-repo PRs the record has caught up with

The record is only as current as the last project-repo PR somebody read. This table says where that was, per repo, so the next sync starts from a number and not from memory. Kept tiny on purpose (ADR 0007): a table, one query, no script.

**How to use it.** Before editing the record, list what merged since each row (below). When a record PR covers a repo, update that row in the same PR and list it under "Synced:" in the PR description.

## Last non-bot PR covered, per repo

As of the PR that added this file (2026-12-24), after the audit of that day. "Covered" means read and judged for the record, not that the record changed. Each number is the highest merged non-Dependabot PR in that repo on that date, from the query below. Repos the record does not list yet (parts-bin, pool-match and the others) have no row until a PR adds them.

| Repo | Last PR covered |
|---|---|
| holdfast | #31 |
| holdfast-ex | #36 |
| holdfast-web | #22 |
| bid-storm | #27 |
| token-keeper | #26 |
| fhir-over-mcp | #27 |
| coverage-check | #28 |
| synthetic-cohort | #11 |
| late-sync | #25 |
| respiratory-view | #18 |
| moonclock | #13 |
| crapless | #36 |
| rules-core | #7 |
| cartkit | #46 |
| rack-clock | #44 |
| rack-tournaments | #34 |

Repos with no row yet: `gh repo list djwirz --visibility public --no-archived --json name --jq '.[].name'` against the table.

## The query

```bash
# Merged non-bot PRs in one repo newer than the row's number (replace REPO and N)
gh pr list -R djwirz/REPO --state merged --limit 100 \
  --search "-author:app/dependabot" \
  --json number,title,mergedAt --jq '.[] | select(.number > N) | "\(.number)\t\(.mergedAt[:10])\t\(.title)"'
```

Use PR numbers, not dates: a date filter misses a PR merged on the cutoff day.

## What it won't catch

Pushes with no PR, tags and releases, repo settings, link rot (a demo going down), private repos, and whether a change deserves a card edit (most don't). Facts that drift without a PR (a tag, an ADR count) are checked by reading the repo when a card is edited.
