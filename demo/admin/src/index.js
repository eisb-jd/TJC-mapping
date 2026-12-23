import { demoOver, closedPage } from '../../shared/closed.js';
// TJC demo — admin worker.
// The whole admin address is protected by Cloudflare Access (email one-time code).
// This worker also checks the signed-in email against ALLOWED_EMAILS.

const J = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const KL = 'https://api.kodlokasi.my/api/v1';
const ZONES = ['West Coast', 'Interior', 'East Coast', 'Labuan', 'Sarawak'];
const TYPES = ['Church', 'Prayer House'];
const SOCIAL = ['facebook', 'instagram', 'tiktok', 'youtube', 'whatsapp', 'x', 'website'];

function who(request, env) {
  const email = (request.headers.get('cf-access-authenticated-user-email') || '').toLowerCase();
  const allowed = (env.ALLOWED_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  return email && allowed.includes(email) ? email : null;
}

async function audit(env, email, action, target, detail) {
  await env.DB.prepare('INSERT INTO audit (at,who,action,target,detail) VALUES (?1,?2,?3,?4,?5)')
    .bind(new Date().toISOString(), email, action, target, detail ? String(detail).slice(0, 500) : null).run();
}

function detectSocial(u){u=String(u||'').trim();if(!u)return null;if(/^[+\d][\d\s-]{6,}$/.test(u))return{platform:'whatsapp',url:'https://wa.me/'+u.replace(/[^\d]/g,'').replace(/^0/,'60')};
  if(!/^(https?:|tel:|mailto:)/i.test(u))u='https://'+u.replace(/^\/+/,'');let h='';try{h=new URL(u).hostname.toLowerCase().replace(/^(www|m|mobile|web)\./,'')}catch(e){return null}
  const R=[['facebook',/(^|\.)(facebook\.com|fb\.com|fb\.me|fb\.watch)$/],['instagram',/(^|\.)(instagram\.com|instagr\.am)$/],['tiktok',/(^|\.)tiktok\.com$/],['youtube',/(^|\.)(youtube\.com|youtu\.be)$/],['whatsapp',/(^|\.)(wa\.me|whatsapp\.com)$/],['x',/(^|\.)(x\.com|twitter\.com)$/]];
  const m=R.find(r=>r[1].test(h));return{platform:m?m[0]:'website',url:u}}
function cleanPos(v) {
  const n = String(v || '').trim().split(/\s+/).map(Number);
  if (n.length !== 3 || n.some((x) => !Number.isFinite(x))) return null;
  const [x, y, z] = [Math.min(100, Math.max(0, n[0])), Math.min(100, Math.max(0, n[1])), Math.min(3, Math.max(1, n[2]))];
  return x === 50 && y === 50 && z === 1 ? null : `${+x.toFixed(1)} ${+y.toFixed(1)} ${+z.toFixed(2)}`;
}
function cleanInfo(v) {
  let a = v;
  if (typeof v === 'string') { try { a = JSON.parse(v); } catch { a = v.trim() ? [{ title: '', text: v }] : []; } }
  if (!Array.isArray(a)) return null;
  a = a.slice(0, 15).map((x) => ({ title: String(x.title || '').trim().slice(0, 120), text: String(x.text || '').trim().slice(0, 5000) })).filter((x) => x.title || x.text);
  return a.length ? JSON.stringify(a) : null;
}
const HOW = { ll: 'latitude/longitude pasted', plus: 'Google Plus Code', map: 'pin placed on map', kod: 'KodLokasi code' };
function locSource(b) {
  const mon = new Date().toLocaleString('en-GB', { month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' });
  return `Church-confirmed, ${mon}: entered on admin site (${HOW[b && b.loc_how] || 'pin placed on map'})`;
}
async function ensureKod(env, c) {
  if (c.lat == null || c.kodlokasi) return;
  try { const d = await kl(env, `/search?lat=${c.lat}&lng=${c.lon}`); c.kodlokasi = d.kod || d.kodlokasiCode || null; } catch (e) { /* leave empty; can be filled later */ }
}
function clean(b) {
  const s = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null);
  const num = (v) => (v === '' || v == null || isNaN(+v) ? null : +v);
  const out = {
    name: s(b.name, 120), type: TYPES.includes(b.type) ? b.type : 'Church',
    zone: ZONES.includes(b.zone) ? b.zone : 'West Coast', subzone: s(b.subzone, 80), address: s(b.address, 400),
    lat: num(b.lat), lon: num(b.lon), kodlokasi: s(b.kodlokasi, 40), info: cleanInfo(b.info), contact: s(b.contact, 60),
    photo: s(b.photo, 300),
    photo_pos: cleanPos(b.photo_pos),
    services: JSON.stringify((Array.isArray(b.services) ? b.services : []).slice(0, 20)
      .map((x) => ({ when: String(x.when || '').slice(0, 60), service: String(x.service || '').slice(0, 80) }))
      .filter((x) => x.when || x.service)),
    social: JSON.stringify((Array.isArray(b.social) ? b.social : []).slice(0, 12)
      .map((x) => detectSocial(typeof x === 'string' ? x : x && x.url)).filter((x) => x && x.url.length <= 300)),
  };
  out.state = out.zone === 'Labuan' ? 'Labuan' : out.zone === 'Sarawak' ? 'Sarawak' : 'Sabah';
  if (out.lat != null && (out.lat < 0 || out.lat > 8 || out.lon < 109 || out.lon > 120)) { out.lat = null; out.lon = null; }
  return out;
}

async function kl(env, path, init = {}) {
  if (!env.KL_API_KEY) throw new Error('KodLokasi key is not set (KL_API_KEY).');
  const r = await fetch(KL + path, { ...init, headers: { 'X-API-Key': env.KL_API_KEY, ...(init.headers || {}) } });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = { raw: t }; }
  if (!r.ok) throw new Error('KodLokasi ' + r.status + ': ' + (d.message || d.error || t).toString().slice(0, 200));
  return d;
}
function pickCoords(d) {
  const c = d.coordinates || d.kodlokasiDetails?.coordinates || d;
  const lat = c.lat ?? c.latitude, lon = c.lng ?? c.lon ?? c.longitude;
  return lat != null && lon != null ? { lat: +lat, lon: +lon } : null;
}

async function api(request, env, email, url) {
  const p = url.pathname, m = request.method;
  if (p === '/api/me') return J({ email, publicUrl: env.PUBLIC_URL || '' });

  if (p === '/api/churches' && m === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM churches WHERE deleted_at IS NULL ORDER BY no').all();
    return J(results);
  }
  if (p === '/api/churches' && m === 'POST') {
    const b = await request.json(); const c = clean(b);
    if (!c.name) return J({ error: 'Name is required.' }, 400);
    await ensureKod(env, c);
    const mx = await env.DB.prepare('SELECT MAX(no) AS n FROM churches').first();
    const no = (mx && mx.n ? mx.n : 0) + 1, id = 'TJC-' + String(no).padStart(3, '0');
    await env.DB.prepare(`INSERT INTO churches (id,no,name,type,state,zone,subzone,address,lat,lon,kodlokasi,services,info,contact,social,photo,coord_source,status,updated_at,updated_by,photo_pos)
      VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?21,?17,?18,?19,?20)`)
      .bind(id, no, c.name, c.type, c.state, c.zone, c.subzone, c.address, c.lat, c.lon, c.kodlokasi, c.services, c.info, c.contact, c.social, c.photo,
        c.lat ? 'Located' : 'Awaiting coordinates', new Date().toISOString(), email, c.photo_pos, c.lat != null ? locSource(b) : 'Added by church admin').run();
    await audit(env, email, 'add', id, c.name);
    return J({ ok: true, id });
  }
  let mm = /^\/api\/churches\/(TJC-\d+)$/.exec(p);
  if (mm && m === 'PUT') {
    const b = await request.json(); const c = clean(b);
    if (!c.name) return J({ error: 'Name is required.' }, 400);
    const old = await env.DB.prepare('SELECT lat,lon,kodlokasi,coord_source FROM churches WHERE id=?1 AND deleted_at IS NULL').bind(mm[1]).first();
    if (!old) return J({ error: 'Not found' }, 404);
    const moved = c.lat != null && (old.lat == null || Math.abs(old.lat - c.lat) > 1e-6 || Math.abs(old.lon - c.lon) > 1e-6);
    if (moved && c.kodlokasi && c.kodlokasi === old.kodlokasi) c.kodlokasi = null;   // old code belongs to the old spot
    await ensureKod(env, c);
    const src = c.lat == null ? old.coord_source : moved ? locSource(b) : old.coord_source;
    const r = await env.DB.prepare(`UPDATE churches SET name=?2,type=?3,state=?4,zone=?5,subzone=?6,address=?7,lat=?8,lon=?9,kodlokasi=?10,services=?11,info=?12,contact=?13,social=?14,photo=?15,
      status=?16,updated_at=?17,updated_by=?18,photo_pos=?19,coord_source=?20 WHERE id=?1 AND deleted_at IS NULL`)
      .bind(mm[1], c.name, c.type, c.state, c.zone, c.subzone, c.address, c.lat, c.lon, c.kodlokasi, c.services, c.info, c.contact, c.social, c.photo,
        c.lat ? 'Located' : 'Awaiting coordinates', new Date().toISOString(), email, c.photo_pos, src).run();
    if (!r.meta.changes) return J({ error: 'Not found' }, 404);
    await audit(env, email, 'edit', mm[1], c.name);
    return J({ ok: true });
  }
  if (mm && m === 'DELETE') {
    const row = await env.DB.prepare('SELECT name FROM churches WHERE id=?1 AND deleted_at IS NULL').bind(mm[1]).first();
    if (!row) return J({ error: 'Not found' }, 404);
    await env.DB.prepare('UPDATE churches SET deleted_at=?2, deleted_by=?3 WHERE id=?1').bind(mm[1], new Date().toISOString(), email).run();
    await audit(env, email, 'delete', mm[1], row.name + ' (can be restored)');
    return J({ ok: true });
  }
  if (p === '/api/churches/deleted' && m === 'GET') {
    const { results } = await env.DB.prepare('SELECT id,no,name,zone,subzone,photo,photo_pos,deleted_at,deleted_by FROM churches WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC').all();
    return J(results);
  }
  mm = /^\/api\/churches\/(TJC-\d+)\/restore$/.exec(p);
  if (mm && m === 'POST') {
    const row = await env.DB.prepare('SELECT name FROM churches WHERE id=?1 AND deleted_at IS NOT NULL').bind(mm[1]).first();
    if (!row) return J({ error: 'Not found' }, 404);
    await env.DB.prepare('UPDATE churches SET deleted_at=NULL, deleted_by=NULL, updated_at=?2, updated_by=?3 WHERE id=?1').bind(mm[1], new Date().toISOString(), email).run();
    await audit(env, email, 'restore', mm[1], row.name);
    return J({ ok: true });
  }

  if (p === '/api/photo' && m === 'POST') {
    const type = request.headers.get('content-type') || '';
    if (!/^image\/(jpeg|png)$/.test(type)) return J({ error: 'Photo must be JPG or PNG.' }, 400);
    const buf = await request.arrayBuffer();
    if (buf.byteLength > 2 * 1024 * 1024) return J({ error: 'Photo is too large (max 2 MB after resizing).' }, 400);
    const key = `ch/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${type.endsWith('png') ? 'png' : 'jpg'}`;
    await env.MEDIA.put(key, buf, { metadata: { type } });
    return J({ ok: true, url: '/media/' + key });
  }
  if (p.startsWith('/media/')) {
    const { value, metadata } = await env.MEDIA.getWithMetadata(decodeURIComponent(p.slice(7)), { type: 'arrayBuffer' });
    if (!value) return new Response('Not found', { status: 404 });
    return new Response(value, { headers: { 'content-type': (metadata && metadata.type) || 'image/jpeg' } });
  }

  if (p === '/api/kod/search' && m === 'GET') {
    const lat = +url.searchParams.get('lat'), lng = +url.searchParams.get('lng');
    if (!lat || !lng) return J({ error: 'lat and lng are required' }, 400);
    const d = await kl(env, `/search?lat=${lat}&lng=${lng}`);
    return J({ kod: d.kod || d.kodlokasiCode || null, district: d.district || null });
  }
  if (p === '/api/kod/reverse' && m === 'POST') {
    const { kod } = await request.json();
    const k = String(kod || '').trim().toUpperCase();
    if (!/^[A-Z]{4}\.\d+\.\d+[A-Z]?(\+\d{1,2})?$/.test(k)) return J({ error: 'That does not look like a KodLokasi code (example: SBKK.37.58X).' }, 400);
    const d = await kl(env, '/reverse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kod: k }) });
    const c = pickCoords(d);
    if (!c) return J({ error: 'Code not found.' }, 404);
    return J({ kod: d.kod || k, ...c });
  }
  if (p === '/api/kod/fill' && m === 'POST') {
    const { results } = await env.DB.prepare('SELECT id,lat,lon FROM churches WHERE deleted_at IS NULL AND lat IS NOT NULL AND (kodlokasi IS NULL OR kodlokasi=\'\') LIMIT 20').all();
    let done = 0; const errors = [];
    for (const r of results) {
      try {
        const d = await kl(env, `/search?lat=${r.lat}&lng=${r.lon}`);
        if (d.kod) { await env.DB.prepare('UPDATE churches SET kodlokasi=?2 WHERE id=?1').bind(r.id, d.kod).run(); done++; }
      } catch (e) { errors.push(r.id + ': ' + e.message); }
      await new Promise((res) => setTimeout(res, 150));
    }
    if (done) await audit(env, email, 'fill-kod', '', done + ' codes');
    return J({ ok: true, filled: done, errors });
  }

  if (p === '/api/events' && m === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM events ORDER BY CASE status WHEN \'pending\' THEN 0 WHEN \'approved\' THEN 1 ELSE 2 END, s').all();
    return J(results);
  }
  if (p === '/api/events' && m === 'POST') {
    const b = await request.json();
    const title = String(b.title || '').trim().slice(0, 120);
    if (!title || !b.s) return J({ error: 'Title and start date are required.' }, 400);
    await env.DB.prepare("INSERT INTO events (title,type,s,e,time,site,artwork,status,submitted_by,created_at,reviewed_by,reviewed_at) VALUES (?1,?2,?3,?4,?5,?6,?7,'approved',?8,?9,?8,?9)")
      .bind(title, b.type || 'special', b.s, b.e || b.s, String(b.time || '').slice(0, 60), b.site || null, b.artwork || null, email, new Date().toISOString()).run();
    await audit(env, email, 'add-event', '', title);
    return J({ ok: true });
  }
  mm = /^\/api\/events\/(\d+)$/.exec(p);
  if (mm && m === 'PUT') {
    const b = await request.json();
    const st = ['pending', 'approved', 'rejected'].includes(b.status) ? b.status : null;
    const cur = await env.DB.prepare('SELECT * FROM events WHERE id=?1').bind(+mm[1]).first();
    if (!cur) return J({ error: 'Not found' }, 404);
    await env.DB.prepare('UPDATE events SET title=?2,type=?3,s=?4,e=?5,time=?6,site=?7,status=?8,reviewed_by=?9,reviewed_at=?10 WHERE id=?1')
      .bind(+mm[1], String(b.title ?? cur.title).slice(0, 120), b.type || cur.type, b.s || cur.s, b.e || cur.e, String(b.time ?? cur.time ?? '').slice(0, 60),
        b.site ?? cur.site, st || cur.status, email, new Date().toISOString()).run();
    await audit(env, email, 'event-' + (st || 'edit'), mm[1], b.title || cur.title);
    return J({ ok: true });
  }
  if (mm && m === 'DELETE') {
    await env.DB.prepare('DELETE FROM events WHERE id=?1').bind(+mm[1]).run();
    await audit(env, email, 'delete-event', mm[1], '');
    return J({ ok: true });
  }
  if (p === '/api/audit') {
    const { results } = await env.DB.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 50').all();
    return J(results);
  }
  return J({ error: 'Not found' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const email = who(request, env);
    if (email && demoOver(env)) {
      const owners = (env.OWNER_EMAILS || '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
      if (!owners.includes(email)) return closedPage(env);
    }
    if (!email) {
      return new Response('<h2 style="font-family:sans-serif">Access denied</h2><p style="font-family:sans-serif">This admin area is for invited church admins only.</p>',
        { status: 403, headers: { 'content-type': 'text/html' } });
    }
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
      try { return await api(request, env, email, url); }
      catch (e) { return J({ error: String(e && e.message || e) }, 500); }
    }
    return env.ASSETS.fetch(request);
  },
};
