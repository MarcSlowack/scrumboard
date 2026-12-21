---
name: nieuwe-feature
description: Bouw een nieuwe feature van issue tot pull request volgens de werkstroom van de factory.
---

# Nieuwe feature

1. Lees het issue en de acceptatiecriteria. Ontbreken die, vraag ze eerst.
2. Schrijf een kort plan: welke bestanden, welke tests. Bij meer dan een halve dag werk: laat het
   plan goedkeuren.
3. Maak een branch `feat/<issue>-<korte-omschrijving>` vanaf een actuele `main`.
4. Schrijf eerst de test voor het gewenste gedrag, dan de code.
5. Draai `npm run check` tot alles groen is.
6. Verandert de database? Voeg een nieuwe migratie toe in `migrations/` en test lokaal met
   `npm run db:migrate:local`.
7. Commit met een duidelijke boodschap en open een pull request met het template. Link het issue
   met `Closes #<nummer>`.
