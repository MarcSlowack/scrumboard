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

## Illustraties

De beelden staan als WebP in `public/huisstijl/`. Ze zijn op 22 december 2026 gemaakt met ElevenLabs
Image Gen, model Seedream 5.5, resolutie 2K, transparante achtergrond. Daarna zijn ze bijgesneden en
verkleind. De app roept ElevenLabs nooit aan.

Vaste stijltekst voor elke prompt:

> Two-colour risograph print illustration, deep blue ink (#2F45B5) and warm yellow ink (#FFC93C),
> visible paper grain, slight ink misregistration, bold simple shapes, thick off-white cut-out outline
> around the subject, transparent background, no text, no letters, no logos.

- `bever-bord` (4:3): "A sturdy, friendly beaver in a printer's apron pinning blank cards onto a wooden
  board."
- `bever-pauze` (1:1): "The same beaver sitting on a neat stack of logs, drinking from a mug, eyes half
  closed. Only the beaver, the logs and the mug, no other objects."
- `bever-archief` (1:1): "The same beaver sliding a blank card into a wooden drawer cabinet. Only the
  beaver, the cabinet and the card, no other objects."

Bij de laatste twee was `bever-bord` het voorbeeldbeeld, met voor de stijltekst: "Same beaver character
and same print style as the reference image." Doe dat ook bij nieuwe beelden, zodat het dezelfde bever
blijft.

## Vorm en toon

- Kaarten zijn gedrukte briefjes: een duidelijke rand en een harde schaduw in de kolomkleur. In
  de lijsten Backlog en Archive is die schaduw geel.
- Alle teksten in de app zijn Engels: kort en nuchter, met een knipoog in de lege staten (bijvoorbeeld
  "Nothing to do. The beaver is taking a break."). Foutmeldingen blijven zakelijk. De naam van de app
  is "Beaver@Work".
- Slepen: zodra je sleept, krijgt elke plek waar je mag loslaten een stippelrand in `--accent`. De plek
  waar de taak terechtkomt is geel en toont "Drop here". Plekken waar loslaten niet mag, worden gedimd.
