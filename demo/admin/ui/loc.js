/* TJC admin: read coordinates / Google Plus Codes pasted from Google Maps. No external services. */
(function (G) {
  const A = '23456789CFGHJMPQRVWX', RES = [20, 1, 0.05, 0.0025, 0.000125];
  const PLACES = [["Lundu", 1.66, 109.849], ["Bau", 1.387, 110.112], ["Kuching", 1.487, 110.309], ["Samarahan", 1.454, 110.496], ["Asajaya", 1.537, 110.614], ["Tebedu", 1.022, 110.441], ["Serian", 1.143, 110.598], ["Simunjan", 1.318, 110.856], ["Sri Aman", 1.201, 111.309], ["Betong", 1.52, 111.517], ["Pusa", 1.56, 111.145], ["Saratok", 1.765, 111.422], ["Kabong", 1.891, 111.239], ["Sarikei", 2.071, 111.453], ["Pakan", 1.802, 111.7], ["Lubok Antu", 1.298, 111.869], ["Julau", 1.821, 111.943], ["Maradong", 2.168, 111.641], ["Kanowit", 1.965, 112.231], ["Sibu", 2.306, 111.883], ["Song", 1.764, 112.534], ["Selangau", 2.46, 112.456], ["Dalat", 2.694, 111.997], ["Kapit", 2.188, 113.121], ["Tatau", 2.648, 113.027], ["Mukah", 2.83, 112.361], ["Matu", 2.65, 111.7], ["Daro", 2.533, 111.424], ["Bintulu", 3.313, 113.237], ["Sebauh", 3.106, 113.554], ["Bukit Mabong", 1.764, 113.812], ["Belaga", 2.577, 114.276], ["Beluru", 3.593, 114.251], ["Subis", 3.741, 113.771], ["Miri", 3.515, 115.364], ["Telang Usan", 3.365, 114.833], ["Marudi", 4.096, 114.544], ["Lawas", 4.535, 115.466], ["Limbang", 4.298, 115.115], ["Sipitang", 4.654, 115.717], ["Tenom", 4.902, 115.935], ["Beaufort", 5.323, 115.695], ["Kuala Penyu", 5.428, 115.485], ["Labuan", 5.311, 115.219], ["Nabawan (Pensiangan)", 4.619, 116.445], ["Keningau", 5.276, 116.259], ["Papar", 5.633, 116.021], ["Putatan", 5.881, 116.063], ["Tambunan", 5.689, 116.414], ["Penampang", 5.854, 116.201], ["Kota Kinabalu", 6.006, 116.178], ["Tuaran", 6.08, 116.322], ["Kota Belud", 6.329, 116.508], ["Ranau", 5.916, 116.778], ["Kota Marudu", 6.437, 116.807], ["Kudat", 6.826, 116.749], ["Kalabakan", 4.511, 117.426], ["Tawau", 4.433, 118.007], ["Kunak", 4.71, 118.053], ["Semporna", 4.467, 118.417], ["Lahad Datu", 5.103, 118.398], ["Tongod", 5.119, 117.026], ["Kinabatangan", 5.419, 118.038], ["Sandakan", 5.905, 118.03], ["Telupid", 5.775, 117.15], ["Beluran", 6.19, 117.389], ["Pitas", 6.722, 117.113], ["Tanjung Manis", 2.274, 111.31], ["Pensiangan", 4.55, 116.32], ["Kemabong", 4.92, 115.91], ["Bingkor", 5.4, 116.24], ["Telipok", 6.08, 116.19], ["Menggatal", 6.03, 116.18], ["Inanam", 5.99, 116.13], ["Tamparuli", 6.13, 116.27], ["Kinarut", 5.82, 116.04], ["Donggongon", 5.92, 116.11], ["Sepanggar", 6.07, 116.13], ["Sook", 5.13, 116.32], ["Apin-Apin", 5.43, 116.23]];
  function encode(lat, lon) {
    lat = Math.min(90 - 1e-9, Math.max(-90, lat)) + 90; lon = ((lon + 180) % 360 + 360) % 360;
    let s = '';
    for (let i = 0; i < 5; i++) { const r = RES[i]; const a = Math.floor(lat / r), b = Math.floor(lon / r); lat -= a * r; lon -= b * r; s += A[a] + A[b]; if (i === 3) s += '+'; }
    let la = lat, lo = lon, r1 = 0.000125;   // 11th character (grid refinement)
    const row = Math.floor(la / (r1 / 5)), col = Math.floor(lo / (r1 / 4)); s += A[row * 4 + col];
    return s;
  }
  function decodeFull(code) {   // full code like 6PH5X4VH+6R -> {lat, lon, size}
    const c = code.replace('+', '').replace(/0+$/, '').toUpperCase();
    let lat = -90, lon = -180, la = 20, lo = 20;
    for (let i = 0; i < Math.min(c.length, 10); i += 2) {
      la = RES[i / 2]; lo = RES[i / 2];
      lat += A.indexOf(c[i]) * la; if (c[i + 1] !== undefined) lon += A.indexOf(c[i + 1]) * lo;
    }
    if (c.length > 10) { const k = A.indexOf(c[10]); la /= 5; lo /= 4; lat += Math.floor(k / 4) * la; lon += (k % 4) * lo; }
    return { lat: lat + la / 2, lon: lon + lo / 2, size: la };
  }
  function recover(short, refLat, refLon) {   // short code like X4VH+6R, nearest to a reference point
    short = short.toUpperCase(); const pad = 8 - short.indexOf('+');
    const res = Math.pow(20, 2 - pad / 2), half = res / 2;
    const prefix = encode(refLat, refLon).replace('+', '').slice(0, pad);
    const d = decodeFull(prefix + short.replace('+', '').slice(0, 8 - pad) + '+' + short.split('+')[1]);
    let lat = d.lat, lon = d.lon;
    if (refLat + half < lat && lat - res >= -90) lat -= res; else if (refLat - half > lat && lat + res <= 90) lat += res;
    if (refLon + half < lon) lon -= res; else if (refLon - half > lon) lon += res;
    return { lat, lon };
  }
  const CODE = /\b([23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{0,3})\b/i;
  function placeRef(text) {
    const t = ' ' + text.toLowerCase().replace(/[^a-z\s-]/g, ' ') + ' ';
    let best = null;
    for (const [n, la, lo] of PLACES) if (t.includes(' ' + n.toLowerCase() + ' ') && (!best || n.length > best[0].length)) best = [n, la, lo];
    return best;
  }
  /* Plus code text -> {lat, lon, note} or {error}. ref = {lat, lon, label} used when the code is short and names no town. */
  function parsePlus(text, ref) {
    text = String(text || '').trim(); if (!text) return null;
    const m = text.match(CODE); if (!m) return { error: 'That does not look like a Plus Code. Example: X4VH+6R Kota Kinabalu' };
    const code = m[1].toUpperCase(), sep = code.indexOf('+');
    if (sep === 8) { const d = decodeFull(code); return { lat: d.lat, lon: d.lon, code, note: 'Full Plus Code' }; }
    if (sep % 2 || sep < 4) return { error: 'This Plus Code is too short. Copy the whole code from Google Maps, e.g. X4VH+6R Kota Kinabalu' };
    const pl = placeRef(text.replace(m[0], ' '));
    const r = pl ? { lat: pl[1], lon: pl[2], label: pl[0] } : ref;
    if (!r) return { error: 'Please include the town after the code (e.g. X4VH+6R Tenom) so the right place can be found.' };
    const p = recover(code, r.lat, r.lon);
    return { lat: p.lat, lon: p.lon, code, note: 'Plus Code near ' + r.label };
  }
  function dms(s) {   // 5°58'36.1"N 116°04'20.2"E
    const re = /(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*['′]\s*)?(?:(\d+(?:\.\d+)?)\s*["″]\s*)?([NSEW])/gi; const v = []; let m;
    while ((m = re.exec(s))) { let x = +m[1] + (+m[2] || 0) / 60 + (+m[3] || 0) / 3600; if (/[SW]/i.test(m[4])) x = -x; v.push([x, m[4].toUpperCase()]); }
    if (v.length !== 2) return null;
    const la = v.find(x => 'NS'.includes(x[1])), lo = v.find(x => 'EW'.includes(x[1]));
    return la && lo ? [la[0], lo[0]] : null;
  }
  /* Coordinates text (Google "5.976705, 116.072273", degrees-minutes-seconds, or a Google Maps link) -> {lat, lon, note} or {error} */
  function parseLL(text) {
    text = String(text || '').trim(); if (!text) return null;
    let v = null, m;
    if ((m = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/))) v = [+m[1], +m[2]];
    else if ((m = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/))) v = [+m[1], +m[2]];
    else if ((m = text.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i))) v = [+m[1], +m[2]];
    else if (/°/.test(text)) v = dms(text);
    else { const n = text.match(/-?\d+(?:\.\d+)?/g); if (n && n.length === 2) v = [+n[0], +n[1]]; }
    if (!v) return { error: 'Please paste two numbers, latitude then longitude, e.g. 5.976705, 116.072273' };
    let [lat, lon] = v, note = '';
    const inMY = (a, b) => a > 0.5 && a < 7.8 && b > 109 && b < 120;
    if (!inMY(lat, lon) && inMY(lon, lat)) { [lat, lon] = [lon, lat]; note = 'Latitude and longitude were swapped; corrected.'; }
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return { error: 'Those numbers are not valid coordinates.' };
    if (!inMY(lat, lon)) note = (note ? note + ' ' : '') + 'Note: this point is outside Sabah, Labuan and Sarawak.';
    return { lat, lon, note };
  }
  G.TJCLoc = { encode, decodeFull, recover, parsePlus, parseLL, placeRef };
})(typeof window !== 'undefined' ? window : globalThis);
