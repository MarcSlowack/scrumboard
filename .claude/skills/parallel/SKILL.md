---
name: parallel
description: Werk met meerdere Claude-sessies tegelijk aan aparte taken, elk in een eigen worktree of via @claude in GitHub.
---

# Parallel werken

Twee manieren, kies wat past.

## A. Lokaal, met worktrees

1. Maak per taak een issue met acceptatiecriteria.
2. Maak per issue een worktree: `scripts/worktree.sh <issue> <korte-omschrijving>`. Dat geeft een
   map `../scrumboard-<issue>` op branch `feat/<issue>-...`, vanaf de nieuwste `main`.
3. Start in elke map een eigen Claude Code-sessie. Elke sessie werkt alleen in haar eigen map.
4. Elke sessie volgt de gewone werkstroom: tests, `npm run check`, pull request.
5. Ruim na de merge op: `git worktree remove ../scrumboard-<issue>`.

## B. In GitHub, met @claude

Schrijf twee issues met `@claude` en acceptatiecriteria. Elk issue start een eigen run op een
eigen branch. Marc opent de pull requests via de link "Create PR".

## Regels

- Kies taken die verschillende bestanden raken. Raken ze toch hetzelfde bestand, merge dan eerst
  de ene en werk de andere bij met `main`.
- Twee sessies die elk een migratie toevoegen kunnen hetzelfde nummer kiezen. Hernummer de
  tweede voor de merge.
- Nooit twee sessies in dezelfde map.
