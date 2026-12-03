---
name: publish-record
description: Publish a change to the record (~/projects/documents/portfolio/) to the site repo as a PR. Use when the user types /publish-record or asks to sync, mirror or publish the record.
disable-model-invocation: true
---

# Publish the record

The record lives in this repo; `~/projects/documents/portfolio` is a symlink to its checkout `~/projects/portfolio-record` (ADR 0013). Never touch anything else under `~/projects/documents`, or `~/projects/ai-era-job-kit`.

1. Run `pnpm record:status` and show the user what it prints: "in sync", or the list of changed files (A added, M changed, D removed). It compares the record checkout's working tree with `origin/main`, changes nothing, and warns if that checkout is off `main` or behind. Fix a warning before publishing.
2. If it says "in sync", say so and stop.
3. Otherwise ask for a go. Read the changed files if the user wants them summarized; the record becomes public when the PR merges.
4. On a go, run `pnpm record:publish`. It copies the record's files into a temporary worktree cut from `origin/main`, so no branch or uncommitted work is touched. It runs the install and `pnpm build` (a broken record or private data fails the build and nothing is pushed), commits, pushes `record/sync-<date>` and opens a PR. It never merges.
5. Report the PR link and the build result. If the script printed that the résumé PDF is stale, say so. Bind the PR with the ccd_pr tools if they are available. Leave the merge to the user. After they merge it, `pnpm record:update` brings the record checkout up to date.

`pnpm record:publish --dry-run` stops before the push and the PR, to see what would be sent.

## Any session that reads the record

Run `pnpm record:status` first and say if the site is behind the record, so nobody works from a stale mirror.
