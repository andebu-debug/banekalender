// Mellomstasjon mellom nettsiden og SB2 (treningsøkt-oversikten).
// SB2 tillater ikke at nettsider henter dataene direkte (CORS),
// så denne funksjonen henter dem og sender dem videre.
//
// Bruk:  /api/uke          -> denne uka
//        /api/uke?uke=1    -> neste uke (hvis SB2 støtter det)

const SB2_URL =
  'https://no-fotball.s2s.net/export_content.php?system=no_no/2581/1/all/pitches' +
  '&bits=0/0/5ddd55091b2c16bae58ccbd53515b7d9' +
  '&colours=FF0000/000080/FFF/3/standard/Verdana/14/bold/280/1';

const MAX_UKER_FREM = 8;

// Ulike måter SB2 kan tenkes å ta imot "hvilken uke". Vi prøver dem
// og husker den som virker. Virker ingen, vises bare denne uka.
const KANDIDATER = [
  (w, y, iso, nor) => `&week=${w}`,
  (w, y, iso, nor) => `&week=${w}&year=${y}`,
  (w, y, iso, nor) => `&uke=${w}&aar=${y}`,
  (w, y, iso, nor) => `&date=${iso}`,
  (w, y, iso, nor) => `&date=${nor}`,
  (w, y, iso, nor) => `&dato=${nor}`,
  (w, y, iso, nor) => `&d=${iso}`,
  (w, y, iso, nor) => `&day=${iso}`,
  (w, y, iso, nor) => `&start=${iso}`,
  (w, y, iso, nor) => `&startdate=${iso}`,
  (w, y, iso, nor) => `&from=${iso}`,
  (w, y, iso, nor) => `&weekno=${w}&year=${y}`,
  (w, y, iso, nor) => `&yw=${y}${String(w).padStart(2, '0')}`,
];
let fungerendeKandidat = null; // huskes så lenge funksjonen er "varm"
let ingenKandidatVirker = false;

function isoUke(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dag = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dag);
  const aarStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { uke: Math.ceil(((t - aarStart) / 86400000 + 1) / 7), aar: t.getUTCFullYear() };
}

function mandagOm(ukerFrem) {
  // Norsk tid holder fint for å finne riktig dag
  const naa = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Oslo' }));
  const d = new Date(Date.UTC(naa.getFullYear(), naa.getMonth(), naa.getDate()));
  const dag = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - (dag - 1) + 7 * ukerFrem);
  return d;
}

async function hent(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Andebu Fotball banekalender)' },
  });
  if (!r.ok) throw new Error('SB2 svarte ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  // Finn tegnsett så æ, ø og å blir riktige
  let tegnsett = (r.headers.get('content-type') || '').match(/charset=([\w-]+)/i)?.[1];
  if (!tegnsett) {
    const hode = buf.subarray(0, 2048).toString('latin1');
    tegnsett = hode.match(/charset=["']?([\w-]+)/i)?.[1] || 'utf-8';
  }
  try {
    return new TextDecoder(tegnsett.toLowerCase()).decode(buf);
  } catch {
    return new TextDecoder('utf-8').decode(buf);
  }
}

function ukeIHtml(html) {
  const m = html.match(/Uke\s*nr\.?\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const frem = Math.max(0, Math.min(MAX_UKER_FREM, parseInt(req.query?.uke || '0', 10) || 0));

  try {
    if (frem === 0) {
      const html = await hent(SB2_URL);
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
      return res.status(200).json({ ok: true, frem: 0, html });
    }

    const mandag = mandagOm(frem);
    const { uke, aar } = isoUke(mandag);
    const iso = mandag.toISOString().slice(0, 10);
    const nor = `${String(mandag.getUTCDate()).padStart(2, '0')}.${String(mandag.getUTCMonth() + 1).padStart(2, '0')}.${mandag.getUTCFullYear()}`;

    const rekkefolge =
      fungerendeKandidat !== null
        ? [fungerendeKandidat]
        : ingenKandidatVirker
        ? []
        : KANDIDATER.map((_, i) => i);

    for (const i of rekkefolge) {
      const html = await hent(SB2_URL + KANDIDATER[i](uke, aar, iso, nor));
      if (ukeIHtml(html) === uke) {
        fungerendeKandidat = i;
        res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=1800');
        return res.status(200).json({ ok: true, frem, html });
      }
    }
    if (fungerendeKandidat === null) ingenKandidatVirker = true;

    res.setHeader('Cache-Control', 's-maxage=3600');
    return res.status(200).json({ ok: false, frem, grunn: 'ikke-tilgjengelig', uke });
  } catch (e) {
    return res.status(502).json({ ok: false, grunn: 'feil', melding: String(e.message || e) });
  }
};
