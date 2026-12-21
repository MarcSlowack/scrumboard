---
name: bugfix
description: Los een bug op door hem eerst met een test te reproduceren, dan te fixen en te bewijzen.
---

# Bugfix

1. Reproduceer de bug met een falende test. Lukt dat niet, beschrijf wat je probeerde en stop.
2. Maak een branch `fix/<issue>-<korte-omschrijving>`.
3. Los de oorzaak op, niet het symptoom. Houd de wijziging zo klein mogelijk.
4. Laat zien dat de nieuwe test nu slaagt en draai `npm run check`.
5. Open een pull request met de oorzaak, de fix en het bewijs (de test).
