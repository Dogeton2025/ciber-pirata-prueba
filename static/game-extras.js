'use strict';
/* Extras de Ciber-Pirata (se cargan después de game.js y game-net.js):
   1) neón de costa en las islas   2) monstruos marinos   3) música y campana
   4) estadísticas del capitán      5) motor dañado + sacrificio de moneda       */
(function () {
  const NET = window.GameNet || { post: () => Promise.resolve({ ok: false }), poll() {}, busy() {} };
  const $ = (id) => document.getElementById(id);
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: no pasa nada */ } };

  /* ============================================================
     1) NEÓN DE COSTA: un halo que sigue el borde real del sprite
     (con sus imperfecciones), del color principal de cada isla,
     con ondas que se alejan de la orilla como el oleaje.
     ============================================================ */
  const neonCache = new Map();
  const S = 256, PAD = 44, P = S + PAD * 2;

  function dominantColor(img) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data;
    const bins = new Array(36).fill(0);
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255; if (a < 0.6) continue;
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); if (mx < 0.25) continue;
      const sat = (mx - mn) / mx; if (sat < 0.25) continue;
      let h; const dd = mx - mn;
      if (mx === r) h = ((gg - b) / dd) % 6; else if (mx === gg) h = (b - r) / dd + 2; else h = (r - gg) / dd + 4;
      h = (h * 60 + 360) % 360;
      bins[Math.floor(h / 10) % 36] += sat * sat * mx;
    }
    let best = 0, bv = 0;
    for (let i = 0; i < 36; i++) { const v = bins[i] + 0.5 * (bins[(i + 35) % 36] + bins[(i + 1) % 36]); if (v > bv) { bv = v; best = i; } }
    const hue = bv > 0 ? best * 10 + 5 : 285;           // sin color vivo: violeta de la casa
    return 'hsl(' + hue + ',100%,60%)';
  }

  function buildNeon(img) {
    const color = dominantColor(img);
    const base = document.createElement('canvas'); base.width = base.height = S;
    base.getContext('2d').drawImage(img, 0, 0, S, S);
    const sil = document.createElement('canvas'); sil.width = sil.height = S;
    const sg = sil.getContext('2d'); sg.drawImage(base, 0, 0);
    sg.globalCompositeOperation = 'source-in'; sg.fillStyle = color; sg.fillRect(0, 0, S, S);
    const OFF = 3000;                                    // truco de sombra: se dibuja lejos y la sombra cae dentro
    function layer(blur, passes) {
      const c = document.createElement('canvas'); c.width = c.height = P;
      const g = c.getContext('2d');
      g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = OFF; g.shadowOffsetY = 0;
      for (let i = 0; i < passes; i++) g.drawImage(sil, PAD - OFF, PAD);
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0;
      g.globalCompositeOperation = 'destination-out';  // el interior se quita: solo queda el halo exterior
      g.drawImage(base, PAD, PAD);
      return c;
    }
    return { tight: layer(7, 3), mid: layer(18, 3), wide: layer(36, 3) };
  }

  window.drawIslandNeon = function (isl, img, size) {
    let n = neonCache.get(img);
    if (n === undefined) { try { n = buildNeon(img); } catch (e) { n = null; } neonCache.set(img, n); }
    if (!n) return;
    const vw = window.innerWidth, vh = window.innerHeight, cam = G.camera;
    const m = size * 0.9;
    if (isl.x < cam.x - m || isl.x > cam.x + vw + m || isl.y < cam.y - m || isl.y > cam.y + vh + m) return;
    const t = G.time, ph = isl.x * 0.013 + isl.y * 0.007, k = size / S;
    const put = (c, a, sc) => { const w = P * k * sc; ctx.globalAlpha = a; ctx.drawImage(c, isl.x - w / 2, isl.y - w / 2, w, w); };
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const lap = Math.sin(t * 1.7 + ph);
    put(n.tight, 0.62 + 0.28 * lap, 1 + 0.010 * lap);                   // la orilla respira y cabecea
    put(n.mid, 0.34 + 0.20 * Math.sin(t * 1.1 + ph + 1.3), 1 + 0.022 * Math.sin(t * 0.9 + ph));
    for (let i = 0; i < 3; i++) {                                       // tres olas que salen de la costa y se desvanecen
      const f = (t * 0.30 + ph / 6.283 + i / 3) % 1;
      put(n.wide, Math.sin(Math.PI * f) * 0.55, 1 + 0.16 * f);
    }
    ctx.restore();
  };

  /* ============================================================
     5) MOTOR DAÑADO + SACRIFICIO DE MONEDA
     ============================================================ */
  function tierTime(p) {                  // segundos para llegar a 5 nudos según el casco
    const f = p.hp / p.maxHp;
    if (f > 0.75) return 0;               // 76-100 %: motor normal
    if (f > 0.50) return 4;               // 51-75 %
    if (f > 0.25) return 5;               // 26-50 %
    return 6;                             // 1-25 %
  }
  window.playerSpeedCap = function (p, dt, active) {
    if (p.burnT > 0) return 500;                                   // 10 nudos mientras dura el sacrificio
    /* Velocidad según el casco: 250 px/s (5 nudos) a HP lleno, 137.5 px/s
       (2.75 nudos) con el casco destrozado; factor 0.55 + 0.45 * hp/maxHp. */
    const top = 250 * (0.55 + 0.45 * clamp(p.hp / p.maxHp, 0, 1));
    const T = tierTime(p);
    if (T === 0) { p.ramp = 1; return top; }
    const Teff = p.afterT > 0 ? T / 2 : T;                         // tras quemar una moneda, el motor arranca el doble de rápido
    p.ramp = active ? Math.min(1, (p.ramp || 0) + dt / Teff) : Math.max(0, (p.ramp || 0) - 0.6 * dt);
    return top * (0.2 + 0.8 * p.ramp);
  };

  let burnBusy = false, burnCool = 0, lastTier = 0;
  function burn() {
    const p = G.player;
    if (!G.started || p.respawnT > 0) return;
    if ((p.holdMicros | 0) < 1000) { toast('No tienes monedas en la bodega para sacrificar.'); return; }
    if (burnBusy || G.time < burnCool) return;
    burnBusy = true; NET.busy(1);
    NET.post('/api/game/burn').then((res) => {
      burnBusy = false; NET.busy(-1);
      if (!res.ok) { toast(res.error || 'No se pudo sacrificar la moneda.'); return; }
      p.holdMicros = res.held;
      p.burnT = 1.0; p.afterT = 8; p.ramp = Math.max(p.ramp || 0, 0.6); burnCool = G.time + 2;
      burst(p.x, p.y, '#ff7a1a', 36, 260, 0.9); burst(p.x, p.y, '#ffd700', 18, 180, 0.7);
      addFloatText(p.x, p.y - 30, '🔥 -$0.001', '#ffb347');
      AudioSys.tone(260, 0.6, 'sawtooth', 0.12, 1100);
      toast('🔥 Moneda sacrificada: ¡a 10 nudos! Tu motor arranca el doble de rápido durante 8 s.');
      NET.poll();
    });
  }
  $('burnBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); AudioSys.init(); burn(); });
  document.addEventListener('keydown', (e) => {
    /* Q o B queman una moneda para zafarse del monstruo (y para el
       impulso de 10 nudos). Mismas guardas para ambas teclas. */
    if (e.key && (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'q') && !e.repeat && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) burn();
  });

  /* ============================================================
     2) MONSTRUOS MARINOS (solo atacan a barcos de usuarios reales)
     ============================================================ */
  const MON_R = 270, MON_GRIP = 3.0;
  let monsters = null;

  function initMonsters() {
    monsters = [];
    for (let tries = 0; tries < 400 && monsters.length < 4; tries++) {
      const x = rand(380, WORLD - 380), y = rand(380, WORLD - 380);
      if (inIsland(x, y, 200) || portBlocks(x, y, 480)) continue;
      if (monsters.some((m) => dist(x, y, m.hx, m.hy) < 1000)) continue;
      monsters.push({ hx: x, hy: y, x: x, y: y, ph: rand(0, TAU), grab: 0, state: 'lurk', gripT: 0, cool: 0, fed: 0, look: 0 });
    }
  }

  if (window.CIBER_PIRATA) window.CIBER_PIRATA.getMonsters = function () { return monsters; };

  function updateMonsters(dt) {
    if (!monsters) initMonsters();
    const p = G.player, t = G.time;
    const safe = !p || p.respawnT > 0 || p.shieldT > 0 || inPort(p.x, p.y);
    const sp = p ? Math.hypot(p.vx, p.vy) : 0;
    const speedFrac = Math.min(1, sp / 250);
    let maxGrab = 0, gripping = null;
    for (const m of monsters) {
      m.x = m.hx + Math.cos(t * 0.15 + m.ph) * 120; m.y = m.hy + Math.sin(t * 0.11 + m.ph) * 90;   // merodea en círculos lentos
      m.cool = Math.max(0, m.cool - dt); m.fed = Math.max(0, m.fed - dt);
      const d = p ? dist(p.x, p.y, m.x, m.y) : 1e9;
      m.look = p ? Math.atan2(p.y - m.y, p.x - m.x) : 0;
      if (m.state === 'lurk') {
        if (!safe && m.cool <= 0 && d < MON_R) {
          // Cuanto más cerca y más despacio pasa el barco, más rápido lo agarra. Rápido y lejos, se libra.
          const prox = Math.pow(1 - d / MON_R, 1.5);
          m.grab += prox * (2.2 - 1.6 * speedFrac) * dt;
        } else m.grab -= 0.6 * dt;
        m.grab = clamp(m.grab, 0, 1.2);
        if (m.grab >= 1) {
          m.state = 'grip'; m.gripT = MON_GRIP;
          AudioSys.tone(70, 0.9, 'sawtooth', 0.2, 40);
          toast('🐙 ¡EL MONSTRUO MARINO TE ATRAPÓ! Sacrifica una moneda (Q o B) para zafarte.');
        }
      } else {                                                   // 'grip'
        if (safe) { m.state = 'lurk'; m.grab = 0; continue; }
        if (p.burnT > 0) {                                        // el impulso lo suelta
          m.state = 'lurk'; m.grab = 0; m.cool = 8;
          toast('¡Te zafaste del monstruo! Huye antes de que vuelva a por ti.');
          continue;
        }
        const pull = Math.min(1, 2.2 * dt);
        p.x += (m.x - p.x) * pull * 0.6; p.y += (m.y - p.y) * pull * 0.6;
        p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
        /* Posición del monstruo que agarra: si te hunde, destroyShip
           usa G.lastMonsterPos para lanzar las monedas LEJOS de él. */
        G.lastMonsterPos = { x: m.x, y: m.y };
        m.gripT -= dt; gripping = m;
        if (Math.random() < 0.5) G.particles.push({ x: p.x + rand(-14, 14), y: p.y + rand(-14, 14), vx: rand(-30, 30), vy: rand(-30, 30), life: 0.6, maxLife: 0.6, color: '#ff3cac', size: 3 });
        if (m.gripT <= 0) {
          m.state = 'lurk'; m.grab = 0; m.cool = 12; m.fed = 2.5;
          p._monsterKill = true;
          PlatformAPI.destroyShip(p);
          p._monsterKill = false;
          toast('🐙 El monstruo marino hundió tu barco.');
          continue;
        }
      }
      maxGrab = Math.max(maxGrab, m.grab);
    }
    const w = $('monsterWarn');
    if (gripping) {
      const coin = (p.holdMicros | 0) >= 1000;
      w.className = 'grip'; w.textContent = coin
        ? '🐙 ¡ATRAPADO! Pulsa Q o B / 🔥 y sacrifica una moneda · te hunde en ' + Math.max(0, gripping.gripT).toFixed(1) + ' s'
        : '🐙 ¡ATRAPADO SIN MONEDAS! Te hunde en ' + Math.max(0, gripping.gripT).toFixed(1) + ' s';
    } else if (maxGrab > 0.2 && !safe) {
      w.className = ''; w.textContent = '⚠ MONSTRUO MARINO CERCA — ¡acelera y aléjate!';
    } else w.className = 'hidden';
  }

  // ===== KRAKEN: tentáculos + cabeza (versión optimizada) =====
  // Mismo aspecto que antes, pero sin crear arrays en cada frame, sin crear
  // gradientes en cada frame, con menos llamadas a stroke() y sin el "retorcido"
  // que tenía el tentáculo cuando apuntaba casi en horizontal.

  const TENT_SEG = 14;             // segmentos por tentáculo
  const TENT_BASE_W = 17;          // grosor en la base
  const TENT_TIP_W = 2.5;          // grosor en la punta
  const TENT_START = 24;           // distancia de la base al centro de la cabeza

  const KRAKEN_COL = {
    body: '#3d1a66', muscle: '#5a2a9e', light: 'rgba(200,160,255,0.55)',
    sucker: '#cbb8e8', suckerEdge: 'rgba(20,5,40,0.6)',
    head: '#3a1560', headGlow: '#7a4dff', headEdge: '#b07cff',
    wet: 'rgba(230,210,255,0.5)', wrinkle: 'rgba(15,3,35,0.5)', water: 'rgba(200,220,255,0.16)'
  };

  // Buffers reutilizables (se llena un tentáculo, se dibuja y se pasa al siguiente)
  const _N = TENT_SEG + 1;
  const _px = new Float32Array(_N), _py = new Float32Array(_N);
  const _lx = new Float32Array(_N), _ly = new Float32Array(_N);
  const _rx = new Float32Array(_N), _ry = new Float32Array(_N);
  const _hx = new Float32Array(_N), _hy = new Float32Array(_N);

  const tentW = u => TENT_BASE_W * (1 - u) + TENT_TIP_W;   // grosor total en u (0..1)

  function tentacle(m, i, N, t, near) {
    const base = (i / N) * TAU + t * 0.18 + m.ph;
    const len = 108 + 20 * Math.sin(t * 1.4 + i * 1.7);
    const wob = t * 2.1 + i * 1.3;
    const lean = near > 0 ? Math.min(1, near) * 0.55 : 0;   // cuánto se estira hacia el barco

    // 1) Curva central
    for (let s = 0; s < _N; s++) {
      const u = s / TENT_SEG;
      let a = base + Math.sin(wob + u * 5) * 0.38 * u;
      if (lean) {
        const diff = angDiff(a, m.look);
        if (Math.abs(diff) < 1.7) a += diff * lean * u;
      }
      const r = TENT_START + u * len;
      _px[s] = m.x + Math.cos(a) * r;
      _py[s] = m.y + Math.sin(a) * r;
    }

    // 2) Bordes del cuerpo. El lado "luz" se decide UNA vez por tentáculo
    //    (antes se decidía en cada punto y el borde se cruzaba al cambiar de signo).
    const side = (_px[TENT_SEG] - _px[0]) > 0 ? -1 : 1;
    for (let s = 0; s < _N; s++) {
      const p0 = s > 0 ? s - 1 : 0, p1 = s < TENT_SEG ? s + 1 : TENT_SEG;
      let dx = _px[p1] - _px[p0], dy = _py[p1] - _py[p0];
      const k = side / (Math.hypot(dx, dy) || 1);
      const nx = -dy * k, ny = dx * k;
      const w = tentW(s / TENT_SEG) / 2;
      _lx[s] = _px[s] + nx * w;        _ly[s] = _py[s] + ny * w;
      _rx[s] = _px[s] - nx * w;        _ry[s] = _py[s] - ny * w;
      _hx[s] = _px[s] + nx * w * 0.55; _hy[s] = _py[s] + ny * w * 0.55;
    }

    // 3) Cuerpo relleno
    ctx.beginPath();
    ctx.moveTo(_lx[0], _ly[0]);
    for (let s = 1; s < _N; s++) ctx.lineTo(_lx[s], _ly[s]);
    for (let s = _N - 1; s >= 0; s--) ctx.lineTo(_rx[s], _ry[s]);
    ctx.closePath();
    ctx.fillStyle = KRAKEN_COL.body;
    ctx.fill();

    // 4) Músculo central (el grosor cambia por tramo, por eso un stroke por tramo)
    ctx.lineCap = 'round';
    ctx.strokeStyle = KRAKEN_COL.muscle;
    for (let s = 1; s < _N; s++) {
      ctx.lineWidth = tentW(s / TENT_SEG) * 0.55;
      ctx.beginPath();
      ctx.moveTo(_px[s - 1], _py[s - 1]);
      ctx.lineTo(_px[s], _py[s]);
      ctx.stroke();
    }

    // 5) Luz por arriba
    ctx.lineWidth = 2;
    ctx.strokeStyle = KRAKEN_COL.light;
    ctx.beginPath();
    ctx.moveTo(_hx[0], _hy[0]);
    for (let s = 1; s < _N; s++) ctx.lineTo(_hx[s], _hy[s]);
    ctx.stroke();

    // 6) Ventosas: todas en un solo camino (1 fill + 1 stroke en vez de 2 por ventosa)
    ctx.beginPath();
    for (let s = 2; s < _N; s += 2) {
      const rr = Math.max(1.6, (tentW(s / TENT_SEG) / 2) * 0.34);
      ctx.moveTo(_px[s] + rr, _py[s]);            // moveTo evita la línea que unía ventosas
      ctx.arc(_px[s], _py[s], rr, 0, TAU);
    }
    ctx.fillStyle = KRAKEN_COL.sucker;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = KRAKEN_COL.suckerEdge;
    ctx.stroke();
  }

  // ---- Cabeza ----
  // Los gradientes se crean una sola vez, centrados en (0,0), y se reutilizan
  // trasladando el contexto a la posición del monstruo.
  let _headGrad = null, _headGradCtx = null;
  function headGradients() {
    if (_headGrad && _headGradCtx === ctx) return _headGrad;
    const light = ctx.createRadialGradient(-12, -16, 4, -12, -16, 46);
    light.addColorStop(0, 'rgba(190,150,255,0.45)');
    light.addColorStop(1, 'rgba(190,150,255,0)');
    const dark = ctx.createRadialGradient(10, 18, 4, 10, 18, 46);
    dark.addColorStop(0, 'rgba(8,0,20,0.5)');
    dark.addColorStop(1, 'rgba(8,0,20,0)');
    _headGradCtx = ctx;
    return (_headGrad = { light, dark });
  }

  function drawKrakenHead(m, t) {
    const br = 1 + 0.03 * Math.sin(t * 0.8);                 // respiración
    const hw = 48 + (m.fed > 0 ? 6 : 0), hh = 44, rot = m.look * 0.2;
    const g = headGradients();
    const head = () => { ctx.beginPath(); ctx.ellipse(0, 0, hw, hh, rot, 0, TAU); };

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(br, br);

    ctx.shadowColor = KRAKEN_COL.headGlow; ctx.shadowBlur = 18;   // el brillo solo en el primer relleno
    ctx.fillStyle = KRAKEN_COL.head;
    head(); ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = g.light; ctx.fill();                      // luz por arriba (mismo camino)
    ctx.fillStyle = g.dark;  ctx.fill();                      // sombra por abajo

    ctx.fillStyle = KRAKEN_COL.wet;                           // brillo de mojado
    ctx.beginPath(); ctx.ellipse(-14, -18, 10, 5, -0.4, 0, TAU); ctx.fill();

    ctx.strokeStyle = KRAKEN_COL.wrinkle; ctx.lineWidth = 2;  // arrugas (un solo stroke)
    ctx.beginPath();
    for (let w = 0; w < 3; w++) {
      const r = 26 + w * 4, cx = -6 + w * 6, cy = -8 + w * 10;
      ctx.moveTo(cx + Math.cos(0.15 * Math.PI) * r, cy + Math.sin(0.15 * Math.PI) * r);
      ctx.arc(cx, cy, r, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();

    ctx.strokeStyle = KRAKEN_COL.headEdge; ctx.lineWidth = 2; // contorno
    head(); ctx.stroke();
    ctx.restore();

    // línea de agua
    ctx.strokeStyle = KRAKEN_COL.water; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(m.x, m.y + 4, 58, 50, 0, 0, TAU); ctx.stroke();
  }

  /* ============================================================
     NUBES DENSAS (Bro, 2026-12-05)
     Manchas espesas ancladas al MUNDO que cruzan el mapa y tapan lo que
     hay debajo (barcos, cofres, combates). Solo 3, bien separadas.
     Mejoras sobre la primera versión:
       · cada nube se pinta UNA vez en un sprite y luego solo se estampa
         (antes eran 5 degradados nuevos por nube y por frame);
       · forma irregular, distinta en cada nube, con sombreado suave;
       · aparecen y se van con fundido (antes saltaban de golpe);
       · no nacen encima del jugador y no se dibujan si están fuera de pantalla;
       · el minimapa las marca con un círculo tenue para poder esquivarlas.
     ============================================================ */
  const NUBE_COUNT = 3;          // pocas nubes
  const NUBE_MIN_SEP = 1400;     // distancia mínima entre centros
  const NUBE_MIN_PLAYER = 700;   // no nacen encima del jugador
  const NUBE_Q = 0.5;            // el sprite se pinta a media resolución (es difuso)
  const nubes = window.CIBER_NUBES = [];
  let nubeT = 0;

  function makeNubeSprite(c) {
    // Aleatorio con semilla: la forma es fija mientras vive la nube.
    let s = Math.floor(c.seed * 1e4) % 2147483647 || 1;
    const rnd = () => (s = s * 48271 % 2147483647) / 2147483647;
    const half = Math.ceil(c.r * 1.75), px = Math.ceil(half * 2 * NUBE_Q);
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const g2 = cv.getContext('2d');
    g2.scale(px / (half * 2), px / (half * 2)); g2.translate(half, half);
    const blobs = 10;
    for (let i = 0; i < blobs; i++) {
      const ang = rnd() * TAU, d = c.r * 0.6 * Math.sqrt(rnd());
      const bx = Math.cos(ang) * d * 1.3, by = Math.sin(ang) * d * 0.8;       // más ancha que alta
      const rr = c.r * (0.42 + rnd() * 0.3);
      const k = Math.max(0, Math.min(1, 0.5 + by / (c.r * 1.2)));             // 0 arriba (clara) .. 1 abajo (gris azulada)
      const col = Math.round(228 - 34 * k) + ',' + Math.round(238 - 30 * k) + ',' + Math.round(255 - 10 * k);
      const g = g2.createRadialGradient(bx, by, 0, bx, by, rr);
      g.addColorStop(0, 'rgba(' + col + ',0.42)');
      g.addColorStop(0.6, 'rgba(' + col + ',0.23)');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      g2.fillStyle = g; g2.beginPath(); g2.arc(bx, by, rr, 0, TAU); g2.fill();
    }
    c.sprite = cv; c.half = half;
  }

  function spawnNube(c) {
    // Zona aleatoria LEJOS de las otras nubes y del jugador (hasta 30 intentos).
    let x = 0, y = 0;
    for (let t = 0; t < 30; t++) {
      x = Math.random() * WORLD; y = Math.random() * WORLD;
      let ok = !(G.player && Math.hypot(G.player.x - x, G.player.y - y) < NUBE_MIN_PLAYER);
      for (const o of nubes) {
        if (!ok) break;
        if (o !== c && Math.hypot(o.x - x, o.y - y) < NUBE_MIN_SEP) ok = false;
      }
      if (ok) break;
    }
    c.x = x; c.y = y;
    c.r = 320 + Math.random() * 200;
    const a = Math.random() * TAU, sp = 15 + Math.random() * 15;
    c.vx = Math.cos(a) * sp; c.vy = Math.sin(a) * sp * 0.6;
    c.seed = Math.random() * 100;
    c.age = 0;                       // para el fundido de entrada
    makeNubeSprite(c);
  }

  window.drawClouds = function () {
    const t = G.time, dt = Math.min(0.05, Math.max(0, t - nubeT)); nubeT = t;
    while (nubes.length < NUBE_COUNT) { const c = {}; spawnNube(c); nubes.push(c); }
    const vw = window.innerWidth, vh = window.innerHeight, cam = G.camera;
    for (const c of nubes) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.age += dt;
      const edge = Math.min(c.x, WORLD - c.x, c.y, WORLD - c.y);               // <0 = fuera del mapa
      if (edge < -c.r) { spawnNube(c); continue; }
      const h = c.half * (1 + 0.025 * Math.sin(t * 0.25 + c.seed));            // respira muy despacio
      if (c.x + h < cam.x || c.x - h > cam.x + vw || c.y + h < cam.y || c.y - h > cam.y + vh) continue;
      const fade = Math.min(1, c.age / 3, Math.max(0, (edge + c.r) / c.r));    // entra en 3 s, sale al llegar al borde
      ctx.globalAlpha = Math.min(1, fade * 2.1);                               // 2.1 compensa los 0.42 por mancha: el centro queda ~0.9
      ctx.drawImage(c.sprite, c.x - h, c.y - h, h * 2, h * 2);
    }
    ctx.globalAlpha = 1;
  };

  window.drawMonsters = function () {
    if (!monsters || !G.started) return;
    const t = G.time, vw = window.innerWidth, vh = window.innerHeight, cam = G.camera;
    for (const m of monsters) {
      if (m.x < cam.x - 300 || m.x > cam.x + vw + 300 || m.y < cam.y - 300 || m.y > cam.y + vh + 300) continue;
      const near = m.state === 'grip' ? 1.5 : m.grab;
      ctx.save();
      const sh = ctx.createRadialGradient(m.x, m.y, 10, m.x, m.y, 170);        // sombra oscura bajo el agua
      sh.addColorStop(0, 'rgba(20,0,40,0.55)'); sh.addColorStop(1, 'rgba(20,0,40,0)');
      ctx.fillStyle = sh; ctx.fillRect(m.x - 170, m.y - 170, 340, 340);
      ctx.strokeStyle = 'rgba(255,60,172,' + (0.25 + 0.15 * Math.sin(t * 2 + m.ph)) + ')'; ctx.lineWidth = 2;
      for (let k = 0; k < 2; k++) { const f = (t * 0.5 + k * 0.5 + m.ph) % 1; ctx.globalAlpha = 1 - f; ctx.beginPath(); ctx.arc(m.x, m.y, 50 + f * 90, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.lineCap = 'round';
      // Kraken OPTIMIZADO (Bro, 2026-12-05): mismo aspecto con volumen, pero
      // sin crear arrays ni gradientes en cada frame y con el lado de la luz
      // fijo por tentáculo (ya no se retuerce el brillo en horizontal).
      for (let i = 0; i < 8; i++) tentacle(m, i, 8, t, near);
      drawKrakenHead(m, t);
      const eyeCol = near > 0.5 ? '#ff2a3c' : '#b7ff3c';                        // ojos: verdes, rojos si va a atrapar
      const blink = (Math.sin(t * 0.9 + m.ph * 3) > 0.96) ? 0.15 : 1;
      for (const sx of [-1, 1]) {
        const ex = m.x + Math.cos(m.look) * 6 + sx * 17 * Math.cos(m.look + 1.57) * 0 + sx * 16, ey = m.y - 8 + Math.sin(m.look) * 5;
        ctx.globalCompositeOperation = 'lighter';
        const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 30); eg.addColorStop(0, eyeCol); eg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.55; ctx.fillStyle = eg; ctx.fillRect(ex - 30, ey - 30, 60, 60);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.fillStyle = eyeCol; ctx.beginPath(); ctx.ellipse(ex, ey, 8, 8 * blink, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0a0014'; ctx.beginPath(); ctx.ellipse(ex + Math.cos(m.look) * 2.5, ey + Math.sin(m.look) * 2.5, 3, 5 * blink, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  };

  /* ============================================================
     3) MÚSICA Y CAMPANA
     ============================================================ */
  const music = new Audio('static/audio/music.mp3');
  music.loop = true; music.preload = 'auto';   // se descarga al cargar la página para que esté lista al ZARPAR (con 'none' en conexiones lentas no arrancaba)
  music.addEventListener('ended', () => { music.currentTime = 0; music.play().catch(() => {}); });   // bucle de respaldo
  music.addEventListener('error', () => { if (typeof toast === 'function') toast('⚠ La música de fondo no pudo cargarse. Revisa tu conexión y recarga.'); });
  const bell = new Audio('static/audio/campana.wav');   // el WAV reemplaza al MP3 (el mp3 queda en disco, sin usarse)
  bell.preload = 'auto'; bell.volume = 0.85;
  let musicOn = lsGet('cp_music_on', '1') !== '0';
  let musicVol = Math.min(1, Math.max(0, parseFloat(lsGet('cp_music_vol', '0.35')) || 0));
  const volEl = $('musicVol'), mBtn = $('musicBtn');
  volEl.value = Math.round(musicVol * 100);
  function paintMusic() { music.volume = musicVol; mBtn.textContent = (musicOn && musicVol > 0) ? '🎵' : '🔇'; mBtn.title = musicOn ? 'Apagar la música' : 'Encender la música'; }
  function playMusic() { if (musicOn && G.started) music.play().catch(() => { /* el reintento de abajo lo vuelve a intentar */ }); }
  setInterval(() => { if (musicOn && G.started && music.paused) playMusic(); }, 2000);   // reintenta cada 2 s si la música no arrancó (conexión lenta o bloqueo del navegador)
  paintMusic();
  mBtn.addEventListener('click', () => {
    musicOn = !musicOn; lsSet('cp_music_on', musicOn ? '1' : '0'); paintMusic();
    if (musicOn) { if (musicVol === 0) { musicVol = 0.35; volEl.value = 35; paintMusic(); } playMusic(); } else music.pause();
  });
  volEl.addEventListener('input', () => {
    musicVol = volEl.value / 100; lsSet('cp_music_vol', String(musicVol)); paintMusic();
    if (musicVol > 0 && musicOn && music.paused) playMusic();
  });
  $('playBtn').addEventListener('click', () => { playMusic(); });                  // el clic de ZARPAR es el gesto que permite el audio
  document.addEventListener('pointerdown', () => { if (musicOn && G.started && music.paused) playMusic(); }, { passive: true });

  window.onPortArrive = function () {
    if (!AudioSys.muted) { try { bell.currentTime = 0; bell.play().catch(() => {}); } catch (e) { /* el navegador bloqueó el audio */ } }
    NET.post('/api/game/stat', { event: 'dock' });
  };

  /* ============================================================
     4) ESTADÍSTICAS
     ============================================================ */
  const KILL_LABELS = { ai0: 'El Demonio Rojo', ai1: 'El Velero Vampiro', ai2: 'El Barco Fantasma', ai3: 'El Cascarón Oxidado',
    generic: 'Barco Enemigo', sim0: 'La Perla Negra (SIM)', sim1: 'Capitana Rosa (SIM)', sim2: 'El Tiburón (SIM)' };
  function killKey(e) {
    if (e.kind === 'sim') { const i = SIM_NAMES.findIndex((s) => s.name === e.name); return 'sim' + Math.max(0, i); }
    if (e.typeIdx !== null && e.typeIdx !== undefined && e.typeIdx >= 0) return 'ai' + e.typeIdx;
    return 'generic';
  }
  window.onPlayerKill = function (e) {
    addFloatText(e.x, e.y - 44, '+1 hundido', '#b7ff3c');
    NET.post('/api/game/stat', { event: 'kill', type: killKey(e) });
  };
  const wrapDestroy = PlatformAPI.destroyShip.bind(PlatformAPI);
  PlatformAPI.destroyShip = function (ship) {
    const r = wrapDestroy(ship);
    if (r.ok && ship && ship.kind === 'player') NET.post('/api/game/stat', { event: 'death', cause: ship._monsterKill ? 'monster' : 'ship' });
    return r;
  };

  const fmtDur = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return h ? h + ' h ' + m + ' min' : (m ? m + ' min ' + x + ' s' : x + ' s'); };
  let lastStats = null;
  function renderStats(s) {
    lastStats = s;
    $('stCaptain').textContent = s.user;
    const max = Math.max(1, ...Object.values(s.kills));
    const rows = Object.keys(KILL_LABELS).map((k) => {
      const n = s.kills[k] || 0;
      return '<div class="st-row"><span>' + KILL_LABELS[k] + '</span><div class="st-bar"><i style="width:' + Math.round(n / max * 100) + '%"></i></div><b>' + n + '</b></div>';
    }).join('');
    $('stBody').innerHTML =
      '<div class="st-grid">' +
      '<div class="st-box"><small>BARCOS HUNDIDOS</small><b>' + s.total_kills + '</b></div>' +
      '<div class="st-box"><small>TIEMPO JUGADO</small><b>' + fmtDur(s.play_seconds) + '</b></div>' +
      '<div class="st-box"><small>RITMO</small><b>' + (s.kills_per_hour === null ? '—' : s.kills_per_hour + ' / h') + '</b></div>' +
      '<div class="st-box"><small>SESIÓN ACTUAL</small><b>' + fmtDur(s.session_seconds) + '</b></div>' +
      '<div class="st-box"><small>SESIÓN MÁS LARGA</small><b>' + fmtDur(s.longest_session) + '</b></div>' +
      '<div class="st-box"><small>ATRAQUES EN PUERTO</small><b>' + s.dockings + '</b></div>' +
      '<div class="st-box"><small>HUNDIDO POR BARCOS</small><b>' + s.deaths_ship + '</b></div>' +
      '<div class="st-box"><small>HUNDIDO POR MONSTRUOS</small><b>' + s.deaths_monster + '</b></div>' +
      '<div class="st-box"><small>COFRES REALES COBRADOS</small><b>' + s.chests_paid + '</b></div>' +
      '<div class="st-box"><small>MONEDAS SACRIFICADAS</small><b>' + s.burns + '</b></div>' +
      '</div><h3 style="margin:6px 0;font-size:13px;letter-spacing:.1em;color:#8fa6d6">BARCOS HUNDIDOS POR TIPO</h3>' + rows;
  }
  function openStats() {
    $('statsPanel').classList.remove('hidden'); $('shareMsg').textContent = '';
    fetch('/api/game/stats', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then((r) => r.json()).then((s) => { if (s.ok) renderStats(s); else $('stBody').textContent = s.error || 'No se pudieron cargar.'; },
        () => { $('stBody').textContent = 'Sin conexión con el servidor.'; });
  }
  $('statsBtn').addEventListener('click', openStats);
  $('closeStats').addEventListener('click', () => $('statsPanel').classList.add('hidden'));
  $('statsPanel').addEventListener('click', (e) => { if (e.target.id === 'statsPanel') $('statsPanel').classList.add('hidden'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('statsPanel').classList.add('hidden'); });
  $('shareStats').addEventListener('click', () => {
    const s = lastStats; if (!s) return;
    const kills = Object.keys(KILL_LABELS).filter((k) => s.kills[k]).map((k) => KILL_LABELS[k] + ' ×' + s.kills[k]).join(', ') || 'ninguno todavía';
    const txt = '🏴‍☠️ CIBER-PIRATA · Capitán ' + s.user + '\n' +
      '⚓ Barcos hundidos: ' + s.total_kills + ' (' + kills + ')\n' +
      '⏱ Tiempo jugado: ' + fmtDur(s.play_seconds) + ' · sesión más larga: ' + fmtDur(s.longest_session) + '\n' +
      (s.kills_per_hour === null ? '' : '⚡ Ritmo: ' + s.kills_per_hour + ' barcos por hora\n') +
      '🐙 Hundido por monstruos: ' + s.deaths_monster + ' veces · 💰 Cofres cobrados: ' + s.chests_paid + '\n' +
      '¿Puedes superarme? ' + location.origin + '/juego';
    const done = () => { $('shareMsg').textContent = '¡Copiado! Pégalo en el grupo de la comunidad.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => { $('shareMsg').textContent = 'No se pudo copiar.'; });
    else { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { /* nada */ } ta.remove(); }
  });

  /* ============================================================
     Bucle de extras (lo llama game.js cada frame)
     ============================================================ */
  window.updateExtras = function (dt) {
    const p = G.player;
    updateMonsters(dt);
    if (p.afterT > 0) p.afterT -= dt;
    if (p.burnT > 0 && Math.random() < 0.9) {                        // llamarada de popa
      G.particles.push({ x: p.x - Math.cos(p.angle) * 34 + rand(-5, 5), y: p.y - Math.sin(p.angle) * 34 + rand(-5, 5),
        vx: -Math.cos(p.angle) * 120 + rand(-40, 40), vy: -Math.sin(p.angle) * 120 + rand(-40, 40), life: 0.5, maxLife: 0.5,
        color: Math.random() < 0.5 ? '#ff7a1a' : '#ffd700', size: 4.5 });
    }
    const tier = tierTime(p), tag = $('engineTag');
    if (tier > 0 && p.respawnT <= 0) {
      const fixed = p.afterT > 0;
      tag.className = fixed ? 'fixed' : '';
      tag.textContent = fixed ? '🔥 MOTOR EMPUJADO · 0→5 nudos en ' + (tier / 2) + ' s'
                              : '⚠ CASCO DAÑADO · 0→5 nudos en ' + tier + ' s (quema una moneda con Q o B para acelerar el doble)';
      if (tier > lastTier) toast('Casco dañado: tu motor tarda ' + tier + ' s en llegar a 5 nudos. Atraca en un puerto para repararlo.');
    } else tag.className = 'hidden';
    lastTier = tier;
    $('burnBtn').classList.toggle('ready', (p.holdMicros | 0) >= 1000 && p.respawnT <= 0 && !burnBusy);
    $('speedGroup').classList.toggle('overdrive', playerKnots() > 5.3);
  };
})();
