import { demoOver, closedPage } from '../../shared/closed.js';
// TJC demo — public website worker.
// Serves the static site, builds the church data live from the database,
// accepts event requests from branches, and serves uploaded photos.

const J = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });

async function ensureSeed(env) {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM churches').first();
  if (r && r.n > 0) return;
  const res = await env.ASSETS.fetch('https://assets.local/data/seed.json');
  const rows = await res.json();
  const now = new Date().toISOString();
  const stmt = env.DB.prepare(
    `INSERT OR IGNORE INTO churches (id,no,name,type,state,zone,subzone,address,lat,lon,kodlokasi,services,info,contact,social,photo,coord_source,status,notes,updated_at,updated_by)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,NULL,NULL,'[]',?13,?14,?15,?16,?17,'seed')`
  );
  await env.DB.batch(
    rows.map((p) =>
      stmt.bind(p.id, p.no, p.name, p.type, p.state, p.zone, p.subzone, p.address, p.lat, p.lon, p.kodlokasi,
        JSON.stringify(p.services || []), p.photo, p.coord_source, p.status, p.notes, now)
    )
  );
}

function parseJSON(s, d) { try { return s ? JSON.parse(s) : d; } catch { return d; } }

async function geojson(env) {
  await ensureSeed(env);
  const { results } = await env.DB.prepare('SELECT * FROM churches WHERE deleted_at IS NULL ORDER BY no').all();
  const features = results.map((c) => {
    const p = {
      id: c.id, no: c.no, name: c.name, type: c.type, state: c.state, zone: c.zone, subzone: c.subzone,
      address: c.address, kodlokasi: c.kodlokasi,
      kodlokasi_url: c.kodlokasi ? 'https://map.kodlokasi.my/' + c.kodlokasi : null,
      services: parseJSON(c.services, []), info: infoArr(c.info), contact: c.contact, social: parseJSON(c.social, []),
      photo: c.photo, photo_pos: c.photo_pos || null, coord_source: c.coord_source, status: c.lat ? 'Located' : 'Awaiting coordinates',
      notes: c.notes, lat: c.lat, lon: c.lon,
    };
    return { type: 'Feature', id: c.id, geometry: c.lat ? { type: 'Point', coordinates: [c.lon, c.lat] } : null, properties: p };
  });
  return J({ type: 'FeatureCollection', metadata: { version: 'Live demo', date: new Date().toISOString().slice(0, 10) }, features });
}

async function events(env) {
  const { results } = await env.DB.prepare("SELECT * FROM events WHERE status='approved' ORDER BY s").all();
  return J(results.map((e) => ({ id: 'd' + e.id, live: true, type: e.type || 'special', s: e.s, e: e.e, time: e.time || '', site: e.site, t: e.title, img: e.artwork || null })));
}

async function eventRequest(request, env) {
  let b;
  try { b = await request.json(); } catch { return J({ error: 'Invalid request' }, 400); }
  if (b.hp) return J({ ok: true }); // spam trap
  const title = String(b.title || '').trim().slice(0, 120);
  const start = String(b.start || ''), end = String(b.end || ''), site = String(b.site || '').slice(0, 12);
  if (!title || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(start) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(end) || end <= start)
    return J({ error: 'Please fill in every field correctly.' }, 400);
  let artwork = null;
  if (b.art) {
    const m = /^data:image\/(jpeg|png);base64,(.+)$/.exec(b.art);
    if (!m) return J({ error: 'Artwork must be a JPG or PNG image.' }, 400);
    const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    if (bytes.length > 1.5 * 1024 * 1024) return J({ error: 'Artwork is too large.' }, 400);
    const key = `ev/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${m[1] === 'png' ? 'png' : 'jpg'}`;
    await env.MEDIA.put(key, bytes, { metadata: { type: 'image/' + m[1] } });
    artwork = '/media/' + key;
  }
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO events (title,type,s,e,time,site,artwork,status,submitted_by,created_at) VALUES (?1,'special',?2,?3,?4,?5,?6,'pending','public form',?7)"
  ).bind(title, start.slice(0, 10), end.slice(0, 10), start.slice(11, 16) + ' – ' + end.slice(11, 16), site, artwork, now).run();
  return J({ ok: true });
}

async function media(path, env) {
  const key = decodeURIComponent(path.slice('/media/'.length));
  const { value, metadata } = await env.MEDIA.getWithMetadata(key, { type: 'arrayBuffer' });
  if (!value) return new Response('Not found', { status: 404 });
  return new Response(value, { headers: { 'content-type': (metadata && metadata.type) || 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
}

function infoArr(v) { if (!v) return []; try { const a = JSON.parse(v); if (Array.isArray(a)) return a; } catch {} return [{ title: '', text: String(v) }]; }

export default {
  async fetch(request, env) {
    if (demoOver(env)) return closedPage(env);
    const url = new URL(request.url);
    const p = url.pathname;
    try {
      if (p === '/data/tjc_locations.geojson') return await geojson(env);
      if (p === '/data/seed.json') return new Response('Not found', { status: 404 });
      if (p === '/api/events' && request.method === 'GET') return await events(env);
      if (p === '/api/events/request' && request.method === 'POST') return await eventRequest(request, env);
      if (p.startsWith('/media/')) return await media(p, env);
    } catch (err) {
      return J({ error: 'Server error', detail: String(err && err.message || err) }, 500);
    }
    return env.ASSETS.fetch(request);
  },
};
