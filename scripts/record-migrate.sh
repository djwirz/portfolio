#!/bin/sh
# One-time migration (ADR 0013, docs/record-migration.md). Without --go it only checks and prints the plan.
#
#   sh scripts/record-migrate.sh                  preflight and plan, changes nothing
#   sh scripts/record-migrate.sh --go BACKUP_DIR  do it
#
# --go makes one change under ~/projects/documents: the folder `portfolio` is moved into BACKUP_DIR and a
# symlink to the record checkout takes its place. It never reads or touches documents/archive.
set -eu

DOCS="${RECORD_DOCS:-$HOME/projects/documents/portfolio}"
MAIN="${RECORD_MAIN:-$HOME/projects/portfolio}"
TARGET="${RECORD_TARGET:-$HOME/projects/portfolio-record}"
PATHS="portfolio.json brag/entries case-studies decisions"
go=0; BACKUP=""
if [ "${1:-}" = "--go" ]; then go=1; BACKUP="${2:-}"; [ -n "$BACKUP" ] || { echo "usage: record-migrate.sh --go BACKUP_DIR" >&2; exit 2; }; fi
fail() { echo "STOP: $*" >&2; exit 1; }

echo "Preflight"
[ -d "$DOCS" ] && [ ! -L "$DOCS" ] || fail "$DOCS is not a plain folder (already migrated?)"
[ ! -e "$TARGET" ] || fail "$TARGET already exists"
git -C "$MAIN" rev-parse --git-dir >/dev/null 2>&1 || fail "$MAIN is not a git checkout"
git -C "$MAIN" fetch -q origin main || fail "cannot fetch origin/main"
git -C "$MAIN" worktree list | grep -q '\[main\]' && fail "main is already checked out in a worktree; free it first"

# The documents record must already be on origin/main (runbook step 1), or the migration would lose edits.
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
# shellcheck disable=SC2086
git -C "$MAIN" archive origin/main $PATHS | tar -x -C "$T"
bad=0
for p in $PATHS; do diff -r "$T/$p" "$DOCS/$p" >/dev/null 2>&1 || { echo "  differs from origin/main: $p"; bad=1; }; done
[ "$bad" = 0 ] || fail "documents/portfolio has edits origin/main does not. Publish them first (runbook step 1), merge, and rerun."
echo "  documents/portfolio matches origin/main for: $PATHS"
echo "  brag/inbox files to carry over: $(find "$DOCS/brag/inbox" -type f 2>/dev/null | wc -l | tr -d ' ')"

cat <<PLAN

Plan
  1. tar czf ${BACKUP:-BACKUP_DIR}/documents-portfolio-<time>.tgz   (backup of $DOCS, verified by listing it)
  2. git -C $MAIN worktree add $TARGET main, then fast-forward to origin/main
  3. copy $DOCS/brag/inbox into $TARGET/brag/inbox (git-ignored)
  4. mv $DOCS to ${BACKUP:-BACKUP_DIR}/documents-portfolio-folder-<time>, then ln -s $TARGET $DOCS
  5. verify the paths the kit reads resolve through the symlink
PLAN
[ "$go" = 1 ] || { echo; echo "Dry run: nothing changed. Rerun with --go BACKUP_DIR after the go."; exit 0; }

mkdir -p "$BACKUP"; ts=$(date +%Y%m%d-%H%M%S)
tar czf "$BACKUP/documents-portfolio-$ts.tgz" -C "$(dirname "$DOCS")" "$(basename "$DOCS")"
n=$(tar tzf "$BACKUP/documents-portfolio-$ts.tgz" | wc -l | tr -d ' ')
[ "$n" -gt 0 ] || fail "backup is empty"
echo "1. backup: $BACKUP/documents-portfolio-$ts.tgz ($n entries)"

git -C "$MAIN" worktree add -q "$TARGET" main
git -C "$TARGET" merge -q --ff-only origin/main
echo "2. record checkout: $TARGET on $(git -C "$TARGET" branch --show-current)"

mkdir -p "$TARGET/brag/inbox"
[ -d "$DOCS/brag/inbox" ] && rsync -a "$DOCS/brag/inbox/" "$TARGET/brag/inbox/"
echo "3. inbox copied"

mv "$DOCS" "$BACKUP/documents-portfolio-folder-$ts"
ln -s "$TARGET" "$DOCS"
echo "4. $DOCS -> $(readlink "$DOCS")"

echo "5. verify"
for f in portfolio.json brag/entries brag/inbox case-studies decisions; do
  [ -e "$DOCS/$f" ] && echo "   ok  $f" || fail "missing through the symlink: $f"
done
python3 -I -c 'import json,sys; json.load(open(sys.argv[1]))' "$DOCS/portfolio.json" && echo "   ok  portfolio.json parses"
for p in $PATHS brag/inbox; do
  diff -r "$BACKUP/documents-portfolio-folder-$ts/$p" "$DOCS/$p" >/dev/null && echo "   ok  $p identical to the old folder" || echo "   note $p differs from the old folder"
done
git -C "$DOCS" status --short -- $PATHS | sed 's/^/   git: /'
echo "Done. To undo: rm $DOCS && mv $BACKUP/documents-portfolio-folder-$ts $DOCS"
