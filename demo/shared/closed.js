// Shared "demo is private" page and deadline check for both TJC demo workers.
export function demoOver(env) {
  const end = Date.parse(env.DEMO_END || '');
  return Number.isFinite(end) && Date.now() >= end;
}
export function closedPage(env) {
  const end = new Date(Date.parse(env.DEMO_END || '')).toLocaleString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Demo website now private</title><style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#2F5D9E;font-family:Poppins,Arial,sans-serif;color:#fff;padding:24px;box-sizing:border-box}
.c{max-width:560px;background:#fff;color:#313131;border-radius:14px;padding:34px 32px;box-shadow:0 10px 40px rgba(0,0,0,.25)}
.tag{display:inline-block;background:#FDECEC;color:#C62828;font-weight:700;font-size:12px;letter-spacing:.06em;padding:4px 10px;border-radius:20px}
h1{font-size:23px;margin:14px 0 6px;color:#305088}h2{font-size:16px;margin:22px 0 4px;color:#305088}p{line-height:1.55;margin:6px 0;font-size:14.5px}
.m{color:#767676;font-size:13px}hr{border:0;border-top:1px solid #E5E5E5;margin:22px 0 14px}a{color:#0A8FD0}
</style></head><body><div class="c">
<span class="tag">LIVE DEMO ENDED</span>
<h1>This demo website is now private</h1>
<p>The True Jesus Church live demo was available until <b>${end}</b> (Malaysia time). It is no longer open to the public. No data has been deleted.</p>
<h2>Laman web demo ini kini peribadi</h2>
<p>Demo langsung Gereja Yesus Benar dibuka sehingga <b>${end}</b> (waktu Malaysia). Ia tidak lagi dibuka kepada umum. Tiada data yang dipadam.</p>
<hr><p class="m">Enquiries / Pertanyaan: EARTH Info Sdn. Bhd., Kota Kinabalu, Sabah · 019-2696671 / 088-211 367 · <a href="https://earthinfo.com.my/">earthinfo.com.my</a></p>
</div></body></html>`;
  return new Response(html, { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
