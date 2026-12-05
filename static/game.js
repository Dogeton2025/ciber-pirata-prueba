'use strict';
/* =====================================================================
   CIBER-PIRATA: MAR DE COMISIONES — demo jugable en 1 archivo
   ---------------------------------------------------------------------
   Economía en MICRO-UNIDADES enteras (micros): 1 micro = $0.000001 USD
   (1000 micros = $0.001). El 60% de $0.007 = $0.0042 y el 5% de $0.005 =
   $0.00025 quedan exactos en micros, sin errores de decimales flotantes.
   NUNCA se usa aritmética de decimales flotantes para el dinero:
   todos los saldos son enteros y solo se formatean al mostrarse.
   ===================================================================== */

/* ---- Enlaces oficiales ---- */
const TELEGRAM_CHANNEL = 'https://t.me/Pirata_Coin_Canal'; // canal oficial (enlace estable)
const PIRATA_COIN_WEB_URL = 'https://dogeton2025.github.io/pirata-coin/'; // web oficial de Pirata Coin (GitHub Pages)
                                // El botón PIRATA COIN abre esta web; si alguna vez se vacía,
                                // vuelve a abrir el canal de Telegram como respaldo.

/* ---- Guardado local seguro (localStorage puede no existir en pruebas) ---- */
const store = {
  get(k) { try { return (typeof localStorage !== 'undefined') ? localStorage.getItem(k) : null; } catch (e) { return null; } },
  set(k, v) { try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: la demo sigue funcionando */ } },
};
const USERNAME_KEY = 'pirataCoinUsername';

/* ---- Constantes del mundo ---- */
const WORLD = 4000;              // el archipiélago mide 4000 x 4000 px (se agrandó para los puertos herradura)
let WITHDRAW_MIN_MICROS = 1000000;  // retiro mínimo: $1.000 USD = 1.000.000 micros
const HOT_LOOT_SECONDS = 45;     // temporizador de "botín caliente"
const LLUVIA_INTERVALO_MS = 120000; // lluvia automática cada 120 s (antes 90 s: caían demasiados cofres)
const LLUVIA_IMPACTOS = 2;         // impactos por lluvia automática (antes 3)
const MAX_BARCOS = 10;             // tope de barcos en el mar en la demo (jugador + IA + simulados)
const SEA_FUND_THRESHOLD_MICROS = 10000; // $0.010: al llegar, el Fondo del Mar cae como lluvia de 10 cofres reales
const WORKER_SHARE_PCT = 60;             // nuevo reparto: trabajador 60%, Fondo del Mar 5%
const SEA_SHARE_PCT = 5;                 // (el 35% restante — referente, admins, seguridad, empresa — no se paga en la demo)
const AI_BASE = 4;                       // rivales IA con 1 jugador en el mar
const AI_MAX = 7;                        // máximo de rivales IA (escalan con los jugadores)
const CHEST_OPEN_RADIUS = 78;    // distancia para abrir un cofre con E / clic / botón táctil
const PLAYER_RADIUS = 26;
const CHEST_RADIUS = 20;         // radio visual del cofre flotante
const CHEST_PICKUP_RADIUS = PLAYER_RADIUS + CHEST_RADIUS + 10; // 56: antes la recogida automática de cofres; desde 2026-12-04 los cofres solo se abren con E / ABRIR (se conserva la constante por compatibilidad)
const SPAWN_SHIELD_SECONDS = 2;  // escudo de invulnerabilidad al reaparecer (anti-campeo)

/* ---- Catálogo REAL de Pirata Coin (precios en micros: 1 micro = $0.000001) ---- */
const CATALOG = [
  { red:'TikTok',    accion:'Like',                    micros:5000  },
  { red:'TikTok',    accion:'Seguidores',              micros:50000 },
  { red:'TikTok',    accion:'Comentario positivo',     micros:50000 },
  { red:'TikTok',    accion:'Compartir publicación',   micros:10000 },
  { red:'TikTok',    accion:'Ver Reel',                micros:7000  },
  { red:'YouTube',   accion:'Like',                    micros:5000  },
  { red:'YouTube',   accion:'Suscriptores',            micros:20000 },
  { red:'YouTube',   accion:'Comentario positivo',     micros:20000 },
  { red:'YouTube',   accion:'Compartir en otras redes',micros:10000 },
  { red:'YouTube',   accion:'Ver video corto / Reel',  micros:5000  },
  { red:'YouTube',   accion:'Ver video largo',         micros:10000 },
  { red:'Telegram',  accion:'Like o reacción',         micros:5000  },
  { red:'Telegram',  accion:'Seguidores (grupo/canal)',micros:10000 },
  { red:'Telegram',  accion:'Comentario positivo',     micros:10000 },
  { red:'Telegram',  accion:'Compartir en grupos',     micros:5000  },
  { red:'Instagram', accion:'Like',                    micros:5000  },
  { red:'Instagram', accion:'Seguidores',              micros:20000 },
  { red:'Instagram', accion:'Comentario positivo',     micros:20000 },
  { red:'Instagram', accion:'Compartir publicación',   micros:10000 },
  { red:'Instagram', accion:'Ver Reel',                micros:7000  },
  { red:'Facebook',  accion:'Like o reacciones',       micros:3000  },
  { red:'Facebook',  accion:'Seguidores en páginas',   micros:10000 },
  { red:'Facebook',  accion:'Comentario positivo',     micros:10000 },
  { red:'Facebook',  accion:'Compartir publicación',   micros:10000 },
  { red:'Facebook',  accion:'Ver Reel',                micros:7000  },
  { red:'X',         accion:'Like',                    micros:3000  },
  { red:'X',         accion:'Seguidores',              micros:10000 },
  { red:'X',         accion:'Comentario positivo',     micros:10000 },
  { red:'X',         accion:'Compartir publicación',   micros:10000 },
  { red:'WhatsApp',  accion:'Seguidores en canales',   micros:10000 },
  { red:'Tráfico web',accion:'Visita a página (40 s)', micros:10000 },
];

/* ---- Utilidades ---- */
const TAU = Math.PI * 2;
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function dist(x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); }
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function angLerp(a, b, t) { return a + angDiff(a, b) * clamp(t, 0, 1); }
/* Formatea micros enteros como $X.XXX (3 decimales, sin decimales flotantes).
   Los micros por debajo de $0.001 se truncan al mostrar (p. ej. $0.0042 se
   ve como $0.004); para verlos exactos usa fmtMoneyFine. */
function fmtMoney(micros) {
  const neg = micros < 0; const a = Math.floor(Math.abs(micros));
  const d = Math.floor(a / 1000000), mils = Math.floor((a % 1000000) / 1000);
  return (neg ? '-$' : '$') + d + '.' + String(mils).padStart(3, '0');
}
/* Formato fino: muestra hasta 6 decimales quitando ceros finales
   (p. ej. 250 micros → $0.00025; 4200 micros → $0.0042). Para el
   Fondo del Mar y el desglose de cada misión. */
function fmtMoneyFine(micros) {
  const neg = micros < 0; const a = Math.floor(Math.abs(micros));
  const d = Math.floor(a / 1000000), frac = a % 1000000;
  if (frac === 0) return (neg ? '-$' : '$') + d;
  const s = String(frac).padStart(6, '0').replace(/0+$/, '');
  return (neg ? '-$' : '$') + d + '.' + s;
}
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
/* Convierte un color #rrggbb a rgba(r,g,b,a) */
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

/* ---- Estado global del juego ---- */
const G = {
  started: false,
  username: '',          // nombre de usuario del jugador (sobre su barco y en el HUD)
  time: 0,
  walletMicros: 0,          // Billetera Web (saldo seguro, intocable)
  seaFundMicros: 0,         // Fondo del Mar: el 5% de cada misión; al llegar a $0.010 cae como lluvia de cofres
  player: null,
  enemies: [],
  bolts: [],
  chests: [],
  falling: [],        // cofres cayendo del cielo (aún no han impactado en el agua)
  coins: [],
  particles: [],
  ripples: [],
  floatTexts: [],
  motes: [],          // motitas de neón a la deriva en el océano
  starfall: null,         // { streaks:[{x,y,tx,ty,t,dur}], pendingGroups:[{x,y,real}] }
  chestSeq: 0,
  camera: { x: 0, y: 0 },
  dockedPort: null,       // puerto en el que estamos atracados (o null)
  toastTimer: null,
  chestOpenedTotal: 0,
  rainNext: LLUVIA_INTERVALO_MS / 1000, // segundos hasta la próxima lluvia automática
};

/* ---- Sprites de los puertos (PNG herradura incrustados en base64) ----
   Los 4 puertos son imágenes PNG transparentes de 1600×1600, reducidas a
   1024×1024 e incrustadas aquí como data URI para que el juego siga
   siendo UN SOLO index.html sin archivos externos. Originales en assets/.
   Si un sprite aún no cargó, drawPorts dibuja el viejo domo de energía. */
const PORT_SPRITES = {
  cifrado: 'static/assets/puerto-cifrado.webp',
  nebulosa: 'static/assets/isla-nebulosa.webp',
  faro: 'static/assets/faro-del-contrato.webp',
  astillero: 'static/assets/astillero-fantasma.webp',
};
const PORT_IMGS = {};
(function loadPortSprites() {
  if (typeof Image === 'undefined') return; // en el harness de pruebas no hay Image
  for (const key of Object.keys(PORT_SPRITES)) {
    const img = new Image();
    img.src = PORT_SPRITES[key];
    PORT_IMGS[key] = img;
  }
})();

/* ---- Sprites PNG incrustados (islas, barcos, boyas, cofres, moneda) ----
   Los 19 sprites son PNG transparentes de 1600×1600, reducidos a su
   tamaño de juego (islas y barcos 512, boyas y cofres 256, moneda 128)
   e incrustados aquí como data URI para que el juego siga siendo UN SOLO
   index.html sin archivos externos. Originales en assets/.
   Si un sprite aún no cargó, cada dibujo usa su viejo dibujo de código. */
const SPRITES = {
  islaGrande: 'static/assets/isla-rocosa-grande.webp',
  islaGrietas: 'static/assets/isla-grietas-moradas.webp',
  islaMediana: 'static/assets/isla-mediana-v2.webp',   // v2: fondo exterior transparentado (la v1 era un cuadrado opaco)
  islote: 'static/assets/islote-pequeno.webp',
  barcoJugador: 'static/assets/barco-jugador-galeon.webp',
  barcoDemonio: 'static/assets/barco-demonio-rojo.webp',
  barcoVampiro: 'static/assets/barco-velero-vampiro.webp',
  barcoFantasma: 'static/assets/barco-fantasma.webp',
  barcoCascaron: 'static/assets/barco-cascaron-oxidado.webp',
  barcoPerla: 'static/assets/barco-perla-negra.webp',
  barcoRosa: 'static/assets/barco-capitana-rosa.webp',
  barcoTiburon: 'static/assets/barco-tiburon.webp',
  boyaCian: 'static/assets/boya-neon-cian.webp',
  boyaVioleta: 'static/assets/boya-neon-violeta.webp',
  boyaDorada: 'static/assets/boya-neon-dorada.webp',
  boyaVerde: 'static/assets/boya-neon-verde.webp',
  cofreCerrado: 'static/assets/cofre-cerrado.webp',
  cofreAbierto: 'static/assets/cofre-abierto.webp',
  monedaOro: 'static/assets/moneda-oro.webp',
};
const SPRITE_IMGS = {};
(function loadSprites() {
  if (typeof Image === 'undefined') return; // en el harness de pruebas no hay Image
  for (const key of Object.keys(SPRITES)) {
    const img = new Image();
    img.src = SPRITES[key];
    SPRITE_IMGS[key] = img;
  }
})();
/* Fracción del PNG que ocupa cada variante de isla (medida en el alfa):
   el tamaño en el mundo es 2r / fill para que la roca calce con su radio. */
const ISLA_FILL = { grande: 0.930, grietas: 0.970, mediana: 0.861, islote: 0.805 };
const ISLA_SPRITE = { grande: 'islaGrande', grietas: 'islaGrietas', mediana: 'islaMediana', islote: 'islote' };
/* Boyas: una por color de puerto; tamaño para que el cuerpo mida ~30 px. */
const BUOY_SPRITE = { cifrado: 'boyaCian', nebulosa: 'boyaVioleta', faro: 'boyaDorada', astillero: 'boyaVerde' };
const BUOY_SIZE = { boyaCian: 30, boyaVioleta: 59, boyaDorada: 64, boyaVerde: 55 };
const SHIP_SPRITE_SIZE = 78; // largo del barco en el mundo (el casco de código medía 68)
const CHEST_SPRITE_SIZE = 65; // el cofre de código medía 30×20; el sprite se ve mejor algo mayor
const COIN_SPRITE_SIZE = 29;  // la moneda de código medía 18 de diámetro
/* ---- Mapa: 4 puertos seguros + 14 islas salvajes ---- */
/* ROTACIÓN DE LOS PUERTOS (Bro, 2026-12-03: "Que giren, pero muy lento"):
   cada puerto gira MUY despacio — 1,5° por segundo, una vuelta completa
   en 4 minutos — tan lento que un jugador que viene en línea recta hacia
   el puerto tiene tiempo de sobra para darle una curvita y meterse por la
   entrada. El ángulo del dibujo y el del hueco en la colisión usan LA
   MISMA variable (portGapAngle), así el hueco se mueve con el dibujo.
   Los centros de los puertos son fijos: solo gira la herradura. */
const PORT_ROT_SPEED = 1.5 * Math.PI / 180; // rad/s (1,5°/s) — ajustable
/* Geometría de la herradura (medida en los PNG de 1600×1600, dibujados a
   ~489 px en el mundo): outerR = borde exterior de la roca, innerR =
   radio de la bahía (zona segura), gapHalf = semi-ancho angular de la
   entrada (el hueco medido en las imágenes es de ~12-25°; 24° da margen
   para que el barco, de 52 px de ancho, pase cómodo). baseGap = ángulo
   inicial de la entrada: cada puerto mira al centro del mapa. */
const PORTS = [
  { id: 0, name: 'Puerto Cifrado',     x: 600,  y: 600,  r: 220, outerR: 220, innerR: 95, gapHalf: 0.42, baseGap: Math.PI / 4,      img: 'cifrado' },
  { id: 1, name: 'Isla Nebulosa',      x: 3400, y: 600,  r: 220, outerR: 220, innerR: 95, gapHalf: 0.42, baseGap: 3 * Math.PI / 4,  img: 'nebulosa' },
  { id: 2, name: 'Faro del Contrato',  x: 600,  y: 3400, r: 220, outerR: 220, innerR: 95, gapHalf: 0.42, baseGap: -Math.PI / 4,     img: 'faro' },
  { id: 3, name: 'Astillero Fantasma', x: 3400, y: 3400, r: 220, outerR: 220, innerR: 95, gapHalf: 0.42, baseGap: -3 * Math.PI / 4, img: 'astillero' },
];
/* Ángulo actual de la entrada de un puerto (gira despacio con el tiempo) */
function portGapAngle(p) { return p.baseGap + PORT_ROT_SPEED * G.time; }
/* (La diferencia angular envuelta la da angDiff, ya definida en las
   utilidades: mis usos son Math.abs(angDiff(...)), así que el signo da igual) */
