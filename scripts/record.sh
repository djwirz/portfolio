#!/bin/sh
# The record lives in this repo (ADR 0013). ~/projects/documents/portfolio is a symlink to the checkout that
# holds it, so edits made through that path are edits to this repo's working tree. These commands turn those
# edits into a PR without touching any branch or uncommitted work.
#
#   sh scripts/record.sh status [--check]     what differs from origin/main (and warnings); --check exits 1 on drift
#   sh scripts/record.sh publish [--dry-run]  copy the working-tree record into a temporary worktree cut from
#                                             origin/main, build, commit, push a branch, open a PR. Never merges.
#   sh scripts/record.sh update               after the PR is merged: bring the record checkout up to origin/main
#
# The record checkout is RECORD_SRC, default ~/projects/documents/portfolio (resolved through the symlink).
# Its record files (portfolio.json, brag/entries, case-studies, decisions) are only read, except by update.
set -eu

SRC="${RECORD_SRC:-$HOME/projects/documents/portfolio}"
RECORD_PATHS="portfolio.json brag/entries case-studies decisions"

die() { printf '%s\n' "$*" >&2; exit 2; }

[ -f "$SRC/portfolio.json" ] || die "Record not found: $SRC (no portfolio.json). Set RECORD_SRC to the record checkout. If ~/projects/documents/portfolio is still a plain folder, see docs/record-migration.md."
SRC=$(cd -P "$SRC" && pwd)
[ "$(git -C "$SRC" rev-parse --show-toplevel 2>/dev/null)" = "$SRC" ] || die "$SRC is not the root of a git checkout of this repo. See docs/record-migration.md."
ROOT=$SRC
cd "$ROOT"

# Copies the record's files out of the checkout into $1. Only these paths; brag/inbox is never copied.
copy_to() {
  rsync -a "$SRC/portfolio.json" "$1/"
  mkdir -p "$1/brag"
  rsync -a --delete "$SRC/brag/entries/" "$1/brag/entries/"
  rsync -a --delete "$SRC/case-studies/" "$1/case-studies/"
  rsync -a --delete "$SRC/decisions/" "$1/decisions/"
}

# Warnings about the record checkout. Prints nothing when it is on main and up to date.
checkout_warnings() {
  br=$(git branch --show-current)
  [ "$br" = "main" ] || echo "WARNING: the record checkout ($SRC) is on '${br:-a detached HEAD}', not main. Edits made through ~/projects/documents/portfolio land on that branch. Run: git -C $SRC switch main"
  if ! git merge-base --is-ancestor origin/main HEAD 2>/dev/null; then
    echo "WARNING: the record checkout is behind origin/main, so its record files may be older than the site's. Run: git -C $SRC switch main && git -C $SRC pull --ff-only"
  fi
  link="$HOME/projects/documents/portfolio"
  if [ -L "$link" ] && [ "$(cd -P "$link" && pwd)" != "$SRC" ]; then
    echo "WARNING: $link points to $(cd -P "$link" && pwd), not $SRC."
  fi
}

fetch_main() { git fetch -q origin main || die "Could not fetch origin/main."; }

# Prints "M path" / "A path" / "D path": what the source would change on origin/main.
# Uses a scratch directory and a scratch index, so nothing here is touched.
drift() {
  _t=$(mktemp -d)
  # shellcheck disable=SC2086
  git archive origin/main .gitignore $RECORD_PATHS | tar -x -C "$_t"
  copy_to "$_t"
  _gd=$(git rev-parse --absolute-git-dir)
  (
    cd "$_t"
    export GIT_DIR="$_gd" GIT_WORK_TREE="$_t" GIT_INDEX_FILE="$_t/.index"
    git read-tree origin/main
    # shellcheck disable=SC2086
    git add -A -- $RECORD_PATHS
    git diff --cached --name-status origin/main
  ) | tr '\t' ' '
  rm -rf "$_t"
}

cmd_status() {
  check=0; [ "${1:-}" = "--check" ] && check=1
  fetch_main
  w=$(checkout_warnings)
  d=$(drift)
  [ -n "$w" ] && printf '%s\n' "$w"
  if [ -z "$d" ]; then
    echo "in sync: origin/main matches the record at $SRC"
    [ -n "$w" ] && [ "$check" = 1 ] && exit 1
    exit 0
  fi
  echo "The site is behind the record. $(printf '%s\n' "$d" | wc -l | tr -d ' ') file(s) differ from origin/main (A added, M changed, D removed):"
  printf '%s\n' "$d" | sed 's/^/  /'
  echo "Run: pnpm record:publish"
  [ "$check" = 1 ] && exit 1
  exit 0
}

