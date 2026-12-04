'use strict';
/* Conexión del juego con el servidor de Pirata Coin.
   El navegador solo dibuja: el dinero real (fondo, cofres, bodega, cartera) vive en el servidor.
   Se carga DESPUÉS de game.js y usa su puente PlatformAPI, sin reescribir el juego. */
(function () {
  const CSRF = document.body.dataset.csrf || '';
  const spawnedRains = new Set();
  let pending = 0;          // llamadas de cofre/cobro en vuelo
  let lastState = null;

  function post(url, data) {
    const body = new URLSearchParams(Object.assign({ _csrf: CSRF }, data || {}));
    return fetch(url, { method: 'POST', body: body, credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then((r) => r.json().catch(() => ({ ok: false, error: 'Respuesta no válida' })), () => ({ ok: false, error: 'Sin conexión con el servidor' }));
  }

  function applyState(s) {
    lastState = s;
    G.walletMicros = s.wallet;
    G.seaFundMicros = s.fund;
    G.rainText = Math.min(99, Math.floor(s.fund * 100 / s.threshold)) + '%';
    WITHDRAW_MIN_MICROS = s.min_withdraw || WITHDRAW_MIN_MICROS;
    const lbl = document.getElementById('withdrawMinLbl');
    if (lbl) lbl.textContent = 'RETIRO MÍN. ' + fmtMoney(WITHDRAW_MIN_MICROS);
    const p = G.player;
    if (p && pending === 0 && p.respawnT <= 0) {
      p.holdMicros = s.held;
      if (s.held === 0) p.hotLoot = 0;
    }
    const open = new Set();
    for (const r of s.rains) {
      for (const c of r.chests) open.add(c.sid);
      if (!spawnedRains.has(r.id)) {
        spawnedRains.add(r.id);
        const fresh = r.age < 15 && G.started;
        if (fresh) { showRainBanner(); AudioSys.star(); toast('¡Llueven ' + r.chests.length + ' cofres reales y ' + (r.decoys ? r.decoys.length : 0) + ' señuelo!'); }
        for (const c of r.chests) {
          const q = freeWaterNear(c.x, c.y, 14);
          G.falling.push({ x: q.x, y: q.y, real: true, t: fresh ? -rand(0, 1.2) : 0, dur: 0.8, sid: c.sid, rainId: r.id });
        }
        for (const d of r.decoys) {
          const q = freeWaterNear(d[0], d[1], 14);
          G.falling.push({ x: q.x, y: q.y, real: false, t: fresh ? -rand(0, 1.2) : 0, dur: 0.8, rainId: r.id });
        }
      }
    }
    // Cofres reales que ya no están abiertos en el servidor (otro pirata los cogió o caducaron): se hunden
    const activeRains = new Set(s.rains.map((r) => r.id));
    for (const c of G.chests) {
      if (c.opened || c.claiming) continue;
      if (c.sid && !open.has(c.sid)) { c.opened = true; c.sink = 0.01; }
      else if (!c.sid && c.rainId && !activeRains.has(c.rainId)) { c.opened = true; c.sink = 0.01; }
    }
  }

  function poll() {
    if (document.hidden) return;
    fetch('/api/game/state', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then((r) => { if (r.status === 401) { void 0; return null; } return r.json(); })
      .then((s) => { if (s && s.ok) applyState(s); }, () => {});
  }
  window.GameNet = { post: post, poll: function () { poll(); }, busy: function (n) { pending += n; } };
  poll();
  setInterval(poll, 4000);
  document.addEventListener('visibilitychange', poll);

  /* Abrir cofre: los reales (con sid) los decide el servidor; los señuelos siguen siendo locales. */
  const origOpen = PlatformAPI.openChest.bind(PlatformAPI);
  PlatformAPI.openChest = function (id, ship) {
    const chest = G.chests.find((c) => c.id === id && !c.opened);
    if (!chest) return { ok: false };
    if (!chest.sid) return origOpen(id, ship);
    if (ship.kind !== 'player' || chest.claiming || (chest.cool && performance.now() < chest.cool)) return { ok: false };
    chest.claiming = true; pending++;
    post('/api/game/claim', { sid: chest.sid }).then((res) => {
      pending--; chest.claiming = false;
      if (!res.ok) { chest.cool = performance.now() + 5000; toast(res.error || 'No se pudo abrir el cofre.'); return; }
      chest.opened = true; chest.sink = 0.01;
      if (res.taken) { burst(chest.x, chest.y, '#8892b0', 14, 90, 0.7); toast('Otro pirata se te adelantó con ese cofre.'); }
      else {
        ship.holdMicros = res.held; ship.hotLoot = HOT_LOOT_SECONDS;
        burst(chest.x, chest.y, '#ffd700', 26, 160, 0.9);
        addFloatText(chest.x, chest.y - 20, '+' + fmtMoney(res.micros), '#ffd700');
        AudioSys.chest(); toast('¡Oro real! +' + fmtMoney(res.micros) + ' a tu bodega — ¡botín caliente 45 s!');
      }
      poll();
    });
    return { ok: true, pending: true };
  };

  /* Atracar: el servidor decide si el botín ya está frío y lo pasa a la cartera real. */
  PlatformAPI.depositLootToWallet = function () {
    const p = G.player;
    const amount = p.holdMicros | 0;
    if (amount <= 0) return { ok: false, depositedMicros: 0 };
    p.holdMicros = 0;
    /* Atraque CON recompensa: suena la cartera (WAV); si falla, el dock sintetizado. */
    if (typeof playSfx === 'function') playSfx('cartera', () => AudioSys.dock()); else AudioSys.dock();
    pending++;
    post('/api/game/deposit').then((res) => {
      pending--;
      if (res.ok) { if (res.wallet !== undefined) G.walletMicros = res.wallet; }
      else if (res.hot) { p.holdMicros = res.held; p.hotLoot = res.hot_left; toast('Tu botín sigue caliente: espera ' + Math.ceil(res.hot_left) + ' s.'); }
      else toast(res.error || 'No se pudo cobrar el botín.');
      poll();
    });
    return { ok: true, depositedMicros: amount, walletMicros: G.walletMicros };
  };

  /* Si hunden tu barco, el botín cae como monedas flotantes que
     cualquiera puede recoger (como en las primeras versiones, que
     se veía super bien). FIX 2026-12-04: antes esta capa ponía
     ship.holdMicros = 0 ANTES de llamar al destroy original, así
     que este leía 0 monedas y no soltaba ninguna: no se veía nada
     flotando. Ahora no se toca la bodega antes: el destroy original
     suelta 1 moneda por cada $0.001, y /api/game/lost solo marca
     esos cofres como perdidos en el servidor (sin devolverlos al
     Fondo, para no duplicar el dinero). */
  const origDestroy = PlatformAPI.destroyShip.bind(PlatformAPI);
  PlatformAPI.destroyShip = function (ship) {
    if (ship && ship.kind === 'player') {
      const r = origDestroy(ship);
      if (r.ok) {
        pending++;
        post('/api/game/lost').then((res) => {
          pending--;
          poll();
        });
      }
      return r;
    }
    return origDestroy(ship);
  };

  /* Las comisiones y la lluvia las manda el servidor: los simuladores de la demo quedan apagados. */
  PlatformAPI.completeTask = function () { return { ok: false }; };
  PlatformAPI.simulatePlatformCommission = function () { return { ok: false }; };

  /* ---------- Efectos de luz extra (se suman con 'lighter') ---------- */
  const edge = document.getElementById('fxEdge');
  // Bro, 2026-12-04: ya no veía el resplandor de bordes. El brillo de
  // lluvia solo duraba lo que caían las estrellas (2-3 s) y con las
  // lluvias ahora más espaciadas casi no se veía: se mantiene 8 s desde
  // que empieza cada lluvia. El de botín caliente ya dura sus 45 s.
  let rainGlowUntil = 0;
  function glow(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function beam(x, y, ang, len, half, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, len);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len, ang - half, ang + half); ctx.closePath(); ctx.fill();
  }
  window.drawExtraLights = function () {
    const t = G.time, vw = window.innerWidth, vh = window.innerHeight, cx = G.camera.x, cy = G.camera.y;
    const vis = (x, y, m) => x > cx - m && x < cx + vw + m && y > cy - m && y < cy + vh + m;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of PORTS) {                                   // faros de los puertos
      if (!vis(p.x, p.y, 600)) continue;
      glow(p.x, p.y, 340, '0,243,255', 0.10 + 0.04 * Math.sin(t * 1.3 + p.id));
      beam(p.x, p.y, t * 0.9 + p.id * 1.6, 560, 0.1, '0,243,255', 0.16);
      beam(p.x, p.y, t * 0.9 + p.id * 1.6 + Math.PI, 560, 0.1, '181,55,242', 0.12);
      const ga = portGapAngle(p);                              // la boca de entrada brilla en violeta
      glow(p.x + Math.cos(ga) * p.outerR, p.y + Math.sin(ga) * p.outerR, 90, '181,55,242', 0.22 + 0.08 * Math.sin(t * 3));
    }
    for (const c of G.chests) {                                // cofres: halo dorado + columna de luz (reales y señuelos iguales)
      if (c.opened || !vis(c.x, c.y, 300)) continue;
      const pu = 0.55 + 0.45 * Math.sin(t * 3 + c.phase);
      glow(c.x, c.y, 78, '255,215,0', 0.26 * pu);
      const g = ctx.createLinearGradient(0, c.y - 280, 0, c.y);
      g.addColorStop(0, 'rgba(255,215,0,0)'); g.addColorStop(1, 'rgba(255,215,0,' + (0.13 * pu) + ')');
      ctx.fillStyle = g; ctx.fillRect(c.x - 7, c.y - 280, 14, 280);
    }
    for (const f of G.falling) {                               // estelas de la lluvia
      if (f.t < 0) continue;
      const y = f.y - (1 - Math.min(1, f.t)) * 520;
      glow(f.x, y, 60, '255,215,0', 0.35);
    }
    for (const c of G.coins) glow(c.x, c.y, 34, '255,215,0', 0.28);
    for (const e of G.enemies) if (e.respawnT <= 0 && vis(e.x, e.y, 200)) glow(e.x, e.y, 80, e.holdMicros > 0 ? '255,215,0' : '255,42,109', 0.10);
    const p = G.player;
    if (p && p.respawnT <= 0) {                                // el galeón: faro cian + estela
      beam(p.x, p.y, p.angle, 300, 0.32, '0,243,255', 0.17);
      glow(p.x, p.y, 100, '0,243,255', 0.12);
      if (p.hotLoot > 0) glow(p.x, p.y, 130 + 14 * Math.sin(t * 8), '255,120,20', 0.22);
      if (p.shieldT > 0) glow(p.x, p.y, 110, '0,243,255', 0.22);
    }
    ctx.restore();
    if (edge && p) {
      if (G.falling.length > 0 || !!G.starfall) rainGlowUntil = G.time + 8;
      edge.classList.toggle('hot', p.hotLoot > 0);
      edge.classList.toggle('rain', G.time < rainGlowUntil);
    }
  };
})();
