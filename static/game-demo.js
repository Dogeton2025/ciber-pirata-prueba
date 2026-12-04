'use strict';
/* MODO PRUEBA: simula en el navegador el servidor de Pirata Coin (/api/game/*) para poder probar el juego
   en un hosting estático. Nada de esto es dinero real; los datos viven en este navegador (localStorage). */
(function () {
  const KEY = 'cp_demo_v1', now = () => Math.floor(Date.now() / 1000), rnd = (a, b) => Math.floor(a + Math.random() * (b - a));
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  S = S || { wallet: 0, fund: 0, rains: [], chests: [], nextId: 1, rainId: 1, play: 0, last: 0, sess: 0, longest: 0, sessions: 0,
             kills: {}, dShip: 0, dMon: 0, docks: 0, burns: 0, paid: 0, earned: 0 };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ } };
  const held = () => S.chests.filter((c) => c.st === 'held');
  const heldSum = () => held().length * 1000;
  function housekeeping() {
    const t = now();
    for (const r of S.rains) if (r.exp <= t) for (const c of S.chests) if (c.rain === r.id && c.st === 'open') { c.st = 'expired'; S.fund += 1000; }
    S.rains = S.rains.filter((r) => r.exp > t);
    if (S.fund >= 10000) {                                          // el Fondo del Mar llegó a $0.010: llueven 10 cofres
      S.fund -= 10000; const id = S.rainId++;
      S.rains.push({ id, at: t, exp: t + 240, decoys: Array.from({ length: 30 }, () => [rnd(250, 3750), rnd(250, 3750)]) });
      for (let i = 0; i < 10; i++) S.chests.push({ id: S.nextId++, rain: id, x: rnd(250, 3750), y: rnd(250, 3750), st: 'open', at: 0 });
    }
  }
  setInterval(() => { S.fund += 1000; save(); }, 4000);              // simula tareas aprobadas en la web (≈ una lluvia cada 40 s)
  function state() {
    const t = now(); const gap = t - S.last;
    if (gap <= 20 && S.last) { S.play += gap; S.sess += gap; S.longest = Math.max(S.longest, S.sess); } else { S.sessions++; S.sess = 0; }
    S.last = t; housekeeping();
    const last = Math.max(0, ...held().map((c) => c.at));
    return { ok: true, wallet: S.wallet, fund: S.fund, threshold: 10000, held: heldSum(), hot_left: last ? Math.max(0, 45 - (t - last)) : 0,
      min_withdraw: 2000000, rains: S.rains.map((r) => ({ id: r.id, age: t - r.at, left: r.exp - t, decoys: r.decoys,
        chests: S.chests.filter((c) => c.rain === r.id && c.st === 'open').map((c) => ({ sid: c.id, x: c.x, y: c.y })) })).filter((r) => r.chests.length) };
  }
  function handle(path, form) {
    const t = now();
    if (path === '/api/game/state') return state();
    if (path === '/api/game/claim') {
      const c = S.chests.find((x) => x.id === +form.get('sid'));
      if (!c) return { ok: false, error: 'Ese cofre no existe.' };
      if (c.st !== 'open') return { ok: true, taken: true };
      c.st = 'held'; c.at = t; return { ok: true, taken: false, micros: 1000, held: heldSum(), hot_left: 45 };
    }
    if (path === '/api/game/deposit') {
      const h = held(); if (!h.length) return { ok: true, deposited: 0 };
      const last = Math.max(...h.map((c) => c.at)); if (t - last < 43) return { ok: false, hot: true, hot_left: 45 - (t - last), held: heldSum() };
      const n = h.length * 1000; h.forEach((c) => { c.st = 'paid'; }); S.wallet += n; S.paid += h.length; S.earned += n; return { ok: true, deposited: n, wallet: S.wallet };
    }
    if (path === '/api/game/lost') { const h = held(); h.forEach((c) => { c.st = 'lost'; }); S.fund += h.length * 1000; return { ok: true, lost: h.length * 1000 }; }
    if (path === '/api/game/burn') {
      const h = held(); if (!h.length) return { ok: false, error: 'No tienes monedas en la bodega para sacrificar.' };
      h[0].st = 'lost'; S.fund += 1000; S.burns++; return { ok: true, held: heldSum(), burned: 1000 };
    }
    if (path === '/api/game/stat') {
      const ev = form.get('event');
      if (ev === 'kill') S.kills[form.get('type')] = (S.kills[form.get('type')] || 0) + 1;
      else if (ev === 'death') { if (form.get('cause') === 'monster') S.dMon++; else S.dShip++; }
      else if (ev === 'dock') S.docks++;
      return { ok: true };
    }
    if (path === '/api/game/stats') {
      const total = Object.values(S.kills).reduce((a, b) => a + b, 0);
      return { ok: true, user: 'Tester', kills: S.kills, total_kills: total, play_seconds: S.play, session_seconds: S.sess, longest_session: S.longest,
        sessions: S.sessions, kills_per_hour: S.play >= 60 ? Math.round(total * 36000 / S.play) / 10 : null, deaths_ship: S.dShip, deaths_monster: S.dMon,
        dockings: S.docks, burns: S.burns, chests_paid: S.paid, earned: S.earned };
    }
    return null;
  }
  const realFetch = window.fetch.bind(window);
  window.fetch = function (url, opts) {
    const path = String(url).split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    if (path.indexOf('/api/game/') === 0) {
      const form = (opts && opts.body instanceof URLSearchParams) ? opts.body : new URLSearchParams();
      const data = handle(path, form); save();
      return Promise.resolve({ status: 200, ok: true, json: () => Promise.resolve(data) });
    }
    return realFetch(url, opts);
  };
  const tag = document.createElement('div');
  tag.textContent = 'MODO PRUEBA · dinero simulado';
  tag.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:99;padding:4px 10px;border-radius:8px;background:rgba(255,92,122,.85);color:#fff;font:700 11px sans-serif;letter-spacing:.08em;pointer-events:none';
  document.body.appendChild(tag);
})();