/* Las 14 islas comparten 4 variantes de sprite: 2 rocosas grandes, 2 con
   grietas moradas (las de la cobertura de sigilo), 3 medianas y 7 islotes.
   El radio de colisión (r) no cambia: el dibujo calza con él. */
const WILD = [
  { x: 1200, y: 1200, r: 110, v: 'grietas' }, { x: 2000, y: 933,  r: 90,  v: 'islote' },
  { x: 2800, y: 1267, r: 120, v: 'grande' },  { x: 1667, y: 1867, r: 100, v: 'mediana' },
  { x: 2400, y: 2000, r: 130, v: 'grande' },  { x: 933,  y: 2267, r: 95,  v: 'islote' },
  { x: 3067, y: 2400, r: 110, v: 'mediana' }, { x: 1467, y: 2933, r: 120, v: 'grietas' },
  { x: 2267, y: 3067, r: 85,  v: 'islote' },  { x: 3333, y: 1733, r: 95,  v: 'islote' },
  { x: 1133, y: 3333, r: 100, v: 'mediana' }, { x: 2667, y: 400,  r: 80,  v: 'islote' },
  { x: 400,  y: 1733, r: 85,  v: 'islote' },  { x: 3600, y: 2800, r: 100, v: 'islote' },
];
function inIsland(x, y, margin) {
  for (const isl of WILD) if (dist(x, y, isl.x, isl.y) < isl.r + (margin || 0)) return isl;
  return null;
}
/* Dentro de la bahía de un puerto (zona segura: no se dispara, se atraca) */
function inPort(x, y) { for (const p of PORTS) if (dist(x, y, p.x, p.y) < p.innerR) return p; return null; }
/* Huella completa del puerto (roca + bahía): para colocar cosas fuera de él */
function portBlocks(x, y, margin) { for (const p of PORTS) if (dist(x, y, p.x, p.y) < p.outerR + (margin || 0)) return p; return null; }
function nearestPort(x, y) { let best = null, bd = 1e9; for (const p of PORTS) { const d = dist(x, y, p.x, p.y); if (d < bd) { bd = d; best = p; } } return { port: best, d: bd }; }
/* ---- Colisión de herradura ----
   Un puerto ya NO es un círculo sólido: es un anillo de roca (banda entre
   innerR y outerR) con una entrada (sector angular gapHalf alrededor de
   portGapAngle). Un barco en la banda y fuera del sector rebota contra la
   roca; por el hueco entra a la bahía. No se puede entrar por detrás. */
function collidePorts(ship) {
  for (const p of PORTS) {
    const dx = ship.x - p.x, dy = ship.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < p.innerR) continue;                    // en la bahía: agua libre
    if (d >= p.outerR + PLAYER_RADIUS) continue;   // fuera del puerto
    const gap = portGapAngle(p);
    const ang = Math.atan2(dy, dx);
    if (Math.abs(angDiff(ang, gap)) <= p.gapHalf) continue; // pasa por la entrada
    // Roca: empujar hacia fuera (si viene de fuera) o hacia dentro (si viene de la bahía)
    const mid = (p.innerR + p.outerR) / 2;
    const nx = d > 0.01 ? dx / d : Math.cos(gap);
    const ny = d > 0.01 ? dy / d : Math.sin(gap);
    if (d > mid) { ship.x = p.x + nx * (p.outerR + PLAYER_RADIUS - 4); ship.y = p.y + ny * (p.outerR + PLAYER_RADIUS - 4); }
    else { ship.x = p.x + nx * (p.innerR - PLAYER_RADIUS + 4); ship.y = p.y + ny * (p.innerR - PLAYER_RADIUS + 4); }
    const vr = ship.vx * nx + ship.vy * ny;
    if (vr < 0) { ship.vx -= vr * nx; ship.vy -= vr * ny; }
  }
}
/* Expulsar un barco de la bahía por la boca de la entrada (escudo del
   puerto): con botín caliente el jugador no puede atracar, y los enemigos
   nunca pueden quedarse dentro. Si el barco está en el sector de la
   entrada sale en radial; si no, el escudo lo saca por la boca. */
function ejectThroughGap(ship, port) {
  const gap = portGapAngle(port);
  const d = dist(ship.x, ship.y, port.x, port.y);
  const ang = Math.atan2(ship.y - port.y, ship.x - port.x);
  let nx, ny;
  if (Math.abs(angDiff(ang, gap)) <= port.gapHalf && d > 0.01) { nx = (ship.x - port.x) / d; ny = (ship.y - port.y) / d; }
  else { nx = Math.cos(gap); ny = Math.sin(gap); }
  ship.x = port.x + nx * (port.outerR + PLAYER_RADIUS + 4);
  ship.y = port.y + ny * (port.outerR + PLAYER_RADIUS + 4);
  ship.vx = nx * 120; ship.vy = ny * 120;
}
/* Puerto de reaparición: ALEATORIO y distinto al anterior, y el más
   alejado de los enemigos vivos (para que nadie pueda campear el punto
   de reaparición). Bro lo pidió: morir siempre en el mismo puerto
   dejaba a los enemigos esperándote allí para matarte otra vez. */
function pickRespawnPort(ship) {
  const others = [];
  if (ship.kind === 'player') {
    for (const e of G.enemies) if (e.respawnT <= 0 && e.hp > 0) others.push(e);
  } else {
    if (G.player && G.player.respawnT <= 0 && G.player.hp > 0) others.push(G.player);
    for (const e of G.enemies) if (e !== ship && e.respawnT <= 0 && e.hp > 0) others.push(e);
  }
  let best = null, bestScore = -1;
  for (const p of PORTS) {
    if (ship.lastPortId !== null && ship.lastPortId !== undefined && p.id === ship.lastPortId) continue; // nunca el mismo puerto dos veces seguidas
    let minD = 1e9;
    for (const o of others) minD = Math.min(minD, dist(p.x, p.y, o.x, o.y));
    minD = Math.min(minD, dist(p.x, p.y, ship.x, ship.y)); // alejarse también del punto donde murió
    if (minD > bestScore) { bestScore = minD; best = p; }
  }
  if (best) return best;
  // Defensa: si por algún motivo no hay candidato, cualquier puerto distinto al anterior
  for (const p of PORTS) if (p.id !== ship.lastPortId) return p;
  return PORTS[0];
}
/* Busca un punto de agua libre (fuera de islas y puertos) cerca de (x,y) */
function freeWaterNear(x, y, tries) {
  for (let i = 0; i < (tries || 12); i++) {
    const px = clamp(x + rand(-160, 160), 60, WORLD - 60);
    const py = clamp(y + rand(-160, 160), 60, WORLD - 60);
    if (!inIsland(px, py, 30) && !portBlocks(px, py, 30)) return { x: px, y: py };
  }
  return { x: clamp(x, 60, WORLD - 60), y: clamp(y, 60, WORLD - 60) };
}
/* ¿La línea de visión entre (x1,y1) y (x2,y2) está cortada por una isla? */
function segmentBlocked(x1, y1, x2, y2) {
  for (const isl of WILD) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((isl.x - x1) * dx + (isl.y - y1) * dy) / len2;
    t = clamp(t, 0, 1);
    const cx = x1 + dx * t, cy = y1 + dy * t;
    if (dist(cx, cy, isl.x, isl.y) < isl.r - 4) return true;
  }
  return false;
}

/* ---- Barcos rivales IA: 4 identidades con capacidades DISTINTAS ----
   Cada barco tiene velocidad, casco, daño, radio de detección y memoria
   (cuánto tarda en perderte al romper la línea de visión) propios.
   El jugador es el referente: velocidad máx. 250, daño 12, casco 100. */
const PLAYER_MAX_SPEED = 250;
/* ---- Velocímetro en nudos + cofrecito de botín (2026-12-03) ----
   1 nudo = 50 px/s, así que 5 nudos = PLAYER_MAX_SPEED (250 px/s).
   La velocidad máxima depende del casco (ver hpSpeedFactor).
   Girar fuerte sangra velocidad (se pierde en las curvas);
   ir recto la conserva. */
const PX_PER_KNOT = 50;          // px/s por nudo
const MAX_KNOTS = 5;             // velocidad máxima en nudos
/* IMPULSO ELIMINADO 2026-12-04: ya no hay botón "A TODA VELA" ni
   Shift para acelerar. En su lugar, la velocidad máxima depende del
   casco: un barco dañado es más lento y uno sano es más rápido
   (ver hpSpeedFactor y playerSpeedCap). Girar fuerte sigue sangrando
   velocidad en las curvas; ir recto la conserva. */
const TURN_BLEED_REF = 8;        // rad/s de giro que producen el sangrado máximo
const TURN_BLEED_MAX = 0.55;     // factor de velocidad por segundo a giro máximo
const LOOT_CHEST_SIZE = 28;      // tamaño del cofrecito parpadeante sobre los barcos
const AI_TYPES = [
  { name: 'El Demonio Rojo', color: '#ff2a3c', trait: 'Muy agresivo: sus cañones pegan muy duro y tiene mucho casco.',
    maxHp: 140, speed: 180, chaseSpeed: 215, dmg: 16, detect: 560, loseDelay: 1.5, alpha: 1 },
  { name: 'El Velero Vampiro', color: '#b537f2', trait: 'Rápido y te detecta desde lejos, pero tiene poco casco.',
    maxHp: 70, speed: 215, chaseSpeed: 250, dmg: 10, detect: 700, loseDelay: 1.5, alpha: 1 },
  { name: 'El Barco Fantasma', color: '#9fd8ff', trait: 'EL MÁS RÁPIDO: te alcanza si vas lento; escóndete tras las islas y te pierde.',
    maxHp: 90, speed: 235, chaseSpeed: 270, dmg: 12, detect: 620, loseDelay: 0.6, alpha: 0.55 },
  { name: 'El Cascarón Oxidado', color: '#e07b2e', trait: 'Lento y débil, con poco casco: botín fácil para empezar.',
    maxHp: 60, speed: 120, chaseSpeed: 140, dmg: 8, detect: 340, loseDelay: 1.5, alpha: 1 },
];
/* Stats genéricos para los barcos invocados por el simulador del creador
   (no son uno de los 4 rivales con nombre). */
const GENERIC_ENEMY = { name: 'Barco Enemigo', color: '#ff2a6d', maxHp: 100, speed: 170, chaseSpeed: 205, dmg: 10, detect: 520, loseDelay: 1.5, alpha: 1 };
/* Leyenda de rivales (una sola fuente: pantalla de inicio y panel "?"). */
function rivalsLegendHTML() {
  const items = AI_TYPES.map((t) =>
    '<div class="legend-item"><span class="dot" style="background:' + t.color + ';box-shadow:0 0 8px ' + t.color + '"></span>' +
    '<b style="color:' + t.color + '">' + t.name + ' · IA</b> — ' + t.trait + '</div>').join('');
  return items + '<div class="legend-item">⚖️ <b>Escala del mar:</b> con 1 jugador hay 4 rivales IA; por cada jugador más (simulados incluidos) entra 1 rival IA más, hasta 7. Tope: 10 barcos en el mar.</div>';
}

/* ---- Sonido (Web Audio API, todo sintetizado, sin archivos) ---- */
const AudioSys = {
  ctx: null, muted: false,
  init() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  noise(dur, vol) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(g); g.connect(this.ctx.destination); src.start(t0);
  },
  shoot()   { this.tone(720, 0.09, 'square', 0.05, 240); },
  hit()     { this.noise(0.08, 0.12); },
  coin()    { this.tone(880, 0.09, 'sine', 0.12); setTimeout(() => this.tone(1318, 0.14, 'sine', 0.12), 70); },
  chest()   { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'sine', 0.12), i * 80)); },
  empty()   { this.tone(220, 0.35, 'sawtooth', 0.09, 90); },
  boom()    { this.noise(0.5, 0.3); this.tone(90, 0.45, 'sine', 0.22, 38); },
  star()    { this.tone(1200, 0.4, 'sine', 0.05, 2400); },
  splash()  { this.noise(0.22, 0.1); this.tone(320, 0.18, 'sine', 0.06, 120); },
  dock()    { [392, 523, 659].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'sine', 0.1), i * 90)); },
  denied()  { this.tone(160, 0.18, 'square', 0.08, 110); },
};

/* ---- Sonidos reales (WAV) con respaldo sintetizado (AudioSys) ----
   Los WAV se cargan con HTMLAudio (preload auto, volumen 0.8). Si un
   archivo no carga o el navegador bloquea la reproducción, se usa el
   sonido sintetizado de AudioSys como respaldo. Respeta el mute. */
const Sfx = {};
(function loadSfx() {
  const files = { explosion1: 'explosion1.wav', explosion2: 'explosion2.wav', cartera: 'cartera.wav',
    disparo: 'disparo.wav', disparo2: 'disparo2.wav' };
  // Volúmenes por sonido: los WAV de disparos y explosiones vienen masterizados muy altos
  // (media -9 dB, picos a 0 dB), así que van bajos; la cartera es suave (-23 dB) y va alta.
  const vols = { explosion1: 0.45, explosion2: 0.45, cartera: 0.8, disparo: 0.3, disparo2: 0.3 };
  for (const k in files) {
    const a = new Audio('static/audio/' + files[k]);
    a.preload = 'auto'; a.volume = (vols[k] !== undefined ? vols[k] : 0.5);
    Sfx[k] = a; Sfx[k + 'Ok'] = true;
    a.addEventListener('error', () => { Sfx[k + 'Ok'] = false; });
  }
})();
function playSfx(key, fallback) {
  const a = Sfx[key];
  if (a && Sfx[key + 'Ok'] && !AudioSys.muted) {
    try {
      a.currentTime = 0;
      const pr = a.play();
      if (pr && pr.catch) pr.catch(() => { if (fallback) fallback(); });
      return;
    } catch (e) { /* cae al sintetizado */ }
  }
  if (fallback) fallback();
}