cmd_publish() {
  dry=0; [ "${1:-}" = "--dry-run" ] && dry=1
  fetch_main
  git merge-base --is-ancestor origin/main HEAD || die "Refusing to publish: the record checkout is behind origin/main, so publishing would undo newer changes. Run: git -C $SRC switch main && git -C $SRC pull --ff-only"
  [ "$(git branch --show-current)" = "main" ] || die "Refusing to publish: the record checkout is not on main. Run: git -C $SRC switch main"
  T=$(mktemp -d)
  WT="$T/wt"
  branch=""; pushed=0
  trap 'cd "$ROOT"; git worktree remove --force "$WT" >/dev/null 2>&1 || true; git worktree prune; [ -n "$branch" ] && [ "$pushed" = 0 ] && git branch -D "$branch" >/dev/null 2>&1; rm -rf "$T"' EXIT
  git worktree add -q --detach "$WT" origin/main

  branch="record/sync-$(date +%F)"
  if git show-ref -q --verify "refs/heads/$branch" || git ls-remote --exit-code --heads origin "$branch" >/dev/null 2>&1; then
    branch="$branch-$(date +%H%M)"
  fi

  cd "$WT"
  git switch -q -c "$branch"
  copy_to "$WT"
  # shellcheck disable=SC2086
  git add -A -- $RECORD_PATHS
  if git diff --cached --quiet; then
    echo "nothing to publish: origin/main already matches the record."
    exit 0
  fi
  changes=$(git diff --cached --name-status | tr '\t' ' ')
  names=$(git diff --cached --name-only)
  total=$(printf '%s\n' "$names" | wc -l | tr -d ' ')
  short=$(printf '%s\n' "$names" | head -3 | sed 's|.*/||' | paste -sd, - | sed 's/,/, /g')
  [ "$total" -gt 3 ] && short="$short, +$((total - 3)) more"
  msg="Record sync: $short"

  echo "Installing and building in a temporary worktree (the record checkout is not touched)..."
  log="$T/build.log"
  if ! { pnpm install --frozen-lockfile && pnpm build; } >"$log" 2>&1; then
    tail -40 "$log" >&2
    echo "Build failed (a broken record or private data fails here). Nothing was committed or pushed." >&2
    exit 1
  fi
  build_note="\`pnpm install --frozen-lockfile\` and \`pnpm build\` passed (typecheck, build and the record checks in src/lib/record.ts)."

  # The committed résumé PDF must match /resume/ (ADR 0011).
  pdf_note=""
  if ! pnpm resume:pdf --check --no-build >"$T/pdf.log" 2>&1; then
    if RESUME_MAX_PAGES="${RESUME_MAX_PAGES:-5}" pnpm resume:pdf --no-build >"$T/pdf2.log" 2>&1; then
      git add public/dan-wirz-resume.pdf docs/resume-pdf.sha256
      pdf_note="The résumé text changed, so the PDF was regenerated and is part of this PR."
    else
      pdf_note="**The résumé PDF is stale** (the record changed /resume/) and no browser was available to regenerate it: CI's PDF check will fail until it is. Run the \"Résumé PDF\" workflow or \`pnpm resume:pdf\` on this branch."
    fi
  fi

  git commit -q -m "$msg" -m "Copied from the record source with scripts/record.sh (pnpm record:publish)."
  echo "Committed on $branch: $msg"
  printf '%s\n' "$changes" | sed 's/^/  /'
  [ -n "$pdf_note" ] && echo "$pdf_note"

  if [ "$dry" = 1 ]; then
    echo "Dry run: stopped before push and PR. The temporary worktree is removed."
    exit 0
  fi

  body="$T/body.md"
  {
    echo "The record in \`documents/portfolio/\` has changed; this mirrors it (ADR 0002). Made by \`pnpm record:publish\` in a temporary worktree cut from \`origin/main\`."
    echo
    echo "Files (A added, M changed, D removed):"
    echo
    printf '%s\n' "$changes" | sed 's/^\(.\) \(.*\)$/- `\1` \2/'
    echo
    echo "Build: $build_note"
    [ -n "$pdf_note" ] && { echo; echo "$pdf_note"; }
    echo
    echo "Read the diff before merging: the record becomes public when this lands."
  } >"$body"

  git push -q -u origin "$branch"
  pushed=1
  gh pr create --base main --head "$branch" --title "$msg" --body-file "$body"
}

# After the PR is merged: the working-tree record now equals origin/main, so reset those paths and fast-forward.
cmd_update() {
  fetch_main
  d=$(drift)
  if [ -n "$d" ]; then
    printf '%s\n' "$d" | sed 's/^/  /'
    die "Not updating: the record still differs from origin/main (the PR may not be merged yet, or there are newer edits). Nothing was changed."
  fi
  [ "$(git branch --show-current)" = "main" ] || die "Not updating: the record checkout is not on main. Run: git -C $SRC switch main"
  # shellcheck disable=SC2086
  git restore --source=HEAD --staged --worktree -- $RECORD_PATHS
  git clean -fdq -- $RECORD_PATHS
  git merge --ff-only origin/main
}

sub="${1:-}"; [ $# -gt 0 ] && shift
case "$sub" in
  update) cmd_update ;;
  status) cmd_status "$@" ;;
  publish) cmd_publish "$@" ;;
  *) die "usage: record.sh status [--check] | publish [--dry-run] | update" ;;
esac
