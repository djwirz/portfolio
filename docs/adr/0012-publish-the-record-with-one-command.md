# 12. Publish the record with one command

Date: 2026-12-03
Status: Accepted. Narrows ADR 0007's "one copy command in the README, which Claude runs in a PR". The mirror itself (ADR 0002) stands.

## Context
ADR 0007 kept the mirror to one copy command and expected the record to change rarely. It now changes often (PRs for wording, statuses and new projects), and each time the steps were by hand: copy, build, branch, commit, push, open a PR. Doing them in the working checkout also risks mixing the sync with other work in progress.

## Options considered
1. **Keep the manual steps.** No new code, but clumsy and easy to get wrong.
2. **A scheduled job or CI check that syncs.** CI can't see `documents/` (the reason ADR 0007 dropped the mirror check), and a bot pushing to a repo where Dan approves every change was already rejected (ADR 0011, option 4).
3. **One small shell script with three commands,** run locally by Dan or by Claude: `copy` (the existing copy), `status` (compare with `origin/main`) and `publish` (do the sync in a temporary worktree and open a PR).

## Decision
Option 3: `scripts/record.sh`, POSIX sh, no dependencies, behind `pnpm record:copy`, `record:status` and `record:publish`, with a `/publish-record` skill for Claude Code.
- The copy command lives only in the script; all three commands use it. The mirror rule is unchanged: mirrored files change only through the copy.
- `publish` works in a temporary worktree cut from `origin/main`, so the current branch and uncommitted work are never touched. It builds there (the record checks fail on a broken record or private data) and pushes nothing if the build fails.
- It opens a PR and never merges. Merging stays Dan's decision, and it is what makes the record public.
- It changes no GitHub setting.

## Consequences
- The normal path after a record change is `pnpm record:publish`; `record:copy` stays for previewing locally.
- If the record changes /resume/, the script regenerates the PDF when a Chromium browser is installed (ADR 0011) and otherwise says in the PR that it is stale.
- **Revisit** if a second machine or contributor needs this, or if the script grows past a page or two.
