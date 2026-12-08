# Banekalender – Andebu IL Fotball

Viser treningstider og kamper fra SB2 som en tydelig kalender (dag og uke).
Kun visning – ingen kan endre noe.

## Filer
- `index.html` – selve kalenderen
- `api/uke.js` – henter data fra SB2 (SB2 lar ikke nettsider hente direkte)

## Lenker du kan bruke
- `https://DIN-ADRESSE.vercel.app` – vanlig visning
- `?visning=uke` – åpner i ukevisning
- `?lag=Andebu Jenter 10 (2017)` – viser bare ett lag
- `?anlegg=Andebuhallen` – viser bare ett anlegg

## Lime inn på andebufotball.no (HTML-modul i Beaver Builder)
```html
<iframe src="https://DIN-ADRESSE.vercel.app/?visning=uke"
        style="width:100%;height:820px;border:0;border-radius:16px"
        loading="lazy" title="Banekalender"></iframe>
```