/* ---- Entidades ---- */
function makePlayer() {
  return { kind: 'player', x: 805, y: 805, angle: -3 * Math.PI / 4, vx: 0, vy: 0,
    hp: 100, maxHp: 100, dmg: 12, holdMicros: 0, hotLoot: 0, fireCd: 0, flash: 0,
    hidden: false, respawnT: 0, lastHitT: -99, moveTarget: null,
    shieldT: 0, lastPortId: null };
}
function makeEnemy(id, x, y, typeIdx) {
  // typeIdx 0-3 = uno de los 4 rivales con nombre; sin typeIdx = genérico
  const t = (typeIdx !== undefined && typeIdx !== null && typeIdx >= 0) ? AI_TYPES[typeIdx] : GENERIC_ENEMY;
  return { kind: 'enemy', id: id, x: x, y: y, angle: rand(0, TAU), vx: 0, vy: 0,
    typeIdx: (typeIdx !== undefined && typeIdx !== null) ? typeIdx : null,
    name: t.name, color: t.color, alpha: t.alpha,
    hp: t.maxHp, maxHp: t.maxHp, dmg: t.dmg, speed: t.speed, chaseSpeed: t.chaseSpeed,
    detect: t.detect, loseDelay: t.loseDelay,
    holdMicros: 0, hotLoot: 0, fireCd: rand(0.3, 1),
    flash: 0, state: 'patrol', wx: x, wy: y, loseT: 0, lastSeenX: x, lastSeenY: y,
    respawnT: 0, retargetT: 0, shieldT: 0, lastPortId: null };
}
function spawnEnemies() {
  G.enemies = [];
  const order = shuffle([0, 1, 2, 3]); // uno de cada rival con nombre, en orden aleatorio
  for (let i = 0; i < 4; i++) {
    let p, ok = false, tries = 0;
    while (!ok && tries++ < 40) {
      p = { x: rand(300, WORLD - 300), y: rand(300, WORLD - 300) };
      ok = dist(p.x, p.y, G.player.x, G.player.y) > 700 && !inIsland(p.x, p.y, 60) && !portBlocks(p.x, p.y, 60);
    }
    G.enemies.push(makeEnemy(i, p.x, p.y, order[i]));
  }
}
/* ---- Jugadores simulados (previsualización del multijugador, demo) ----
   Reutilizan la IA de los barcos rivales: buscan cofres, atacan al jugador
   y al ser destruidos sueltan todo su botín y reaparecen vacíos a los 3 s.
   NO son usuarios reales: son una demo para ver la dinámica con más
   barcos en el mar. Como máximo 3. */
const SIM_NAMES = [
  { name: 'La Perla Negra', color: '#b537f2' },
  { name: 'Capitana Rosa', color: '#ff5ce1' },
  { name: 'El Tiburón', color: '#37ff9d' },
];
function makeSimPlayer(idx, x, y) {
  const s = makeEnemy(G.enemies.length, x, y);
  s.kind = 'sim';
  s.name = SIM_NAMES[idx % SIM_NAMES.length].name;
  s.color = SIM_NAMES[idx % SIM_NAMES.length].color;
  return s;
}
function simCount() { return G.enemies.filter((e) => e.kind === 'sim').length; }
/* ---- Escalado de rivales IA con los jugadores ----
   Con 1 jugador hay 4 rivales IA; por cada jugador más (los simulados
   cuentan como jugadores) entra 1 rival IA más, hasta 7. El tope total
   del mar es MAX_BARCOS (10), así que con 3 simulados el mar queda en
   1 jugador + 6 IA + 3 simulados = 10 barcos. */
function humanPlayers() { return 1 + simCount(); } // jugador real + simulados
function aiCount() { return G.enemies.filter((e) => e.kind === 'enemy').length; }
function targetAI() { return Math.min(AI_MAX, AI_BASE + (humanPlayers() - 1)); }
function spawnExtraAI() {
  if (aiCount() >= targetAI()) return false;
  if (1 + G.enemies.length >= MAX_BARCOS) return false;
  let p, ok = false, tries = 0;
  while (!ok && tries++ < 40) {
    p = { x: rand(300, WORLD - 300), y: rand(300, WORLD - 300) };
    ok = dist(p.x, p.y, G.player.x, G.player.y) > 500 && !inIsland(p.x, p.y, 60) && !portBlocks(p.x, p.y, 60);
  }
  // Un rival con nombre que no esté ya en el mar (o uno al azar si están los 4)
  const present = new Set(G.enemies.filter((e) => e.kind === 'enemy' && e.typeIdx !== undefined && e.typeIdx !== null).map((e) => e.typeIdx));
  const missing = [0, 1, 2, 3].filter((i) => !present.has(i));
  const typeIdx = missing.length ? missing[randInt(0, missing.length - 1)] : randInt(0, 3);
  const e = makeEnemy(G.enemies.length, p.x, p.y, typeIdx);
  G.enemies.push(e);
  burst(p.x, p.y, e.color, 20, 160, 0.7);
  toast('🏴‍☠️ Otro rival IA entró al mar: ' + e.name + '. Con más jugadores, el mar se pone más duro.');
  return true;
}
function ensureAIScaling() { while (spawnExtraAI()) { /* añade hasta el objetivo o el tope */ } }
function spawnSimPlayer() {
  if (simCount() >= 3) { toast('Ya hay 3 jugadores simulados en el mar.'); return; }
  if (1 + G.enemies.length >= MAX_BARCOS) { toast('El mar está lleno: 10 barcos como máximo en la demo.'); return; }
  const idx = simCount();
  let p, ok = false, tries = 0;
  while (!ok && tries++ < 40) {
    p = { x: rand(300, WORLD - 300), y: rand(300, WORLD - 300) };
    ok = dist(p.x, p.y, G.player.x, G.player.y) > 500 && !inIsland(p.x, p.y, 60) && !portBlocks(p.x, p.y, 60);
  }
  const s = makeSimPlayer(idx, p.x, p.y);
  G.enemies.push(s);
  burst(p.x, p.y, s.color, 20, 160, 0.7);
  toast('🏴‍☠️ ' + s.name + ' (SIM) entró al mar. ¡Un jugador simulado más compitiendo por los cofres!');
  ensureAIScaling(); // con más jugadores en el mar, entra también 1 rival IA más
}
/* Barcos en el mar ahora mismo (jugador + rivales + simulados, sin contar
   los que están esperando reaparecer). */
function playersInSea() {
  let n = (G.player && G.player.respawnT <= 0) ? 1 : 0;
  for (const e of G.enemies) if (e.respawnT <= 0) n++;
  return n;
}
function spawnChest(x, y, real, sid, rainId) {
  G.chests.push({ id: ++G.chestSeq, x: x, y: y, real: !!real, phase: rand(0, TAU), opened: false, sink: 0, age: 0, sid: sid || 0, rainId: rainId || 0 });
}
function spawnFallingGroup(x, y, realCount, decoysPerReal) {
  // 1 cofre real (o realCount) por impacto, sin señuelos por defecto
  // (o decoysPerReal fijos cuando se indica, p. ej. en el simulador del creador).
  // Los cofres NO aparecen de golpe: caen del cielo con su sombra en el agua
  // y al impactar salpican y dejan una onda expansiva.
  for (let r = 0; r < realCount; r++) {
    const p = freeWaterNear(x, y, 14);
    G.falling.push({ x: p.x, y: p.y, real: true, t: -rand(0, 0.25), dur: 0.8 });
    const decoys = decoysPerReal !== undefined ? decoysPerReal : 0; // antes 1 señuelo por real: un reguero
    for (let d = 0; d < decoys; d++) {
      const q = freeWaterNear(x, y, 14);
      G.falling.push({ x: q.x, y: q.y, real: false, t: -rand(0, 0.25), dur: 0.8 });
    }
  }
}
/* spawnCoin con velocidad y decaimiento opcionales: las monedas del
   Kraken (ver destroyShip) nacen con velocidad hacia fuera y un
   decaimiento lento (0.995) para que se vea la deriva; el resto usa
   la velocidad aleatoria ±40 y el decaimiento normal (0.98). */
function spawnCoin(x, y, vx, vy, decay) {
  G.coins.push({ x: x + rand(-14, 14), y: y + rand(-14, 14),
    vx: (vx !== undefined ? vx : rand(-40, 40)), vy: (vy !== undefined ? vy : rand(-40, 40)),
    decay: (decay !== undefined ? decay : 0.98), life: 60 });
}
function burst(x, y, color, n, speed, life) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), s = rand(speed * 0.3, speed);
    G.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(life * 0.5, life), maxLife: life, color: color, size: rand(2, 5) });
  }
  if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
}
function addFloatText(x, y, text, color) { G.floatTexts.push({ x: x, y: y, text: text, color: color, life: 1.4 }); }

/* ---- Toast (avisos en pantalla) ---- */
const toastEl = document.getElementById('toast');
let toastCount = 0;
function toast(msg, ms) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  const n = ++toastCount;
  clearTimeout(G.toastTimer);
  G.toastTimer = setTimeout(() => { if (n === toastCount) toastEl.classList.remove('show'); }, ms || 2600);
}

/* ---- Lluvia de dinero (banner + lluvia automática cada 45 s, demo) ---- */
const rainBannerEl = document.getElementById('rainBanner');
let rainBannerTimer = null;
function showRainBanner() {
  rainBannerEl.classList.add('show');
  clearTimeout(rainBannerTimer);
  rainBannerTimer = setTimeout(() => rainBannerEl.classList.remove('show'), 5000);
}
/* Dispara una lluvia de dinero: banner, estrellas fugaces y cofres cayendo.
   La usa tanto la lluvia automática (cada LLUVIA_INTERVALO_MS) como el
   botón "Llover dinero ahora" del panel de pruebas. */
function triggerRain() {
  G.rainNext = LLUVIA_INTERVALO_MS / 1000; // reinicia la cuenta atrás
  showRainBanner();
  PlatformAPI.triggerStarfall({ impacts: LLUVIA_IMPACTOS, realPerImpact: 1 });
  toast('¡Lluvia de cofres en el mar!');
}

/* ---- Fondo del Mar: el 5% de cada misión se acumula y al llegar a
   $0.010 (10.000 micros) cae como lluvia de 10 cofres reales con oro
   por todo el mar, con 2-3 señuelos vacíos por cada cofre real.
   La lluvia automática cada 45 s sigue siendo una simulación de demo. */
function checkSeaFund() {
  while (G.seaFundMicros >= SEA_FUND_THRESHOLD_MICROS) {
    G.seaFundMicros -= SEA_FUND_THRESHOLD_MICROS;
    triggerSeaFundRain();
  }
}
function triggerSeaFundRain() {
  showRainBanner();
  PlatformAPI.triggerStarfall({ impacts: 10, realPerImpact: 1 });
  toast('¡Lluvia de 10 cofres!');
}

/* ---- Entrada: teclado, ratón y táctil ---- */
const keys = {};
const mouse = { x: 0, y: 0, wx: 0, wy: 0, left: false, right: false };
const joy = { active: false, dx: 0, dy: 0 };
window.addEventListener('keydown', (e) => {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  AudioSys.init();
  if (e.key.toLowerCase() === 'e') tryOpenChest(G.player);
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  mouse.wx = mouse.x + G.camera.x; mouse.wy = mouse.y + G.camera.y;
});
canvas.addEventListener('mousedown', (e) => {
  AudioSys.init();
  if (e.button === 0) { mouse.left = true; G.player.moveTarget = { x: mouse.wx, y: mouse.wy }; }
  if (e.button === 2) { mouse.right = true; fireBolt(G.player, mouse.wx, mouse.wy); }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) { mouse.left = false; G.player.moveTarget = null; }
  if (e.button === 2) mouse.right = false;
});
/* Joystick virtual + botones táctiles
   FIX MÓVIL 2026-12-04: el barco se paraba al mantener el joystick
   pulsado porque al joystick le faltaba touch-action:none y el
   pointerdown no hacía preventDefault: el navegador se quedaba con
   el gesto (scroll / pull-to-refresh), disparaba pointercancel y
   joy.active volvía a false aunque el dedo siguiera puesto. Con
   touch-action:none en CSS + preventDefault + setPointerCapture en
   try/catch, joy.dx/joy.dy se mantienen mientras el dedo está
   presionado y updatePlayer() mueve el barco cada frame en esa
   dirección, aunque el dedo no se mueva. */
const joyEl = document.getElementById('joystick'), knobEl = document.getElementById('joyKnob');
let joyId = null;
function joyCenter() {
  const r = joyEl.getBoundingClientRect();
  const k = knobEl.getBoundingClientRect();
  return { x: (r.width - k.width) / 2, y: (r.height - k.height) / 2 };
}
function joyMove(t) {
  const r = joyEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2);
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len > 1) { dx /= len; dy /= len; }
  // Zona muerta pequeña: evita que el barco derive solo si el dedo
  // queda casi en el centro, pero no corta el movimiento al mantenerlo.
  if (len < 0.12) { dx = 0; dy = 0; }
  joy.dx = dx; joy.dy = dy;
  const c = joyCenter();
  knobEl.style.left = (c.x + dx * 34) + 'px'; knobEl.style.top = (c.y + dy * 34) + 'px';
}
joyEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  joyId = e.pointerId; joy.active = true;
  try { joyEl.setPointerCapture(e.pointerId); } catch (err) { /* sin captura: el move sigue llegando mientras el dedo está dentro */ }
  joyMove(e); AudioSys.init();
});
joyEl.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joyId) { e.preventDefault(); joyMove(e); } });
function joyEnd(e) {
  if (e && e.pointerId !== undefined && e.pointerId !== joyId) return;
  joy.active = false; joy.dx = 0; joy.dy = 0; joyId = null;
  const c = joyCenter();
  knobEl.style.left = c.x + 'px'; knobEl.style.top = c.y + 'px';
}
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);
joyEl.addEventListener('lostpointercapture', () => { if (joy.active) joyEnd({ pointerId: joyId }); });
joyEl.addEventListener('contextmenu', (e) => e.preventDefault());
// Respaldo táctil: si el navegador no dispara bien los pointer events,
// el touch no debe hacer scroll sobre el joystick.
joyEl.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
joyEl.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.getElementById('fireBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); AudioSys.init(); fireBolt(G.player, null, null); });
/* ---- Panel de pruebas (versión de prueba): lluvias a demanda ---- */
document.getElementById('testTab').addEventListener('click', () => document.getElementById('testPanel').classList.toggle('hidden'));
document.getElementById('btnRainNow').addEventListener('click', () => { triggerRain(); });
document.getElementById('btnFundRain').addEventListener('click', () => { triggerSeaFundRain(); });
document.getElementById('chestBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); tryOpenChest(G.player); });
/* Joystick flotante invisible (móvil): la mitad izquierda de la
   pantalla es la zona de control. No hay círculo ni bolita visibles:
   donde cae el dedo nace el origen y arrastrar desde ahí marca la
   dirección (vector desde el origen, limitado a ~60 px de radio);
   al soltar, el barco se para. Reutiliza joy.dx/joy.dy, el mismo
   camino que usaba el joystick visible. El HUD, la música y la
   pantalla de inicio están por encima de la zona (z-index mayor),
   así que siguen siendo clicables. */
const joyZoneEl = document.getElementById('joyZone');
let joyZoneId = null, joyOrigin = null;
const JOY_FLOAT_R = 60; // radio del joystick flotante, en px de pantalla
function joyZoneMove(e) {
  let dx = (e.clientX - joyOrigin.x) / JOY_FLOAT_R, dy = (e.clientY - joyOrigin.y) / JOY_FLOAT_R;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len > 1) { dx /= len; dy /= len; }
  if (len < 0.12) { dx = 0; dy = 0; } // zona muerta pequeña: evita derivar solo
  joy.dx = dx; joy.dy = dy;
}
function joyZoneEnd(e) {
  if (e && e.pointerId !== undefined && e.pointerId !== joyZoneId) return;
  joy.active = false; joy.dx = 0; joy.dy = 0; joyZoneId = null; joyOrigin = null;
}
if (joyZoneEl) {
  joyZoneEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyZoneId = e.pointerId; joyOrigin = { x: e.clientX, y: e.clientY }; joy.active = true;
    try { joyZoneEl.setPointerCapture(e.pointerId); } catch (err) { /* sin captura: el move sigue llegando mientras el dedo está dentro */ }
    joyZoneMove(e); AudioSys.init();
  });
  joyZoneEl.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joyZoneId) { e.preventDefault(); joyZoneMove(e); } });
  joyZoneEl.addEventListener('pointerup', joyZoneEnd);
  joyZoneEl.addEventListener('pointercancel', joyZoneEnd);
  joyZoneEl.addEventListener('lostpointercapture', () => { if (joy.active) joyZoneEnd({ pointerId: joyZoneId }); });
  joyZoneEl.addEventListener('contextmenu', (e) => e.preventDefault());
  joyZoneEl.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  joyZoneEl.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
}
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');

