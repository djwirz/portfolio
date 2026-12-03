#!/bin/sh
# The record mirror (ADR 0002, ADR 0012): copy it in, compare it with main, publish it as a PR.
#
#   sh scripts/record.sh copy [DIR]           mirror the record into DIR (default: this checkout)
#   sh scripts/record.sh status [--check]     compare the source with origin/main; --check exits 1 on drift
#   sh scripts/record.sh publish [--dry-run]  copy into a temporary worktree cut from origin/main,
#                                             build, commit, push a branch and open a PR. Never merges.
#
# The source is RECORD_SRC, default ~/projects/documents/portfolio. It is only read.
# status and publish never touch the current checkout's files, branch or index.
set -eu

SRC="${RECORD_SRC:-$HOME/projects/documents/portfolio}"
RECORD_PATHS="portfolio.json brag/entries case-studies decisions"
ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"

die() { printf '%s\n' "$*" >&2; exit 2; }

need_src() {
  [ -f "$SRC/portfolio.json" ] || die "Record source not found: $SRC (no portfolio.json). Set RECORD_SRC to the record's folder."
}

# The one copy command. Mirrors the record into $1; never edits the source.
copy_to() {
  need_src
  rsync -a "$SRC/portfolio.json" "$1/"
  mkdir -p "$1/brag"
  rsync -a --delete "$SRC/brag/entries/" "$1/brag/entries/"
  rsync -a --delete "$SRC/case-studies/" "$1/case-studies/"
  rsync -a --delete "$SRC/decisions/" "$1/decisions/"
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
  need_src
  fetch_main
  d=$(drift)
  if [ -z "$d" ]; then
    echo "in sync: origin/main matches the record at $SRC"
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
  need_src
  fetch_main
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

  echo "Installing and building in a temporary worktree (this checkout is not touched)..."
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

sub="${1:-}"; [ $# -gt 0 ] && shift
case "$sub" in
  copy) need_src; copy_to "${1:-$ROOT}" ;;
  status) cmd_status "$@" ;;
  publish) cmd_publish "$@" ;;
  *) die "usage: record.sh copy [DIR] | status [--check] | publish [--dry-run]" ;;
esac
