# 13. The record lives in this repo; documents/portfolio is a symlink to it

Date: 2026-12-03
Status: Accepted. Supersedes ADR 0002's mirror (the one-repo decision itself stands). (An earlier draft of this workflow, a copy-and-publish command, was never merged.) ADR 0007's "no sync script, no mirror check" is moot: there is nothing to sync.

## Context
ADR 0002 kept `~/projects/documents/portfolio/` as the one place the record is edited and mirrored it into this repo. That made two homes, and drift between them (a record edit not yet on the site, or the other way). A one-command sync would reduce the cost but not the drift. Edits need to keep working from documents and profile sessions, and the ai-era-job-kit's scorers read `~/projects/documents/portfolio`, which must keep working. The kit is not changed.

## Options considered
1. **Keep the mirror and add a publish command.** Two homes, drift possible, a copy step.
2. **Symlink `documents/portfolio` to the main checkout (`~/projects/portfolio`).** No second copy, but that checkout is often on an old feature branch, so edits through the old path would land on the wrong branch, and publishing from it would undo newer record changes.
3. **Symlink to a dedicated checkout, `~/projects/portfolio-record`, a git worktree of this repo kept on `main`.** No second copy; the checkout is only used for the record, so it stays on `main`.

## Decision
Option 3.
- The record keeps its paths in the repo: `portfolio.json`, `brag/entries/`, `case-studies/`, `decisions/`. No churn in the site, the build or the kit's layout.
- `~/projects/documents/portfolio` becomes a symlink to `~/projects/portfolio-record`. Edits through either path are edits to the same working tree. The kit's `--portfolio` paths resolve through the symlink and see the layout they expect (`portfolio.json`, `brag/entries`, `brag/inbox`).
- **`brag/inbox/`** stays git-ignored and untracked. It exists only in the record checkout; Friday Setup writes there through the symlink. Existing files move over in the migration.
- **Publishing** is `pnpm record:publish` (`scripts/record.sh`): it copies the record's four paths from the record checkout into a temporary worktree cut from `origin/main`, builds, pushes `record/sync-<date>` and opens a PR. It never merges and touches no branch or uncommitted work. The copy is of the working tree into a branch, not a mirror: there is one source. A record change can equally be an ordinary branch and PR.
- **Keeping the checkout sane:** `record:status` warns if the record checkout is off `main` or behind `origin/main`; `record:publish` refuses in either case, because publishing from a stale tree would undo newer changes. After a merge, `pnpm record:update` resets the record paths (only if they equal `origin/main`) and fast-forwards.
- **Worktrees:** other worktrees and the main checkout are unaffected. The record checkout is one more worktree, used for the record only.
- The move was done once, by hand, on 2026-12-03: back up the old folder, create the worktree, carry `brag/inbox` over, replace the folder with the symlink, check that every record path is unchanged. The old folder was kept in a backup, not deleted. The one-off script is not kept in the repo.

## Consequences
- No copy step, no mirror, no drift. "Unpublished" means uncommitted or unmerged changes in one checkout, which `record:status` shows.
- Edits made through the old path are uncommitted until published, so a documents session can leave unpublished changes. Status shows them.
- `documents/` no longer holds a real folder at that path; its own `.gitignore` for the record goes with the old folder, into the backup.
- If the record folder is not a checkout of this repo, the commands refuse.
- **Revisit** if the record checkout and a feature branch edit the same record file often.
