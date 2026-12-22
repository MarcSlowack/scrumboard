# Huisstijl: De drukkerij

Het scrumboard oogt als een zelfgedrukte affiche in twee inkten, blauw en geel. Een bever is de vaste
bewoner: die bouwt gestaag door, net als de factory.

## Kleuren

De kleuren staan als CSS-variabelen in `src/index.css`, in een lichte en een donkere versie.

- `--accent` (blauw) is voor knoppen, links en focusranden.
- `--geel` is een vlakkleur, nooit een tekstkleur. Tekst op geel gebruikt `--op-geel`.
- Elke kolom op het bord heeft een eigen `--kolomkleur`. De naam van de kolom blijft altijd zichtbaar.
- Nieuwe tekstkleuren halen minstens contrast 4,5:1 op `--bg` en `--paneel`.

## Letters

Koppen gebruiken Bricolage Grotesque, meegeleverd via `@fontsource-variable/bricolage-grotesque`. De
rest gebruikt het systeemlettertype. De app haalt geen lettertypes op bij andere servers.

## Vorm en toon

- Kaarten zijn gedrukte briefjes: een duidelijke rand en een harde schaduw in de kolomkleur.
- Teksten zijn kort en nuchter, met een knipoog in de lege staten. Foutmeldingen blijven zakelijk.
