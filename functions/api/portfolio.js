// The portfolio drop-off (the guest book on the reception counter): each one becomes a row in a Google Sheet.
// POST /api/portfolio  { name, email, portfolio, message }  -> { ok: true }
//
// The sheet's own little script (sheet/portfolio-apps-script.gs: pasted into the sheet's Extensions > Apps Script and
// deployed as a web app) adds the row. Its web address goes in the Cloudflare dashboard as PORTFOLIO_SHEET_URL (kept
// there, not in this public code, so only this page can add rows). Every drop-off is also kept here as a backup
// (KV, 'portfolio:' keys, for two years), so nothing's lost if the sheet isn't connected yet or Google's having a moment.
const clean = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);

export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'bad drop-off' }, 400); }
  if (b && b.website) return json({ ok: true }); // (the hidden box only robots fill in)
  const d = { name: clean(b.name, 80), email: clean(b.email, 120), portfolio: clean(b.portfolio, 400), message: clean(b.message, 3000) };
  if (!d.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) || (!d.portfolio && d.message.length < 3)) return json({ error: 'bad drop-off' }, 400);
  if (d.portfolio && !/^https?:\/\//i.test(d.portfolio)) d.portfolio = 'https://' + d.portfolio;

  // one a minute from each connection (plenty for people; stops a robot filling the sheet)
  const ip = request.headers.get('cf-connecting-ip') || 'anon';
  if (env.SCENES) {
    if (await env.SCENES.get('portfolio-rate:' + ip)) return json({ error: 'slow down' }, 429);
    await env.SCENES.put('portfolio-rate:' + ip, '1', { expirationTtl: 60 });
  }
  const entry = { ...d, at: new Date().toISOString(), from: request.headers.get('cf-ipcountry') || '' };
  if (env.SCENES) await env.SCENES.put('portfolio:' + entry.at + ':' + Math.random().toString(36).slice(2, 7), JSON.stringify(entry), { expirationTtl: 60 * 60 * 24 * 730 });

  if (!env.PORTFOLIO_SHEET_URL) return json({ ok: true, sheet: false }); // (kept in the backup until the sheet's connected)
  try {
    const r = await fetch(env.PORTFOLIO_SHEET_URL, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(entry), redirect: 'follow' });
    const j = await r.json().catch(() => ({}));
    return json({ ok: true, sheet: !!j.ok });
  } catch (e) {
    return json({ ok: true, sheet: false }); // (still in the backup)
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