/* ---- Pantalla completa en móvil + HUD compacto ----
   Antes no había forma de poner el juego a pantalla completa: al
   abrir el link en el móvil se quedaba la barra del navegador y el
   juego no usaba toda la pantalla. El botón ⛶ pide pantalla
   completa (en el gesto del usuario, si no el navegador lo bloquea)
   y ZARPAR también lo intenta en móvil. OJO: en iPhone Safari no
   existe pantalla completa real para páginas web — ahí lo máximo
   es ocultar la barra al hacer scroll o añadir la página a inicio
   ("Añadir a pantalla de inicio"), que sí la abre sin navegador. */
const fsBtn = document.getElementById('fsBtn');
function toggleFullscreen() {
  const doc = document;
  try {
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) return doc.exitFullscreen();
      if (doc.webkitExitFullscreen) return doc.webkitExitFullscreen();
    } else {
      const el = doc.documentElement;
      if (el.requestFullscreen) return el.requestFullscreen();
      if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
    }
  } catch (err) { /* iPhone Safari u otro navegador sin fullscreen: se ignora */ }
  return Promise.resolve();
}
if (fsBtn) {
  fsBtn.addEventListener('click', (e) => { e.preventDefault(); toggleFullscreen(); });
  const paintFs = () => { fsBtn.textContent = (document.fullscreenElement || document.webkitFullscreenElement) ? '⛶' : '⛶'; };
  document.addEventListener('fullscreenchange', paintFs);
  document.addEventListener('webkitfullscreenchange', paintFs);
}
/* ZARPAR en móvil también intenta la pantalla completa (gesto del
   usuario). Si el navegador lo rechaza (iPhone), el juego sigue
   igual, sin romperse. */
const playBtnEl = document.getElementById('playBtn');
if (playBtnEl) playBtnEl.addEventListener('click', () => {
  if (document.body.classList.contains('touch')) toggleFullscreen();
});
/* HUD compacto: ▼ muestra/oculta los datos secundarios en móvil */
const hudToggleBtn = document.getElementById('hudToggleBtn');
if (hudToggleBtn) {
  const paintHudToggle = () => { hudToggleBtn.textContent = document.body.classList.contains('hud-expanded') ? '－ DATOS' : '＋ DATOS'; };
  paintHudToggle();
  hudToggleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    document.body.classList.toggle('hud-expanded');
    paintHudToggle();
  });
}
/* Ocultar / mostrar TODA la barra (fix 2026-12-04: Bro pedía el
   botón para ocultar la barra de estadísticas, que ya no se veía).
   ✕ OCULTAR esconde #topStack entera y deja solo una pastillita
   ☰ VER BARRA arriba para traerla de vuelta. */
const hideHudBtn = document.getElementById('hideHudBtn');
const showHudBtn = document.getElementById('showHudBtn');
if (hideHudBtn) hideHudBtn.addEventListener('click', (e) => {
  e.preventDefault();
  document.body.classList.add('hud-hidden');
});
if (showHudBtn) showHudBtn.addEventListener('click', (e) => {
  e.preventDefault();
  document.body.classList.remove('hud-hidden');
});
/* Al redimensionar con la barra del navegador (visualViewport en
   móvil) el canvas debe reajustarse, si no queda cortado. */
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { try { resize(); } catch (err) {} });

/* =====================================================================
   PlatformAPI — TODA la gestión de datos pasa por aquí.
   Hoy funciona en local (demo). En la siguiente fase, cada método
   llamará a la base de datos real (Supabase / Firebase) y al
   multijugador en tiempo real, sin tocar el resto del juego.
   ---------------------------------------------------------------------
   MULTIJUGADOR REAL (varios usuarios reales en el mismo mar):
   necesita un backend en tiempo real (Supabase Realtime o Firebase).
   El servidor es la única fuente de verdad del mundo (posiciones,
   cofres, saldos): cada cliente envía su posición y sus acciones y
   recibe las de los demás. PlatformAPI es el punto de integración:
   cuando llegue el backend, sus métodos llamarán al servidor en vez
   de tocar el estado local. Los "jugadores simulados" del panel de
   pruebas son solo barcos IA con nombre para previsualizar la
   dinámica — NO son usuarios reales ni usan red.
   ===================================================================== */
const PlatformAPI = {
  /* Lluvia de estrellas: estrellas doradas cruzan el cielo y al impactar
     generan cofres (1 real + 2-3 vacíos por impacto). */
  triggerStarfall: function (opts) {
    opts = opts || {};
    const impacts = opts.impacts || 1;          // puntos de impacto
    const realPerImpact = opts.realPerImpact || 1;
    const streaks = [];
    const groups = [];
    for (let i = 0; i < impacts; i++) {
      const tx = rand(200, WORLD - 200), ty = rand(200, WORLD - 200);
      streaks.push({ sx: tx + 340, sy: ty - 520, tx: tx, ty: ty, t: 0, dur: rand(0.9, 1.3) });
      groups.push({ x: tx, y: ty, real: realPerImpact, decoys: opts.decoysPerReal });
    }
    // Si ya hay una lluvia en curso, la nueva se suma a ella (no se pierde ningún cofre)
    if (G.starfall) {
      G.starfall.streaks.push.apply(G.starfall.streaks, streaks);
      G.starfall.pendingGroups.push.apply(G.starfall.pendingGroups, groups);
    } else {
      G.starfall = { streaks: streaks, pendingGroups: groups };
    }
    AudioSys.star();
    return { impacts: impacts, groups: groups.length };
  },

  /* Abrir un cofre: real = +$0.001 a la bodega y arranca el botín caliente;
     vacío = humo morado y se hunde. Devuelve el resultado. */
  openChest: function (chestId, ship) {
    const chest = G.chests.find((c) => c.id === chestId && !c.opened);
    if (!chest || !ship) return { ok: false, reason: 'no-chest' };
    chest.opened = true; chest.sink = 0.01;
    if (chest.real) {
      ship.holdMicros += 1000;                   // +$0.001 = 1000 micros, sin decimales
      ship.hotLoot = HOT_LOOT_SECONDS;          // arranca el temporizador de 45 s
      burst(chest.x, chest.y, '#ffd700', 26, 160, 0.9);
      addFloatText(chest.x, chest.y - 20, '+$0.001', '#ffd700');
      if (ship.kind === 'player') { AudioSys.chest(); toast('¡Oro! +$0.001 a tu bodega — ¡botín caliente 45 s!'); }
      return { ok: true, real: true, micros: 1000 };
    }
    burst(chest.x, chest.y, '#b537f2', 22, 110, 1.1);
    addFloatText(chest.x, chest.y - 20, '¡Cofre Vacío!', '#d98cff');
    if (ship.kind === 'player') { AudioSys.empty(); toast('¡Cofre Vacío! Era un señuelo.'); }
    return { ok: true, real: false, micros: 0 };
  },

  /* Completar una misión del puerto — NUEVO REPARTO (2026-12-03):
     el 60% del precio va a la Billetera Web del trabajador y el 5% al
     Fondo del Mar (el 35% restante — referente, admins, seguridad y
     empresa — no se paga en la demo). La comisión dispara una lluvia
     de estrellas, y el Fondo del Mar cae como lluvia al llegar a $0.010. */
  completeTask: function (mission) {
    if (!mission) return { ok: false };
    const price = mission.micros | 0;
    const paid = Math.round(price * WORKER_SHARE_PCT / 100); // 60% → Billetera Web
    const sea = Math.round(price * SEA_SHARE_PCT / 100);     // 5% → Fondo del Mar
    G.walletMicros += paid;
    G.seaFundMicros += sea;
    PlatformAPI.triggerStarfall({ impacts: 1, realPerImpact: 1 });
    AudioSys.coin();
    toast('Misión completada: +' + fmtMoney(paid) + ' (60%) a tu Billetera Web · ' + fmtMoneyFine(sea) + ' (5%) al Fondo del Mar. ¡Lluvia de estrellas en el mar!');
    checkSeaFund();
    return { ok: true, paidMicros: paid, seaMicros: sea, walletMicros: G.walletMicros, seaFundMicros: G.seaFundMicros };
  },

  /* Simular una comisión REAL de la plataforma: OTRO usuario completó
     una misión en la página de Pirata Coin. Su 60% es suyo (NO va a la
     Billetera Web del jugador); el 5% cae al Fondo del Mar y dispara
     una lluvia de estrellas. Cuando el fondo llega a $0.010, cae su
     lluvia de 10 cofres reales. Las misiones ya no se completan dentro
     del juego (el panel de misiones se quitó 2026-12-03): este método
     es el punto de integración para cuando el backend real reporte
     comisiones de la página. */
  simulatePlatformCommission: function () {
    const m = CATALOG[randInt(0, CATALOG.length - 1)];
    const paid = Math.round(m.micros * WORKER_SHARE_PCT / 100); // 60% del otro usuario
    const sea = Math.round(m.micros * SEA_SHARE_PCT / 100);     // 5% → Fondo del Mar
    G.seaFundMicros += sea;
    PlatformAPI.triggerStarfall({ impacts: 2, realPerImpact: 1, decoysPerReal: 1 });
    toast('Un usuario completó "' + m.accion + '" en ' + m.red + ' — ganó ' + fmtMoney(paid) + ' (60%) y ' + fmtMoneyFine(sea) + ' (5%) cayó al Fondo del Mar. ¡Lluvia de estrellas!');
    checkSeaFund();
    return { ok: true, mission: m, paidMicros: paid, seaMicros: sea, seaFundMicros: G.seaFundMicros };
  },

  /* Destruir un barco: explosión, suelta TODO su botín en monedas de
     $0.001 flotando, y reaparece vacío a los 3 s en un puerto aleatorio
     distinto al anterior (el más alejado de los enemigos, anti-campeo)
     y con escudo de invulnerabilidad de 2 s. */
  destroyShip: function (ship) {
    if (!ship || ship.respawnT > 0) return { ok: false };
    burst(ship.x, ship.y, '#ff9d00', 40, 260, 1.0);
    burst(ship.x, ship.y, '#ff2a6d', 24, 200, 0.8);
    G.ripples.push({ x: ship.x, y: ship.y, r: 10, maxR: 130, life: 0.8 });
    /* Explosión real: el barco del usuario suena distinto al de la IA. */
    playSfx(ship.kind === 'player' ? 'explosion1' : 'explosion2', () => AudioSys.boom());
    const dropped = ship.holdMicros | 0;
    if (ship._monsterKill && G.lastMonsterPos) {
      /* DERIVA DEL KRAKEN: el monstruo hundió el barco y las monedas
         salen disparadas LEJOS de él (200-300 px/s, con un poco de
         dispersión angular) y con decaimiento lento, para que se vea
         cómo se alejan flotando del Kraken en vez de quedarse quietas. */
      const mx = G.lastMonsterPos.x, my = G.lastMonsterPos.y;
      let dx = ship.x - mx, dy = ship.y - my;
      const dl = Math.sqrt(dx * dx + dy * dy);
      const baseAng = dl > 1 ? Math.atan2(dy, dx) : rand(0, TAU);
      for (let i = 0; i < dropped / 1000; i++) {
        const a = baseAng + rand(-0.25, 0.25), sp = rand(200, 300);
        spawnCoin(ship.x, ship.y, Math.cos(a) * sp, Math.sin(a) * sp, 0.995);
      }
    } else {
      for (let i = 0; i < dropped / 1000; i++) spawnCoin(ship.x, ship.y);  // 1 moneda = $0.001 = 1000 micros
    }
    ship.holdMicros = 0; ship.hotLoot = 0; ship.hp = 0;
    ship.respawnT = 3;
    if (ship.kind === 'player') {
      toast('¡Tu barco fue destruido! Tu botín quedó flotando en el mar. Reapareces en 3 s.');
    } else if (ship.kind === 'sim') {
      addFloatText(ship.x, ship.y - 24, '¡' + ship.name + ' hundido!', '#ff5ce1');
      toast('¡' + ship.name + ' (SIM) fue hundido! Recoge las monedas que soltó.');
    } else {
      addFloatText(ship.x, ship.y - 24, '¡Barco destruido!', '#ff5c7a');
      toast('¡Barco enemigo destruido! Recoge las monedas que soltó.');
    }
    return { ok: true, droppedMicros: dropped };
  },

  /* Depositar el botín de la bodega en la Billetera Web (al atracar con
     el temporizador en 0). Devuelve lo depositado. */
  depositLootToWallet: function () {
    const p = G.player;
    const amount = p.holdMicros | 0;
    if (amount <= 0) return { ok: false, depositedMicros: 0 };
    G.walletMicros += amount;
    p.holdMicros = 0;
    /* Atraque CON recompensa: suena la cartera (WAV); si falla, el dock sintetizado. */
    playSfx('cartera', () => AudioSys.dock());
    return { ok: true, depositedMicros: amount, walletMicros: G.walletMicros };
  },

  /* Nombre de usuario del jugador (se muestra sobre su barco y en el HUD).
     DEMO: el nombre se guarda en localStorage de este navegador y
     cualquiera puede escribir el que quiera. En la versión final, el
     nombre vendrá de la sesión de la web de Pirata Coin y solo podrán
     entrar quienes se hayan creado una cuenta allí: este método recibirá
     el nombre verificado desde la web en vez de leerlo del input. */
  setPlayerUsername: function (name) {
    const clean = String(name || '').trim().slice(0, 16);
    G.username = clean;
    store.set(USERNAME_KEY, clean);
    return { ok: clean.length > 0, username: clean };
  },
};

