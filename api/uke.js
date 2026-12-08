// Mellomstasjon mellom nettsiden og SB2 (treningsøkt-oversikten).
// SB2 tillater ikke at nettsider henter dataene direkte (CORS),
// så denne funksjonen henter dem og sender dem videre.
//
// Bruk:  /api/uke          -> denne uka
//        /api/uke?uke=1    -> neste uke
//        /api/uke?uke=2    -> uka etter, osv.

const SB2_URL =
  'https://no-fotball.s2s.net/export_content.php?system=no_no/2581/1/all/pitches' +
  '&bits=0/0/5ddd55091b2c16bae58ccbd53515b7d9' +
  '&colours=FF0000/000080/FFF/3/standard/Verdana/14/bold/280/1' +
  '&team_id=-1&pitch_id=-1';

const MAX_UKER_FREM = 12;

function isoUke(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dag = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dag);
  const aarStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { uke: Math.ceil(((t - aarStart) / 86400000 + 1) / 7), aar: t.getUTCFullYear() };
}

function mandagOm(ukerFrem) {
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

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const frem = parseInt(req.query?.uke || '0', 10) || 0;
  if (frem < 0 || frem > MAX_UKER_FREM) {
    return res.status(200).json({ ok: false, grunn: 'ikke-tilgjengelig', frem });
  }

  try {
    const { uke, aar } = isoUke(mandagOm(frem));
    // SB2 vil ha uka på formen "52, 2026"
    const html = await hent(SB2_URL + '&week=' + encodeURIComponent(`${uke}, ${aar}`));
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ ok: true, frem, uke, aar, html });
  } catch (e) {
    return res.status(502).json({ ok: false, grunn: 'feil', melding: String(e.message || e) });
  }
};
