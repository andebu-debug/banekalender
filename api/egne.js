// Bookinger lagt inn av styret (klubbrom + overstyring av SB2).
// Lagres i Upstash Redis (kobles til i Vercel under "Storage").
// Passordet ligger i Vercel som ADMIN_PASSORD – aldri i koden.
//
// GET  /api/egne                        -> alle bookinger (alle kan se)
// POST /api/egne {handling:'sjekk'}     -> sjekk passord
// POST /api/egne {handling:'lagre'}     -> lagre ny/endret booking
// POST /api/egne {handling:'slett'}     -> slett booking

const NOKKEL = 'banekalender:bookinger';
const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TYPER = ['trening', 'kamp', 'mote', 'stengt', 'annet'];

async function db(kommando) {
  if (!DB_URL || !DB_TOKEN) throw new Error('Databasen er ikke koblet til ennå (Vercel → Storage).');
  const r = await fetch(DB_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + DB_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(kommando),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

async function hentAlle() {
  const raa = await db(['GET', NOKKEL]);
  try { return raa ? JSON.parse(raa) : []; } catch { return []; }
}

async function lagreAlle(liste) {
  // Rydd bort bookinger eldre enn 60 dager
  const grense = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
  const ryddet = liste.filter(b => b.dato >= grense).sort((a, b) => (a.dato + a.s).localeCompare(b.dato + b.s));
  await db(['SET', NOKKEL, JSON.stringify(ryddet)]);
  return ryddet;
}

function rensBooking(b) {
  const tekst = (v, max) => String(v || '').replace(/[<>]/g, '').trim().slice(0, max);
  const dato = String(b.dato || '');
  const s = Math.round(Number(b.s)), e = Math.round(Number(b.e));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dato)) throw new Error('Ugyldig dato.');
  if (!(s >= 0 && e <= 24 * 60 && e > s)) throw new Error('Ugyldig tid.');
  const bane = tekst(b.bane, 120);
  if (!bane) throw new Error('Velg bane eller rom.');
  return {
    id: tekst(b.id, 40) || Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    dato, s, e, bane,
    type: TYPER.includes(b.type) ? b.type : 'annet',
    lag: tekst(b.lag, 80),
    notat: tekst(b.notat, 200),
    overstyrer: !!b.overstyrer && bane !== 'Klubbrom',
    endret: new Date().toISOString(),
  };
}

// Enkel brems mot gjetting av passord
const forsok = new Map();
function forMangeForsok(ip) {
  const naa = Date.now();
  const liste = (forsok.get(ip) || []).filter(t => naa - t < 10 * 60000);
  forsok.set(ip, liste);
  return liste.length >= 10;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, bookinger: await hentAlle() });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, melding: 'Ikke tillatt.' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'ukjent';
    const fasit = process.env.ADMIN_PASSORD;

    if (!fasit) return res.status(500).json({ ok: false, melding: 'Passord er ikke satt opp i Vercel (ADMIN_PASSORD).' });
    if (forMangeForsok(ip)) return res.status(429).json({ ok: false, melding: 'For mange forsøk. Vent 10 minutter.' });
    if (body.passord !== fasit) {
      forsok.get(ip).push(Date.now());
      return res.status(401).json({ ok: false, melding: 'Feil passord.' });
    }

    if (body.handling === 'sjekk') return res.status(200).json({ ok: true });

    const alle = await hentAlle();
    if (body.handling === 'lagre') {
      const ny = rensBooking(body.booking || {});
      const liste = alle.filter(b => b.id !== ny.id);
      liste.push(ny);
      return res.status(200).json({ ok: true, bookinger: await lagreAlle(liste) });
    }
    if (body.handling === 'slett') {
      return res.status(200).json({ ok: true, bookinger: await lagreAlle(alle.filter(b => b.id !== body.id)) });
    }
    return res.status(400).json({ ok: false, melding: 'Ukjent handling.' });
  } catch (e) {
    return res.status(500).json({ ok: false, melding: String(e.message || e) });
  }
};
