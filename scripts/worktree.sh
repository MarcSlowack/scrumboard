#!/usr/bin/env bash
# Maak een worktree voor een issue, zodat een tweede Claude-sessie apart kan werken.
#
# Gebruik: scripts/worktree.sh <issuenummer> <korte-omschrijving> [feat|fix]
# Voorbeeld: scripts/worktree.sh 31 paginatitel
#   maakt ../scrumboard-31 op branch feat/31-paginatitel, vanaf origin/main.
#
# Opruimen na de merge: git worktree remove ../scrumboard-31
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "Gebruik: $0 <issuenummer> <korte-omschrijving> [feat|fix]" >&2
  exit 1
fi

issue="$1"
slug="$2"
soort="${3:-feat}"

if ! [[ "$issue" =~ ^[0-9]+$ ]]; then
  echo "Het issuenummer moet een getal zijn." >&2
  exit 1
fi
if ! [[ "$slug" =~ ^[a-z0-9-]+$ ]]; then
  echo "Gebruik voor de omschrijving alleen kleine letters, cijfers en streepjes." >&2
  exit 1
fi
if [ "$soort" != "feat" ] && [ "$soort" != "fix" ]; then
  echo "De soort moet feat of fix zijn." >&2
  exit 1
fi

root="$(git rev-parse --show-toplevel)"
naam="$(basename "$root")"
map="$(dirname "$root")/${naam}-${issue}"
branch="${soort}/${issue}-${slug}"

git -C "$root" fetch --quiet origin main
git -C "$root" worktree add -b "$branch" "$map" origin/main
(cd "$map" && npm ci --silent)

echo
echo "Klaar. Start de tweede sessie in: $map"
echo "Branch: $branch"
