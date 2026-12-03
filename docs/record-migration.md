# Moving the record's home to this repo (ADR 0013)

Run once. Nothing here is run automatically. Written for Dan, or a session Dan has told to go.

## Before
1. **Publish what only documents has.** `pnpm record:status` (once migrated) or the old `record:publish` shows edits in `~/projects/documents/portfolio` that `origin/main` doesn't have. Publish them in a PR and merge it. The migration script refuses to run while the two differ, so no edit can be lost.
2. Read the diff in that PR. It is the record becoming public.

## Run
```bash
sh scripts/record-migrate.sh                                  # preflight and plan; changes nothing
sh scripts/record-migrate.sh --go "<backup folder>"           # after the go
```
`--go` does, in order:
1. Backs up `~/projects/documents/portfolio` to a tarball in the backup folder and lists it to check it isn't empty.
2. Creates `~/projects/portfolio-record` as a worktree of this repo on `main`, fast-forwarded to `origin/main`.
3. Copies `brag/inbox/` (git-ignored raw pulls) into it.
4. Moves the old folder into the backup folder (not deleted) and puts a symlink `~/projects/documents/portfolio -> ~/projects/portfolio-record` in its place. This is the only change under `~/projects/documents`; `documents/archive` is not read or touched.
5. Checks that `portfolio.json`, `brag/entries`, `brag/inbox`, `case-studies` and `decisions` resolve through the symlink, that `portfolio.json` parses, and that each record path is identical to the old folder. The kit's scorers take `--portfolio <path>/portfolio.json` and read `brag/` beside it, so they see the same layout.

## After
- `pnpm record:status` in this repo should say "in sync" with no warnings.
- Undo: `rm ~/projects/documents/portfolio && mv <backup folder>/documents-portfolio-folder-<time> ~/projects/documents/portfolio`.
- Keep `~/projects/portfolio-record` on `main`. After a record PR merges, `pnpm record:update`.
