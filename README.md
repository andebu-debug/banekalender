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

## Styret: klubbrom og overstyring
- Klikk på ledig tid (eller «+ Book klubbrommet») → passord → fyll ut skjema.
- Klikk på en økt → «Endre / overstyr» → passord.
- «Overstyr SB2» skjuler SB2-økter på samme bane og tid. Typen «Stengt / avlyst» viser banen som stengt.
- NB: Endringer her går ikke tilbake til SB2.

## Oppsett i Vercel (én gang)
1. Storage → Create Database → Upstash (Redis) → Free → Connect til prosjektet.
2. Settings → Environment Variables → ADMIN_PASSORD = passordet → Save.
3. Deployments → Redeploy.