/* ---- Disparo (cañones de plasma neón) ---- */
function shipInPort(ship) { return inPort(ship.x, ship.y) !== null; }
function fireBolt(ship, tx, ty) {
  if (!G.started || !ship || ship.respawnT > 0 || ship.hp <= 0) return;
  if (ship.fireCd > 0) return;
  if (shipInPort(ship)) { if (ship.kind === 'player') { AudioSys.denied(); toast('Zona neutral: no se puede disparar dentro de un puerto.'); } return; }
  let ang = ship.angle;
  if (tx !== null && tx !== undefined) ang = Math.atan2(ty - ship.y, tx - ship.x);
  ship.fireCd = ship.kind === 'player' ? 0.28 : 0.9;
  const bx = ship.x + Math.cos(ang) * 34, by = ship.y + Math.sin(ang) * 34;
  G.bolts.push({ x: bx, y: by, vx: Math.cos(ang) * 540, vy: Math.sin(ang) * 540,
    life: 0.9, from: ship.kind, dmg: ship.dmg || 10 });
  /* Disparo real: el jugador suena distinto a la IA. */
  playSfx(ship.kind === 'player' ? 'disparo2' : 'disparo', () => AudioSys.shoot());
}
/* Intentar abrir el cofre más cercano */
function tryOpenChest(ship) {
  if (!G.started || !ship || ship.respawnT > 0 || ship.hp <= 0) return;
  let best = null, bd = CHEST_OPEN_RADIUS;
  for (const c of G.chests) {
    if (c.opened) continue;
    const d = dist(ship.x, ship.y, c.x, c.y);
    if (d < bd) { bd = d; best = c; }
  }
  if (best) PlatformAPI.openChest(best.id, ship);
  else if (ship.kind === 'player') toast('No hay ningún cofre cerca. Sigue las estrellas fugaces.');
}

/* =====================================================================
   LÓGICA DE ACTUALIZACIÓN (se ejecuta cada fotograma, con delta time)
   ===================================================================== */
function collideIslands(ship) {
  // Empuja el barco fuera de las islas salvajes (colisionadores circulares)
  for (const isl of WILD) {
    const d = dist(ship.x, ship.y, isl.x, isl.y);
    const min = isl.r + PLAYER_RADIUS - 4;
    if (d < min && d > 0.01) {
      const nx = (ship.x - isl.x) / d, ny = (ship.y - isl.y) / d;
      ship.x = isl.x + nx * min; ship.y = isl.y + ny * min;
      const vr = ship.vx * nx + ship.vy * ny; // quita la velocidad radial
      if (vr < 0) { ship.vx -= vr * nx; ship.vy -= vr * ny; }
    }
  }
  ship.x = clamp(ship.x, 30, WORLD - 30);
  ship.y = clamp(ship.y, 30, WORLD - 30);
}
function steerShip(ship, tx, ty, dt, maxSpeed, accel) {
  const desired = Math.atan2(ty - ship.y, tx - ship.x);
  ship.angle = angLerp(ship.angle, desired, 6 * dt);
  ship.vx += Math.cos(ship.angle) * (accel || 300) * dt;
  ship.vy += Math.sin(ship.angle) * (accel || 300) * dt;
  const sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (sp > maxSpeed) { ship.vx *= maxSpeed / sp; ship.vy *= maxSpeed / sp; }
}
/* ---- Velocímetro en nudos + velocidad según el casco ---- */
/* Factor de velocidad máxima según el casco: 1.00 a HP lleno, 0.55 con
   el casco destrozado. Un barco dañado es más lento; al reparar en el
   puerto vuelve a ir a tope. */
function hpSpeedFactor(ship) { return 0.55 + 0.45 * clamp((ship.hp || 0) / (ship.maxHp || 1), 0, 1); }
/* Factor de velocidad que queda tras girar a turnRate rad/s durante dt:
   1 = sin sangrado (recto o giro suave), TURN_BLEED_MAX = sangrado máximo. */
function turnBleedFactor(turnRate, dt) {
  const bleed = clamp(turnRate / TURN_BLEED_REF, 0, 1);
  return Math.pow(TURN_BLEED_MAX, bleed * dt);
}
/* Velocidad actual del jugador en nudos (0.0-5.0). */
function playerKnots() {
  const p = G.player;
  if (!p) return 0;
  const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  return clamp(sp / PX_PER_KNOT, 0, MAX_KNOTS * 2);
}

function updatePlayer(dt) {
  const p = G.player;
  if (p.respawnT > 0) {
    p.respawnT -= dt;
    if (p.respawnT <= 0) {
      const np = pickRespawnPort(p); // puerto aleatorio, distinto al anterior y lejos de los enemigos
      p.lastPortId = np.id;
      const ga = portGapAngle(np); // reaparecer en la boca de la entrada del puerto
      p.x = np.x + Math.cos(ga) * (np.outerR + 70); p.y = np.y + Math.sin(ga) * (np.outerR + 70);
      p.hp = p.maxHp; p.holdMicros = 0; p.hotLoot = 0; p.vx = 0; p.vy = 0;
      p.shieldT = SPAWN_SHIELD_SECONDS; // escudo de 2 s: nadie te puede matar al reaparecer
      toast('Reapareciste en ' + np.name + ' con escudo de 2 s. Tu bodega está vacía.');
    }
    return;
  }
  p.fireCd = Math.max(0, p.fireCd - dt);
  p.flash = Math.max(0, p.flash - dt);
  p.shieldT = Math.max(0, (p.shieldT || 0) - dt);
  if (p.hotLoot > 0) p.hotLoot = Math.max(0, p.hotLoot - dt);

  // Dirección de movimiento: teclado, joystick o clic sostenido
  let ix = 0, iy = 0;
  if (keys['w'] || keys['arrowup']) iy -= 1;
  if (keys['s'] || keys['arrowdown']) iy += 1;
  if (keys['a'] || keys['arrowleft']) ix -= 1;
  if (keys['d'] || keys['arrowright']) ix += 1;
  if (ix || iy) p.moveTarget = null; // el teclado manda sobre el clic
  if (joy.active) { ix = joy.dx; iy = joy.dy; p.moveTarget = null; }

  // Sin impulso: la aceleración es siempre 320 y la velocidad máxima
  // depende del casco (ver hpSpeedFactor / playerSpeedCap): dañado
  // vas más lento, sano vas a tope (5 nudos).
  if (ix || iy) {
    const len = Math.sqrt(ix * ix + iy * iy) || 1;
    const desired = Math.atan2(iy / len, ix / len);
    // Sangrado en las curvas: medir el giro de este frame y perder
    // velocidad en proporción; ir recto no sangra nada, un giro brusco
    // cuesta velocidad de verdad, un cambio suave apenas se nota.
    const prevAngle = p.angle;
    p.angle = angLerp(p.angle, desired, 7 * dt);
    const turnRate = Math.abs(angDiff(prevAngle, p.angle)) / Math.max(dt, 1e-4);
    const bf = turnBleedFactor(turnRate, dt);
    if (bf < 1) { p.vx *= bf; p.vy *= bf; }
    const accel = 320;
    p.vx += Math.cos(p.angle) * accel * dt;
    p.vy += Math.sin(p.angle) * accel * dt;
  } else if (p.moveTarget) {
    const d = dist(p.x, p.y, p.moveTarget.x, p.moveTarget.y);
    if (d > 24) {
      const prevAngle = p.angle;
      steerShip(p, p.moveTarget.x, p.moveTarget.y, dt, 240, 300);
      const turnRate = Math.abs(angDiff(prevAngle, p.angle)) / Math.max(dt, 1e-4);
      const bf = turnBleedFactor(turnRate, dt);
      if (bf < 1) { p.vx *= bf; p.vy *= bf; }
    }
    else p.moveTarget = null;
  }
  // Sacrificio de una moneda: 1 s de impulso hacia los 10 nudos
  if (p.burnT > 0) { p.burnT -= dt; p.vx += Math.cos(p.angle) * 1800 * dt; p.vy += Math.sin(p.angle) * 1800 * dt; }
  // Fricción del agua
  p.vx *= Math.pow(0.35, dt); p.vy *= Math.pow(0.35, dt);
  const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  // Tope de velocidad: 5 nudos (250 px/s) a casco sano, menos si está
  // dañado (ver playerSpeedCap / hpSpeedFactor); quemar una moneda
  // sigue dando 10 nudos (500 px/s) durante 1 s.
  const capNow = (typeof playerSpeedCap === 'function') ? playerSpeedCap(p, dt, !!(ix || iy || p.moveTarget)) : 250 * hpSpeedFactor(p);
  if (sp > capNow) { const k = Math.max(capNow / sp, Math.pow(0.25, dt)); p.vx *= k; p.vy *= k; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  collideIslands(p);
  collidePorts(p); // la roca del puerto bloquea; por la entrada se pasa

  // Cofres: SOLO con E (o el botón ABRIR). Pasar por encima ya NO los
  // abre solos (quitado 2026-12-04); los enemigos sí siguen abriéndolos
  // al acercarse (ver updateEnemy). Las monedas sueltas del mar se
  // siguen recogiendo solas al navegar por encima (ver updateChestsCoins).

  // Disparo continuo con Espacio o clic derecho
  if (keys[' '] || mouse.right) fireBolt(p, mouse.right ? mouse.wx : null, mouse.right ? mouse.wy : null);

  // Estela luminosa (rastro que se apaga detrás del barco)
  if (sp > 60 && Math.random() < 0.6) {
    G.particles.push({ x: p.x - Math.cos(p.angle) * 30 + rand(-6, 6), y: p.y - Math.sin(p.angle) * 30 + rand(-6, 6),
      vx: -p.vx * 0.15, vy: -p.vy * 0.15, life: 1.2, maxLife: 1.2, color: '#00f3ff', size: 3.5 });
  }
  // Regeneración lenta del casco si hace 6 s que no nos golpean
  if (G.time - p.lastHitT > 6 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 2 * dt);

  // Sigilo: si nos persiguen y rompemos la línea de visión tras una isla
  p.hidden = false;
  for (const e of G.enemies) {
    if (e.state === 'chase' && segmentBlocked(e.x, e.y, p.x, p.y)) { p.hidden = true; break; }
  }
  updatePorts(dt);
}
function updatePorts(dt) {
  const p = G.player;
  const port = inPort(p.x, p.y);
  const dockBanner = document.getElementById('dockBanner');
  if (port) {
    if (p.hotLoot > 0) {
      // ¡Botín caliente! El escudo del puerto rebota el barco por la boca
      // de la entrada: con el botín caliente no se puede atracar
      ejectThroughGap(p, port);
      if (!updatePorts._lastToast || G.time - updatePorts._lastToast > 2) {
        updatePorts._lastToast = G.time;
        AudioSys.denied();
        toast('¡Botín caliente! Sobrevive ' + Math.ceil(p.hotLoot) + ' s para atracar en ' + port.name + '.');
      }
      G.dockedPort = null;
      dockBanner.classList.add('hidden');
    } else {
      // Atracado: reparar + depositar el botín en la Billetera Web
      if (G.dockedPort !== port) {
        G.dockedPort = port;
        if (typeof onPortArrive === 'function') onPortArrive(port);
        if (p.holdMicros > 0) {
          const res = PlatformAPI.depositLootToWallet();
          toast('⚓ Atracado en ' + port.name + ': ' + fmtMoney(res.depositedMicros) + ' depositado en tu Billetera Web. ¡Ya nadie puede robártelo!');
        } else {
          toast('⚓ Atracado en ' + port.name + '. Casco reparándose.');
        }
        document.getElementById('dockPortName').textContent = port.name;
      }
      p.hp = Math.min(p.maxHp, p.hp + 12 * dt);
      dockBanner.classList.remove('hidden');
    }
  } else {
    G.dockedPort = null;
    dockBanner.classList.add('hidden');
  }
}
function nearestChest(x, y, noServer) {
  let best = null, bd = 1e9;
  for (const c of G.chests) {
    if (c.opened || (noServer && c.sid)) continue;
    const d = dist(x, y, c.x, c.y);
    if (d < bd) { bd = d; best = c; }
  }
  return { chest: best, d: bd };
}
function updateEnemy(e, dt) {
  if (e.respawnT > 0) {
    e.respawnT -= dt;
    if (e.respawnT <= 0) {
      const np = pickRespawnPort(e); // puerto aleatorio, distinto al anterior y lejos de los enemigos
      e.lastPortId = np.id;
      const ga = portGapAngle(np); // reaparecer en la boca de la entrada del puerto
      e.x = np.x + Math.cos(ga) * (np.outerR + 80); e.y = np.y + Math.sin(ga) * (np.outerR + 80);
      e.hp = e.maxHp; e.holdMicros = 0; e.hotLoot = 0; e.vx = 0; e.vy = 0; e.state = 'patrol';
      e.shieldT = SPAWN_SHIELD_SECONDS; // escudo de 2 s al reaparecer (igual que el jugador)
    }
    return;
  }
  e.fireCd = Math.max(0, e.fireCd - dt);
  e.flash = Math.max(0, e.flash - dt);
  e.shieldT = Math.max(0, (e.shieldT || 0) - dt);
  if (e.hotLoot > 0) e.hotLoot = Math.max(0, e.hotLoot - dt);
  e.retargetT -= dt;

  const p = G.player;
  const dPlayer = dist(e.x, e.y, p.x, p.y);
  const playerVisible = p.respawnT <= 0 && dPlayer < e.detect && !segmentBlocked(e.x, e.y, p.x, p.y);

  if (playerVisible) {
    e.state = 'chase'; e.loseT = 0;
    e.lastSeenX = p.x; e.lastSeenY = p.y;
  } else if (e.state === 'chase') {
    e.loseT += dt;
    if (e.loseT > e.loseDelay) e.state = 'patrol'; // perdió el rastro: el sigilo funcionó
  }

  let tx = null, ty = null, maxSp = e.speed;
  if (e.state === 'chase') {
    // Persigue al jugador; si tiene botín, con más ganas
    tx = p.hidden ? e.lastSeenX : p.x; ty = p.hidden ? e.lastSeenY : p.y;
    maxSp = e.chaseSpeed;
    if (dPlayer < 400 && !p.hidden) {
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      fireBolt(e, e.x + Math.cos(ang) * 100, e.y + Math.sin(ang) * 100);
    }
    if (dPlayer > 750) e.state = 'patrol';
  } else {
    // Buscar cofres: si hay uno cerca, ir a por él
    const nc = nearestChest(e.x, e.y, true);
    if (nc.chest && nc.d < 700) {
      e.state = 'seek'; tx = nc.chest.x; ty = nc.chest.y; maxSp = e.speed + 20;
      if (nc.d < CHEST_OPEN_RADIUS) PlatformAPI.openChest(nc.chest.id, e);
    } else {
      e.state = 'patrol';
      if (e.retargetT <= 0 || dist(e.x, e.y, e.wx, e.wy) < 60) {
        e.retargetT = rand(3, 6);
        let w, ok = false, tries = 0;
        while (!ok && tries++ < 20) {
          w = { x: rand(200, WORLD - 200), y: rand(200, WORLD - 200) };
          ok = !inIsland(w.x, w.y, 80) && !portBlocks(w.x, w.y, 80);
        }
        e.wx = w.x; e.wy = w.y;
      }
      tx = e.wx; ty = e.wy;
    }
  }
  if (tx !== null) steerShip(e, tx, ty, dt, maxSp);
  e.vx *= Math.pow(0.4, dt); e.vy *= Math.pow(0.4, dt);
  e.x += e.vx * dt; e.y += e.vy * dt;
  collideIslands(e);
  collidePorts(e); // la roca del puerto bloquea; por la entrada se pasa
  // Estela luminosa del barco rival
  const esp = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
  if (esp > 60 && Math.random() < 0.35) {
    G.particles.push({ x: e.x - Math.cos(e.angle) * 30 + rand(-6, 6), y: e.y - Math.sin(e.angle) * 30 + rand(-6, 6),
      vx: -e.vx * 0.15, vy: -e.vy * 0.15, life: 1.1, maxLife: 1.1, color: e.color || '#ff2a6d', size: 3 });
  }
  // Los enemigos no entran en los puertos: la roca los bloquea y si llegan
  // a la bahía por la entrada, el escudo los expulsa por la boca
  const bp = inPort(e.x, e.y);
  if (bp) ejectThroughGap(e, bp);
}
function updateBolts(dt) {
  for (let i = G.bolts.length - 1; i >= 0; i--) {
    const b = G.bolts[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    let dead = b.life <= 0 || b.x < 0 || b.y < 0 || b.x > WORLD || b.y > WORLD;
    if (!dead && inIsland(b.x, b.y, 0)) { burst(b.x, b.y, '#b537f2', 6, 90, 0.4); dead = true; }
    if (!dead && portBlocks(b.x, b.y, 0)) dead = true; // el puerto (roca y bahía) apaga el plasma
    if (!dead) {
      if (b.from === 'player') {
        for (const e of G.enemies) {
          if (e.respawnT > 0 || e.hp <= 0 || e.shieldT > 0) continue; // con escudo no recibe daño
          if (dist(b.x, b.y, e.x, e.y) < 30) {
            e.hp -= b.dmg; e.flash = 0.12; e.lastHitT = G.time;
            burst(b.x, b.y, '#ff2a6d', 8, 120, 0.4); AudioSys.hit();
            addFloatText(e.x, e.y - 26, '-' + b.dmg, '#ff8fb8');
            if (e.hp <= 0) { PlatformAPI.destroyShip(e); if (typeof onPlayerKill === 'function') onPlayerKill(e); }
            dead = true; break;
          }
        }
      } else {
        const p = G.player;
        if (p.respawnT <= 0 && p.hp > 0 && !(p.shieldT > 0) && dist(b.x, b.y, p.x, p.y) < 30) {
          p.hp -= b.dmg; p.flash = 0.12; p.lastHitT = G.time;
          burst(b.x, b.y, '#00f3ff', 8, 120, 0.4); AudioSys.hit();
          addFloatText(p.x, p.y - 26, '-' + b.dmg, '#8fe8ff');
          if (p.hp <= 0) PlatformAPI.destroyShip(p);
          dead = true;
        }
      }
    }
    if (dead) G.bolts.splice(i, 1);
  }
}
function updateChestsCoins(dt) {
  // Cofres que se hunden (ya abiertos y vacíos) y cofres que
  // CADUCAN: antes los cofres locales no caducaban nunca y se iban
  // acumulando hasta tapar el mapa. Ahora duran 60 s sin abrir.
  for (let i = G.chests.length - 1; i >= 0; i--) {
    const c = G.chests[i];
    if (c.opened) { c.sink += dt; if (c.sink > 1.2) G.chests.splice(i, 1); continue; }
    c.age = (c.age || 0) + dt;
    if (c.age > 60) G.chests.splice(i, 1);
  }
  // Monedas flotantes: imán hacia el jugador y recogida
  const p = G.player;
  for (let i = G.coins.length - 1; i >= 0; i--) {
    const c = G.coins[i];
    c.life -= dt;
    if (c.life <= 0) { G.coins.splice(i, 1); continue; }
    if (p.respawnT <= 0 && p.hp > 0) {
      const d = dist(c.x, c.y, p.x, p.y);
      if (d < 110) { c.x += (p.x - c.x) / d * 260 * dt; c.y += (p.y - c.y) / d * 260 * dt; }
      if (d < 36) {
        p.holdMicros += 1000; p.hotLoot = HOT_LOOT_SECONDS;
        burst(c.x, c.y, '#ffd700', 10, 100, 0.5);
        addFloatText(p.x, p.y - 22, '+$0.001', '#ffd700');
        AudioSys.coin();
        G.coins.splice(i, 1);
      }
    }
    c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= (c.decay || 0.98); c.vy *= (c.decay || 0.98);
  }
}
function updateStarfall(dt) {
  if (!G.starfall) return;
  let allDone = true;
  for (const s of G.starfall.streaks) {
    if (s.t >= 1) continue;
    allDone = false;
    s.t = Math.min(1, s.t + dt / s.dur);
    if (s.t >= 1) {
      // Impacto de la estrella: onda expansiva + los cofres empiezan a caer
      G.ripples.push({ x: s.tx, y: s.ty, r: 8, maxR: 150, life: 1 });
      burst(s.tx, s.ty, '#ffd700', 18, 150, 0.7);
      const g = G.starfall.pendingGroups.shift();
      if (g) spawnFallingGroup(g.x, g.y, g.real, g.decoys);
    }
  }
  if (allDone && G.starfall.pendingGroups.length === 0) G.starfall = null;
}
/* Cofres cayendo del cielo: al llegar al agua salpican, dejan una onda
   expansiva y quedan flotando como cofres normales. */
function updateFalling(dt) {
  for (let i = G.falling.length - 1; i >= 0; i--) {
    const f = G.falling[i];
    f.t += dt / f.dur;
    if (f.t >= 1) {
      spawnChest(f.x, f.y, f.real, f.sid, f.rainId);
      burst(f.x, f.y, '#ffffff', 10, 120, 0.5);
      burst(f.x, f.y, '#ffd700', 8, 90, 0.6);
      G.ripples.push({ x: f.x, y: f.y, r: 6, maxR: 90, life: 0.7 });
      AudioSys.splash();
      G.falling.splice(i, 1);
    }
  }
}
function updateFx(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { G.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.98; pt.vy *= 0.98;
  }
  for (let i = G.ripples.length - 1; i >= 0; i--) {
    const r = G.ripples[i];
    r.life -= dt; r.r += 260 * dt;
    if (r.life <= 0 || r.r > r.maxR) G.ripples.splice(i, 1);
  }
  for (let i = G.floatTexts.length - 1; i >= 0; i--) {
    const f = G.floatTexts[i];
    f.life -= dt; f.y -= 34 * dt;
    if (f.life <= 0) G.floatTexts.splice(i, 1);
  }
  // Motitas de neón a la deriva (ambiente del océano ciberpunk)
  while (G.motes.length < 42) {
    G.motes.push({ x: G.camera.x + rand(-100, window.innerWidth + 100), y: G.camera.y + rand(-100, window.innerHeight + 100),
      vx: rand(-8, 8), vy: rand(-5, 5), size: rand(1, 2.5),
      color: ['#00f3ff', '#b537f2', '#37ff9d', '#ffd700'][randInt(0, 3)], life: rand(4, 9), maxLife: 9, tw: rand(0, TAU) });
  }
  for (let i = G.motes.length - 1; i >= 0; i--) {
    const m = G.motes[i];
    m.life -= dt; m.x += m.vx * dt; m.y += m.vy * dt;
    if (m.life <= 0) G.motes.splice(i, 1);
  }
}

/* =====================================================================
   RENDER (Canvas 2D, todo dibujado con código)
   ===================================================================== */
let dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
}
window.addEventListener('resize', resize);
function updateCamera(dt) {
  const vw = window.innerWidth, vh = window.innerHeight;
  const tx = clamp(G.player.x - vw / 2, 0, Math.max(0, WORLD - vw));
  const ty = clamp(G.player.y - vh / 2, 0, Math.max(0, WORLD - vh));
  G.camera.x += (tx - G.camera.x) * Math.min(1, 5 * dt);
  G.camera.y += (ty - G.camera.y) * Math.min(1, 5 * dt);
}
/* Cuadrícula ELIMINADA 2026-12-04 (Bro): no debe haber ninguna referencia
   de orientación en el mar — el jugador tiene que mirar el minimapa para
   saber dónde está. Queda solo el degradado de fondo, los brillos de neón,
   las olas, las corrientes y las motitas. */
/* Olas en capas ELIMINADAS 2026-12-04 (Bro: se veían feas). El mar queda
   solo con el degradado, los brillos de neón, las corrientes y las motitas. */
/* Corrientes marinas animadas: bandas de color que fluyen por el agua */
/* Corrientes (muestra 3 elegida por Bro, 2026-12-04, intensidad MEDIA):
   estelas cortas y curvas que fluyen por el mar, COMO EN LA MUESTRA
   ORIGINAL que Bro capturó el 2026-12-04 14:13 (las versiones anteriores
   — líneas largas onduladas — no eran la muestra: la muestra son
   rayitas curvas que se mueven y dejan estela, sobre todo cian).
   Campo de flujo: cada estela sigue una dirección que varía con su
   posición y el tiempo; al salir de la pantalla se reinicia en otro
   punto. Van ancladas a la cámara para que se vean igual en todo el
   mar: no sirven para orientarse, solo dan movimiento. */
const CORRIENTES = [];
let _curT = 0;
function drawCurrents(vw, vh) {
  const t = G.time;
  const dt = Math.min(0.05, Math.max(0, t - _curT)); _curT = t;
  const cols = ['0,243,255', '0,243,255', '0,243,255', '181,55,242', '55,255,157', '255,60,172'];
  const target = Math.max(40, Math.min(90, Math.round(vw * vh / 20000)));
  while (CORRIENTES.length < target) CORRIENTES.push({ x: Math.random() * vw, y: Math.random() * vh, sp: 40 + Math.random() * 50, col: cols[(Math.random() * cols.length) | 0], tr: [] });
  while (CORRIENTES.length > target) CORRIENTES.pop();
  ctx.lineCap = 'round';
  for (const s of CORRIENTES) {
    const px = G.camera.x + s.x, py = G.camera.y + s.y;
    const ang = Math.sin(px * 0.004 + t * 0.4) * 1.4 + Math.cos(py * 0.003 - t * 0.25) * 1.4 + 0.3;
    s.x += Math.cos(ang) * s.sp * dt;
    s.y += Math.sin(ang) * s.sp * dt;
    if (s.x < -40 || s.x > vw + 40 || s.y < -40 || s.y > vh + 40) {
      s.x = Math.random() * vw; s.y = Math.random() * vh; s.tr.length = 0;
    }
    s.tr.push({ x: s.x, y: s.y });
    if (s.tr.length > 12) s.tr.shift();
    for (let j = 1; j < s.tr.length; j++) {
      const a = j / s.tr.length;
      ctx.strokeStyle = 'rgba(' + s.col + ',' + (a * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 0.8 + a * 1.6;
      ctx.beginPath();
      ctx.moveTo(G.camera.x + s.tr[j - 1].x, G.camera.y + s.tr[j - 1].y);
      ctx.lineTo(G.camera.x + s.tr[j].x, G.camera.y + s.tr[j].y);
      ctx.stroke();
    }
  }
}
function drawPorts() {
  ctx.textAlign = 'center';
  for (const p of PORTS) {
    const img = PORT_IMGS[p.img];
    if (img && img.complete && img.naturalWidth > 0) {
      // Sprite del puerto (PNG herradura, 1600×1600): la isla ocupa ~90%
      // del ancho de la imagen (radio ≈ 45% de la imagen), así que el
      // tamaño en el mundo es outerR / 0.45. La entrada del dibujo está
      // abajo en la imagen: se gira con el MISMO ángulo que la colisión.
      const size = p.outerR / 0.45;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(portGapAngle(p) - Math.PI / 2);
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();
    } else {
      // Reserva si el sprite aún no cargó: el viejo domo de energía
      ctx.fillStyle = 'rgba(0,243,255,0.06)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.outerR, 0, TAU); ctx.fill();
      ctx.save();
      ctx.shadowBlur = 22; ctx.shadowColor = '#00f3ff';
      ctx.strokeStyle = 'rgba(0,243,255,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.outerR, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    // Anillo pulsante de energía, con el hueco de la entrada libre
    // (el PNG ya trae su anillo neón; este es solo un pulso sutil)
    const gap = portGapAngle(p);
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 2 + p.id * 1.3);
    ctx.save();
    ctx.shadowBlur = 26; ctx.shadowColor = '#00f3ff';
    ctx.strokeStyle = 'rgba(0,243,255,' + (0.2 + 0.3 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.outerR + 4 + pulse * 6, gap + p.gapHalf + 0.08, gap - p.gapHalf - 0.08 + TAU); ctx.stroke();
    ctx.restore();
  }
}
/* Placa oscura detrás de una línea de etiqueta: el texto se lee aunque
   pasen boyas, anillos del Kraken, cofres o barcos por detrás. */
function labelPlate(cx, baseY, w, h) {
  const x = cx - w / 2 - 8, y = baseY - h - 4, ww = w + 16, hh = h + 9;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(4,8,20,0.78)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, ww, hh, 6); else ctx.rect(x, y, ww, hh);
  ctx.fill();
  ctx.restore();
}
/* Etiquetas de los puertos: se dibujan AL FINAL del render, después de
   islas, Kraken y barcos, y cada línea lleva su placa oscura. El texto
   ya iba por encima, pero es fino y semitransparente: el anillo brillante
   de una boya pasando por detrás lo volvía ilegible. Con la placa, la
   letra se lee siempre, pase lo que pase por detrás. */
function drawPortLabels() {
  ctx.textAlign = 'center';
  for (const p of PORTS) {
    // Nombre del puerto (no gira: el texto siempre se lee derecho)
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    const name = '⚓ ' + p.name.toUpperCase();
    labelPlate(p.x, p.y - p.outerR - 12, ctx.measureText(name).width, 14);
    ctx.fillStyle = '#aef4ff';
    ctx.shadowBlur = 8; ctx.shadowColor = '#00f3ff';
    ctx.fillText(name, p.x, p.y - p.outerR - 12);
    ctx.shadowBlur = 0;
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    const sub = 'ZONA NEUTRAL — PUERTO SEGURO';
    labelPlate(p.x, p.y + p.outerR + 18, ctx.measureText(sub).width, 11);
    ctx.fillStyle = '#e6fbff';
    ctx.fillText(sub, p.x, p.y + p.outerR + 18);
  }
}
/* ---- Boyas neón de la entrada de cada puerto ----
   Dos boyas por puerto, una a cada lado del hueco de la entrada, del
   color del puerto, justo fuera del anillo de roca. Giran con el puerto
   (usan portGapAngle, el MISMO ángulo que el dibujo y la colisión), así
   que siempre marcan la entrada aunque se mueva, y flotan con un vaivén
   suave. Solo decoran: no chocan. */
function buoyPos(p, side) {
  const gap = portGapAngle(p);
  const ang = gap + side * (p.gapHalf + 0.16);
  const r = p.outerR + 20;
  return { x: p.x + Math.cos(ang) * r, y: p.y + Math.sin(ang) * r };
}
function drawBuoys() {
  for (const p of PORTS) {
    const key = BUOY_SPRITE[p.img];
    const img = SPRITE_IMGS[key];
    const size = BUOY_SIZE[key] || 55;
    for (const side of [-1, 1]) {
      const pos = buoyPos(p, side);
      const bob = Math.sin(G.time * 2 + p.id * 1.7 + side * 1.3) * 3;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, pos.x - size / 2, pos.y + bob - size / 2, size, size);
      } else {
        // Reserva: un punto neón del color del puerto
        ctx.save();
        ctx.shadowBlur = 10; ctx.shadowColor = '#00f3ff';
        ctx.fillStyle = '#00f3ff';
        ctx.beginPath(); ctx.arc(pos.x, pos.y + bob, 5, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  }
}
function drawWild() {
  for (const isl of WILD) {
    // Sprite de la variante de la isla, centrado en su posición y con el
    // tamaño justo para que la roca calce con su radio de colisión (2r).
    // La variante de grietas trae sus grietas luminosas ya en el PNG.
    const img = SPRITE_IMGS[ISLA_SPRITE[isl.v] || 'islaMediana'];
    const size = isl.r * 2 / (ISLA_FILL[isl.v] || 0.86);
    if (img && img.complete && img.naturalWidth > 0) {
      if (typeof drawIslandNeon === 'function') drawIslandNeon(isl, img, size);   // neón de costa que sigue el borde real
      ctx.drawImage(img, isl.x - size / 2, isl.y - size / 2, size, size);
    } else {
      // Reserva si el sprite aún no cargó: el viejo círculo oscuro
      ctx.fillStyle = '#0a0f22';
      ctx.strokeStyle = 'rgba(181,55,242,0.85)'; ctx.lineWidth = 2;
      ctx.save(); ctx.shadowBlur = 14; ctx.shadowColor = '#b537f2';
      ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
}
/* Dibuja el sprite de un cofre centrado en (0,0); si aún no cargó, el
   viejo cofre de código. key: 'cofreCerrado' o 'cofreAbierto'. */
function drawChestSprite(key) {
  const img = SPRITE_IMGS[key];
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, -CHEST_SPRITE_SIZE / 2, -CHEST_SPRITE_SIZE / 2, CHEST_SPRITE_SIZE, CHEST_SPRITE_SIZE);
  } else {
    drawChestShape();
  }
}
/* Dibuja un cofre centrado en (0,0): la misma forma para los cofres
   flotantes y para los que caen del cielo (por fuera son idénticos). */
function drawChestShape() {
  ctx.shadowBlur = 12; ctx.shadowColor = '#ffd700';
  ctx.fillStyle = '#6b4423';
  ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-15, -9, 30, 20, 4); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath(); ctx.roundRect(-15, -9, 30, 8, 4); ctx.fill();
  ctx.fillStyle = '#ffd700';
  ctx.fillRect(-2, -9, 4, 20);
  ctx.beginPath(); ctx.arc(0, 1, 3, 0, TAU); ctx.fill();
}
function drawChests() {
  for (const c of G.chests) {
    const bob = Math.sin(G.time * 2 + c.phase) * 3;
    const alpha = c.opened ? Math.max(0, 1 - c.sink) : 1;
    const sinkY = c.opened ? c.sink * 26 : 0;
    // Halo dorado pulsante para que los cofres se vean desde lejos
    if (!c.opened) {
      const pulse = 0.5 + 0.5 * Math.sin(G.time * 3 + c.phase);
      ctx.save();
      ctx.globalAlpha = 0.3 + 0.25 * pulse;
      ctx.shadowBlur = 16; ctx.shadowColor = '#ffd700';
      ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y + bob, 22 + pulse * 6, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(c.x, c.y + bob + sinkY);
    drawChestSprite(c.opened ? 'cofreAbierto' : 'cofreCerrado');
    ctx.restore();
  }
}
/* Cofres cayendo del cielo: sombra que crece en el agua + cofre que
   desciende y se agranda hasta impactar, con estela dorada. */
function drawFalling() {
  for (const f of G.falling) {
    if (f.t < 0) continue; // aún no empieza a caer
    const p = clamp(f.t, 0, 1);
    const y = f.y - (1 - p) * 170;   // desciende desde el cielo
    const scale = 0.55 + 0.45 * p;   // se agranda al acercarse al agua
    const shR = 6 + p * 12;          // la sombra crece en el agua
    ctx.save();
    ctx.globalAlpha = 0.2 + p * 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 10, shR, shR * 0.35, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.5 * (1 - p) + 0.15;
    ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x, y - 46); ctx.lineTo(f.x, y - 12); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(f.x, y); ctx.scale(scale, scale);
    drawChestSprite('cofreCerrado');
    ctx.restore();
  }
}
function drawCoins() {
  const img = SPRITE_IMGS.monedaOro;
  for (const c of G.coins) {
    const pulse = 1 + Math.sin(G.time * 5 + c.x) * 0.12;
    ctx.save();
    ctx.translate(c.x, c.y); ctx.scale(pulse, pulse);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -COIN_SPRITE_SIZE / 2, -COIN_SPRITE_SIZE / 2, COIN_SPRITE_SIZE, COIN_SPRITE_SIZE);
    } else {
      // Reserva: la vieja moneda dorada con la T
      ctx.shadowBlur = 12; ctx.shadowColor = '#ffd700';
      ctx.fillStyle = '#ffd700';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#7a5200';
      ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('T', 0, 0.5);
    }
    ctx.restore();
  }
}
function drawBolts() {
  for (const b of G.bolts) {
    const col = b.from === 'player' ? '#00f3ff' : '#ff2a6d';
    ctx.save();
    ctx.shadowBlur = 12; ctx.shadowColor = col;
    ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
/* Sprite de cada barco (los PNG apuntan hacia ARRIBA: esa es la proa).
   El jugador y cada usuario real usan el galeón; cada rival IA y cada
   simulado, su propio diseño. */
function shipSpriteKey(ship) {
  if (ship.kind === 'player') return 'barcoJugador';
  if (ship.kind === 'sim') {
    if (ship.name === 'La Perla Negra') return 'barcoPerla';
    if (ship.name === 'Capitana Rosa') return 'barcoRosa';
    if (ship.name === 'El Tiburón') return 'barcoTiburon';
    return 'barcoPerla';
  }
  if (ship.typeIdx === 0) return 'barcoDemonio';
  if (ship.typeIdx === 1) return 'barcoVampiro';
  if (ship.typeIdx === 2) return 'barcoFantasma';
  if (ship.typeIdx === 3) return 'barcoCascaron';
  return 'barcoDemonio'; // genérico (barco invocado por el creador)
}
/* ---- Cofrecito parpadeante de botín (2026-12-03) ----
   Un barco con dinero en la bodega muestra un cofrecito dorado
   parpadeante sobre su nombre: los demás saben que lleva tesoro y
   querrán atacarlo. Para el propio jugador es también una advertencia:
   llevas botín y eres un objetivo visible. Usa el sprite de cofre ya
   incrustado (cofreCerrado); si aún no cargó, dibuja un mini cofre
   de código. Solo visual: no cambia el comportamiento de la IA. */
function lootChestVisible(ship) {
  return !!ship && ship.holdMicros > 0 && !(ship.respawnT > 0);
}
/* Alfa del parpadeo (~2 Hz) en el instante t: oscila entre 0.45 y 1. */
function lootChestAlpha(t) {
  return 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * TAU * 2));
}
function drawLootChestIcon(ship, cx, cy) {
  const size = LOOT_CHEST_SIZE;
  const blink = 0.5 + 0.5 * Math.sin(G.time * TAU * 2);
  const bob = Math.sin(G.time * 3 + ship.x * 0.01 + ship.y * 0.013) * 2;
  const img = SPRITE_IMGS.cofreCerrado;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.globalAlpha = lootChestAlpha(G.time);
  ctx.shadowBlur = 12 + 8 * blink; ctx.shadowColor = '#ffd700';
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
  } else {
    // Reserva de código: mini cofre dorado
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8a5a1e';
    ctx.fillRect(-size / 2 + 2, -size / 4, size - 4, size / 2);
    ctx.fillStyle = '#ffd700';
    ctx.fillRect(-size / 2 + 2, -size / 4, size - 4, 3);
    ctx.fillRect(-2, -size / 4, 4, size / 2);
  }
  ctx.restore();
}

function drawShip(ship) {
  const isPlayer = ship.kind === 'player';
  const enemy = !isPlayer;
  const neon = isPlayer ? '#00f3ff' : (ship.color || '#ff2a6d');
  ctx.save();
  ctx.translate(ship.x, ship.y);
  if (ship.hidden) ctx.globalAlpha = 0.45;
  else if (ship.alpha !== undefined && ship.alpha < 1) ctx.globalAlpha = ship.alpha; // el Fantasma es semitransparente
  if (ship.respawnT > 0) { ctx.restore(); return; } // destruido: invisible hasta reaparecer
  ctx.rotate(ship.angle);
  // Casco del barco: sprite PNG. La imagen apunta hacia ARRIBA, así que
  // se gira +90° para que la proa apunte en la dirección del barco. El
  // Fantasma sigue semitransparente: el globalAlpha de arriba (ship.alpha
  // 0.55) ya está aplicado; el PNG se normalizó a alfa 1.0 al incrustarlo.
  const sKey = shipSpriteKey(ship);
  const sImg = SPRITE_IMGS[sKey];
  if (sImg && sImg.complete && sImg.naturalWidth > 0) {
    ctx.save();
    ctx.rotate(Math.PI / 2);
    ctx.shadowBlur = 16; ctx.shadowColor = neon;
    ctx.drawImage(sImg, -SHIP_SPRITE_SIZE / 2, -SHIP_SPRITE_SIZE / 2, SHIP_SPRITE_SIZE, SHIP_SPRITE_SIZE);
    ctx.restore();
  } else {
    // Reserva si el sprite aún no cargó: el viejo casco de código
    ctx.shadowBlur = 20; ctx.shadowColor = neon;
    ctx.fillStyle = enemy ? hexA(neon, 0.16) : '#0d1a2e';
    ctx.strokeStyle = neon; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 15, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,215,0,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(28, 0); ctx.stroke();
    ctx.shadowBlur = 14; ctx.shadowColor = neon;
    ctx.fillStyle = hexA(neon, 0.24);
    ctx.strokeStyle = neon; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-8, -13); ctx.lineTo(-8, 13); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -10); ctx.lineTo(12, 10); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd700';
    ctx.beginPath(); ctx.arc(-8, 0, 2.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(12, 0, 2.5, 0, TAU); ctx.fill();
    ctx.shadowBlur = 16; ctx.shadowColor = '#ffd700';
    ctx.beginPath(); ctx.arc(32, 0, 4, 0, TAU); ctx.fill();
  }
  // Banderita pirata ondeando en el mástil de popa
  const wave = Math.sin(G.time * 6 + ship.x * 0.05 + ship.y * 0.03) * 3;
  ctx.shadowBlur = 8; ctx.shadowColor = isPlayer ? '#ffd700' : neon;
  ctx.strokeStyle = isPlayer ? '#ffd700' : neon; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-30, -16); ctx.stroke();
  ctx.fillStyle = isPlayer ? '#ffd700' : neon;
  ctx.beginPath(); ctx.moveTo(-30, -16); ctx.lineTo(-44, -12 + wave); ctx.lineTo(-30, -8); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Escudo de reaparición: anillo cian brillante que parpadea 2 s
  if (ship.shieldT > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 10);
    ctx.save();
    ctx.globalAlpha = 0.45 + 0.35 * pulse;
    ctx.shadowBlur = 18; ctx.shadowColor = '#00f3ff';
    ctx.strokeStyle = '#7df3ff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 42 + pulse * 4, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  // Barra de casco + etiquetas (sin rotar)
  const bw = 46, bx = ship.x - bw / 2, by = ship.y - 44;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
  ctx.fillStyle = ship.hp > 35 ? '#37ff9d' : '#ff2a6d';
  ctx.fillRect(bx, by, bw * clamp(ship.hp / ship.maxHp, 0, 1), 5);
  if (ship.kind === 'player') {
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    // Nombre de usuario sobre el barco (dorado, con contorno para que se lea sobre el agua)
    if (G.username) {
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText('☠ ' + G.username, ship.x, ship.y - 52);
      ctx.fillStyle = '#ffd700';
      ctx.shadowBlur = 10; ctx.shadowColor = '#ffd700';
      ctx.fillText('☠ ' + G.username, ship.x, ship.y - 52);
      ctx.shadowBlur = 0;
      ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    }
    if (ship.hotLoot > 0) {
      ctx.fillStyle = '#ffb300';
      ctx.shadowBlur = 8; ctx.shadowColor = '#ff2a6d';
      ctx.fillText('🔥 BOTÍN CALIENTE: ' + Math.ceil(ship.hotLoot) + ' s', ship.x, ship.y - 66);
      ctx.shadowBlur = 0;
    }
    if (ship.shieldT > 0) {
      ctx.fillStyle = '#7df3ff';
      ctx.shadowBlur = 8; ctx.shadowColor = '#00f3ff';
      ctx.fillText('🛡 PROTEGIDO ' + Math.ceil(ship.shieldT) + ' s', ship.x, ship.y - 80);
      ctx.shadowBlur = 0;
    }
    if (ship.hidden) {
      ctx.fillStyle = '#b7f6ff';
      ctx.fillText('👁 SIGILO', ship.x, ship.y + 52);
    }
    if (ship.holdMicros > 0) {
      ctx.fillStyle = '#ffd700';
      ctx.fillText('💰 ' + fmtMoney(ship.holdMicros) + ' en bodega', ship.x, ship.y + 36);
    }
  } else if (ship.kind === 'sim') {
    // Jugador simulado: nombre + etiqueta SIM para que nadie lo confunda
    // con un usuario real
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = ship.color || '#ff5ce1';
    ctx.shadowBlur = 8; ctx.shadowColor = ship.color || '#ff5ce1';
    ctx.fillText('🏴‍☠️ ' + ship.name + ' · SIM', ship.x, ship.y - 52);
    ctx.shadowBlur = 0;
    if (ship.holdMicros > 0) {
      ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffd700';
      ctx.fillText('💰 ' + fmtMoney(ship.holdMicros), ship.x, ship.y + 36);
    }
  } else {
    // Barco rival IA: nombre + "· IA" en su color, siempre visible
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText((ship.name || 'Barco Enemigo') + ' · IA', ship.x, ship.y - 52);
    ctx.fillStyle = ship.color || '#ff2a6d';
    ctx.shadowBlur = 8; ctx.shadowColor = ship.color || '#ff2a6d';
    ctx.fillText((ship.name || 'Barco Enemigo') + ' · IA', ship.x, ship.y - 52);
    ctx.shadowBlur = 0;
    if (ship.holdMicros > 0) {
      ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#ffd700';
      ctx.fillText('💰 ' + fmtMoney(ship.holdMicros), ship.x, ship.y + 36);
    }
  }
  // Cofrecito parpadeante si lleva botín en la bodega (encima de la
  // etiqueta más alta, para que nunca tape el nombre ni los avisos).
  if (lootChestVisible(ship)) {
    let topY = ship.y - 52; // la etiqueta de nombre
    if (ship.kind === 'player') {
      if (ship.hotLoot > 0) topY -= 14;
      if (ship.shieldT > 0) topY -= 14;
    }
    drawLootChestIcon(ship, ship.x, topY - 26);
  }
  if (ship.flash > 0) {
    ctx.save();
    ctx.globalAlpha = ship.flash * 4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 30, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
function drawParticles() {
  for (const pt of G.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawStarfall() {
  if (!G.starfall) return;
  for (const s of G.starfall.streaks) {
    if (s.t >= 1) continue;
    const cx = s.sx + (s.tx - s.sx) * s.t, cy = s.sy + (s.ty - s.sy) * s.t;
    const dx = s.tx - s.sx, dy = s.ty - s.sy, len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len, uy = dy / len;
    ctx.save();
    ctx.shadowBlur = 16; ctx.shadowColor = '#ffd700';
    const grad = ctx.createLinearGradient(cx - ux * 130, cy - uy * 130, cx, cy);
    grad.addColorStop(0, 'rgba(255,215,0,0)');
    grad.addColorStop(1, 'rgba(255,215,0,0.95)');
    ctx.strokeStyle = grad; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - ux * 130, cy - uy * 130); ctx.lineTo(cx, cy); ctx.stroke();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
function drawFloatTexts() {
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of G.floatTexts) {
    ctx.globalAlpha = clamp(f.life / 1.4, 0, 1);
    ctx.fillStyle = f.color;
    ctx.shadowBlur = 8; ctx.shadowColor = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}
function render() {
  const vw = window.innerWidth, vh = window.innerHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, '#050814'); g.addColorStop(0.55, '#0a0f2a'); g.addColorStop(1, '#0d1233');
  ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
  ctx.save();
  ctx.translate(-G.camera.x, -G.camera.y);
  // Manchas de luz neón (variación de color del agua)
  const glows = [[1200, 1600, '#b537f2'], [2800, 2900, '#00f3ff'], [2000, 700, '#37ff9d']];
  for (const gl of glows) {
    const r = 420 + Math.sin(G.time * 0.4 + gl[0]) * 60;
    const rg = ctx.createRadialGradient(gl[0], gl[1], 0, gl[0], gl[1], r);
    rg.addColorStop(0, hexA(gl[2], 0.05)); rg.addColorStop(1, hexA(gl[2], 0));
    ctx.fillStyle = rg;
    ctx.fillRect(gl[0] - r, gl[1] - r, r * 2, r * 2);
  }
  drawCurrents(vw, vh);
  // Motitas de neón a la deriva
  for (const m of G.motes) {
    ctx.globalAlpha = (0.25 + 0.35 * Math.abs(Math.sin(G.time * 1.5 + m.tw))) * clamp(m.life / 2, 0, 1);
    ctx.fillStyle = m.color;
    ctx.shadowBlur = 6; ctx.shadowColor = m.color;
    ctx.beginPath(); ctx.arc(m.x, m.y, m.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  for (const r of G.ripples) {
    ctx.strokeStyle = 'rgba(255,215,0,' + clamp(r.life, 0, 1) * 0.8 + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
  }
  drawPorts();
  drawBuoys();
  drawWild();
  if (typeof drawMonsters === 'function') drawMonsters();
  drawFalling();
  drawChests();
  drawCoins();
  drawBolts();
  for (const e of G.enemies) drawShip(e);
  drawShip(G.player);
  drawParticles();
  drawStarfall();
  if (typeof drawExtraLights === 'function') drawExtraLights();
  drawFloatTexts();
  if (typeof drawClouds === 'function') drawClouds(); // Nubes densas: tapan barcos/cofres/combates, nunca las etiquetas
  drawPortLabels(); // ÚLTIMO: nada del mundo (anillos del Kraken, neón de islas, barcos) tapa las etiquetas
  ctx.restore();
  drawMinimap();
}
/* Minimapa: puertos, islas, barcos y cofres (cuadrados dorados). */
const mm = document.getElementById('minimap');
const mmCtx = mm.getContext('2d');
function drawMinimap() {
  const S = 170 / WORLD;
  mmCtx.clearRect(0, 0, 170, 170);
  mmCtx.fillStyle = 'rgba(5,8,20,0.9)';
  mmCtx.fillRect(0, 0, 170, 170);
  for (const p of PORTS) {
    // Herradura en el minimapa: el anillo con el hueco de la entrada libre
    const gap = portGapAngle(p);
    mmCtx.strokeStyle = '#00f3ff'; mmCtx.lineWidth = 1.5;
    mmCtx.beginPath(); mmCtx.arc(p.x * S, p.y * S, Math.max(5, p.outerR * S), gap + p.gapHalf, gap - p.gapHalf + TAU); mmCtx.stroke();
  }
  if (window.CIBER_NUBES) { mmCtx.fillStyle = 'rgba(215,228,255,0.2)'; for (const c of window.CIBER_NUBES) { mmCtx.beginPath(); mmCtx.arc(c.x * S, c.y * S, c.r * S * 0.9, 0, TAU); mmCtx.fill(); } }
  mmCtx.fillStyle = 'rgba(181,55,242,0.9)';
  for (const isl of WILD) { mmCtx.beginPath(); mmCtx.arc(isl.x * S, isl.y * S, Math.max(2.5, isl.r * S), 0, TAU); mmCtx.fill(); }
  mmCtx.fillStyle = '#ffd700';
  mmCtx.beginPath(); mmCtx.arc(G.player.x * S, G.player.y * S, 3.5, 0, TAU); mmCtx.fill();
  for (const e of G.enemies) {
    if (e.respawnT > 0) continue;
    mmCtx.fillStyle = e.kind === 'sim' ? (e.color || '#ff5ce1') : '#ff2a6d';
    mmCtx.beginPath(); mmCtx.arc(e.x * S, e.y * S, 3, 0, TAU); mmCtx.fill();
  }
  // Cofres sin abrir: cuadrados dorados (el jugador es el círculo dorado)
  mmCtx.fillStyle = '#ffd700';
  for (const c of G.chests) {
    if (c.opened) continue;
    mmCtx.fillRect(c.x * S - 2, c.y * S - 2, 4, 4);
  }
  // Marco de la vista actual
  mmCtx.strokeStyle = 'rgba(255,255,255,0.35)'; mmCtx.lineWidth = 1;
  mmCtx.strokeRect(G.camera.x * S, G.camera.y * S, window.innerWidth * S, window.innerHeight * S);
}

/* ---- HUD (DOM) ---- */
const el = (id) => document.getElementById(id);
let hudAcc = 0;
function updateHUD(dt) {
  hudAcc += dt;
  if (hudAcc < 0.1) return;
  hudAcc = 0;
  const p = G.player;
  el('walletVal').textContent = fmtMoney(G.walletMicros);
  el('captainName').textContent = G.username || '—';
  el('holdVal').textContent = fmtMoney(p.holdMicros);
  el('seaFundVal').textContent = fmtMoneyFine(G.seaFundMicros);
  el('chestCount').textContent = String(G.chests.filter((c) => !c.opened).length);
  el('rainNextVal').textContent = G.rainText || '—';
  el('playersCount').textContent = String(playersInSea());
  el('hpFill').style.width = clamp(p.hp, 0, 100) + '%';
  el('hpText').textContent = String(Math.ceil(Math.max(0, p.hp)));
  el('withdrawFill').style.width = clamp(G.walletMicros / WITHDRAW_MIN_MICROS * 100, 0, 100) + '%';
  const ps = el('portStatus');
  if (p.hotLoot > 0) {
    ps.textContent = '🔥 Escape: ' + Math.ceil(p.hotLoot) + ' s';
    ps.classList.add('hot');
  } else {
    ps.textContent = G.dockedPort ? '⚓ Atracado: ' + G.dockedPort.name : '⚓ Puerto Abierto';
    ps.classList.remove('hot');
  }
  // Velocímetro en nudos (1 nudo = 50 px/s; máx 5 nudos)
  const knots = playerKnots();
  el('speedVal').textContent = knots.toFixed(1) + ' nudos';
  for (let i = 0; i < 5; i++) {
    const seg = el('speedSeg' + i);
    const on = knots >= i + 0.5;
    seg.classList.toggle('on', on);
    seg.classList.toggle('max', on && i === 4);
  }
  el('speedGroup').classList.toggle('fast', knots >= 4);
}

/* ---- Retiro y botones del HUD ---- */
el('withdrawBtn').addEventListener('click', () => { alert('Modo prueba: aquí abriría tu cartera de la web.'); });
el('pirataBtn').addEventListener('click', () => { window.open(PIRATA_COIN_WEB_URL || TELEGRAM_CHANNEL, '_blank', 'noopener'); });
el('muteBtn').addEventListener('click', () => {
  AudioSys.muted = !AudioSys.muted;
  el('muteBtn').textContent = AudioSys.muted ? '🔇' : '🔊';
});
/* ---- Entrada con nombre de usuario (puerta de acceso al juego) ----
   El juego no arranca sin nombre de usuario: es el nombre que verán
   los demás jugadores sobre tu barco. En la demo se guarda en
   localStorage; en la versión final vendrá de tu cuenta de Pirata Coin. */
function tryStartGame() {
  AudioSys.init();
  PlatformAPI.setPlayerUsername(document.body.dataset.user || '');
  G.started = true;
  el('introOverlay').classList.add('hidden');
  toast('¡A navegar, ' + G.username + '! Busca cofres, sobrevive 45 s con el botín caliente y atraca para cobrar.');
  return true;
}
el('playBtn').addEventListener('click', tryStartGame);
el('rivalsBtn').addEventListener('click', () => el('rivalsPanel').classList.toggle('hidden'));
el('closeRivals').addEventListener('click', () => el('rivalsPanel').classList.add('hidden'));

/* ---- Bucle principal (60 FPS, delta time) ---- */
let lastT = 0;
function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  if (G.started) {
    G.time += dt;
    updatePlayer(dt);
    for (const e of G.enemies) updateEnemy(e, dt);
    updateBolts(dt);
    if (typeof updateExtras === 'function') updateExtras(dt);
    updateChestsCoins(dt);
    updateStarfall(dt);
    updateFalling(dt);
    updateFx(dt);
    updateCamera(dt);
  }
  render();
  updateHUD(dt);
}

/* ---- Inicio ---- */
function init() {
  resize();
  G.player = makePlayer();
  G.camera.x = clamp(G.player.x - window.innerWidth / 2, 0, Math.max(0, WORLD - window.innerWidth));
  G.camera.y = clamp(G.player.y - window.innerHeight / 2, 0, Math.max(0, WORLD - window.innerHeight));
  // Leyenda de barcos rivales (misma en la pantalla de inicio y en el panel "?")
  el('rivalsLegendIntro').innerHTML = rivalsLegendHTML();
  el('rivalsLegendPanel').innerHTML = rivalsLegendHTML();
  // El capitán es el usuario que inició sesión en la web (el servidor lo pone en <body data-user>)
  G.username = (document.body.dataset.user || '').slice(0, 16);
  el('captainName').textContent = G.username || '—';
  // Grietas luminosas precalculadas para cada isla salvaje
  for (const isl of WILD) {
    isl.cracks = [];
    const n = randInt(3, 5);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r0 = rand(6, isl.r * 0.3), r1 = rand(isl.r * 0.5, isl.r * 0.92);
      const pts = [];
      const segs = randInt(2, 3);
      for (let s = 0; s <= segs; s++) {
        const rr = r0 + (r1 - r0) * (s / segs);
        const aa = a + rand(-0.25, 0.25);
        pts.push([Math.cos(aa) * rr, Math.sin(aa) * rr]);
      }
      isl.cracks.push(pts);
    }
  }
  spawnEnemies();
  requestAnimationFrame(loop);
}
init();

/* Para pruebas y para la futura integración: acceso al estado y a la API */
window.CIBER_PIRATA = { G: G, api: PlatformAPI, fmtMoney: fmtMoney, fmtMoneyFine: fmtMoneyFine, segmentBlocked: segmentBlocked, CATALOG: CATALOG, PORTS: PORTS, WILD: WILD, triggerRain: triggerRain, checkSeaFund: checkSeaFund, triggerSeaFundRain: triggerSeaFundRain, spawnSimPlayer: spawnSimPlayer, simCount: simCount, aiCount: aiCount, targetAI: targetAI, ensureAIScaling: ensureAIScaling, playersInSea: playersInSea, AI_TYPES: AI_TYPES, rivalsLegendHTML: rivalsLegendHTML, tryStartGame: tryStartGame, tryOpenChest: tryOpenChest, pickRespawnPort: pickRespawnPort, CHEST_PICKUP_RADIUS: CHEST_PICKUP_RADIUS, PLAYER_RADIUS: PLAYER_RADIUS, SPAWN_SHIELD_SECONDS: SPAWN_SHIELD_SECONDS, PLAYER_MAX_SPEED: PLAYER_MAX_SPEED, WORLD: WORLD, portGapAngle: portGapAngle, PORT_ROT_SPEED: PORT_ROT_SPEED, collidePorts: collidePorts, inPortBay: inPort, portBlocks: portBlocks, ejectThroughGap: ejectThroughGap, buoyPos: buoyPos, shipSpriteKey: shipSpriteKey, spawnChest: spawnChest, spawnCoin: spawnCoin, keys: keys, playerKnots: playerKnots, hpSpeedFactor: hpSpeedFactor, playSfx: playSfx, lootChestVisible: lootChestVisible, lootChestAlpha: lootChestAlpha, turnBleedFactor: turnBleedFactor, PX_PER_KNOT: PX_PER_KNOT, MAX_KNOTS: MAX_KNOTS, TURN_BLEED_MAX: TURN_BLEED_MAX };
