const canvas = document.querySelector("#game"), ctx = canvas.getContext("2d");
const T = 40, W = 19, H = 11, S = 0.8, TAM = 22;
const QUESOS = [["Cheddar","#f59b23"],["Suizo","#f2d45c"],["Brie","#f3ead2"],["Roquefort","#9fc4b0"],["Gouda","#d9782d"],["Mozzarella","#ffffff"]];
const DIRS = [[-1,0],[1,0],[0,-1],[0,1]];
const PUERTAS = [[0,5],[W-1,5],[9,0],[9,H-1]];
const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
const player = { x:0, y:0, speed:150, color:"#b5b1b3", facing:1, view:"side", walkTime:0, moving:false };
const keys = new Set(), touches = new Map();
let salas, actual, luz, destello, hallados, terminado, iniciado, tiempo = 0, aviso, avisoT, fundido;

const azar = n => Math.floor(Math.random() * n);
const mezclar = a => { for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const centro = ([x, y]) => [x * T + T / 2, y * T + T / 2];

/* ---------- Generación ---------- */
function crearSala(rx, ry, mapa) {
  const g = Array.from({ length: H }, () => Array(W).fill(1));
  const pila = [[1, 1]];
  g[1][1] = 0;
  while (pila.length) {
    const [x, y] = pila[pila.length - 1];
    const op = DIRS.map(([dx, dy]) => [x + dx * 2, y + dy * 2])
      .filter(([a, b]) => a > 0 && b > 0 && a < W - 1 && b < H - 1 && g[b][a]);
    if (!op.length) { pila.pop(); continue; }
    const [a, b] = op[azar(op.length)];
    g[(y + b) / 2][(x + a) / 2] = g[b][a] = 0;
    pila.push([a, b]);
  }
  // Abrir atajos para que haya más de un camino
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++)
      if ((x + y) % 2 && Math.random() < 0.18) g[y][x] = 0;
  DIRS.forEach(([dx, dy], i) => {
    if (mapa.has((rx + dx) + "," + (ry + dy))) g[PUERTAS[i][1]][PUERTAS[i][0]] = 0;
  });
  const libres = [];
  for (let y = 1; y < H; y += 2)
    for (let x = 1; x < W; x += 2) if (x !== 9 || y !== 5) libres.push([x, y]);
  mezclar(libres);
  return {
    rx, ry, g, luces: libres.slice(0, 3), sitio: libres[3], queso: null, vista: false,
    manchas: Array.from({ length: 7 }, () => [azar(W * T), azar(H * T), 6 + azar(22)]),
    sombra: Math.random() < 0.5
  };
}

function nuevaPartida() {
  const mapa = new Set(["0,0"]), lista = [[0, 0]];
  while (lista.length < 10) {
    const [x, y] = lista[azar(lista.length)], [dx, dy] = DIRS[azar(4)];
    const a = x + dx, b = y + dy;
    if (Math.abs(a) > 3 || Math.abs(b) > 3 || mapa.has(a + "," + b)) continue;
    const vecinos = DIRS.filter(([i, j]) => mapa.has((a + i) + "," + (b + j))).length;
    if (vecinos > 1 && Math.random() > 0.15) continue;
    mapa.add(a + "," + b); lista.push([a, b]);
  }
  salas = new Map(lista.map(([x, y]) => [x + "," + y, crearSala(x, y, mapa)]));
  mezclar([...salas.values()].slice(1)).slice(0, 6).forEach((s, i) => s.queso = i);
  salas.get("0,0").sombra = false;
  luz = 100; destello = 3; hallados = new Set(); terminado = iniciado = false;
  aviso = "Encuentra los 6 quesos"; avisoT = 3;
  Sonido.reiniciar();
  entrar("0,0", [9, 5]);
  document.querySelector("#fin").hidden = true;
  pintarCartas(); clearInput();
}

let sombra = null;
function entrar(id, casilla) {
  actual = salas.get(id); actual.vista = true; fundido = 1;
  const [x, y] = centro(casilla);
  player.x = x - TAM / 2; player.y = y - TAM / 2;
  sombra = actual.sombra ? { x: x < W * T / 2 ? W * T - 60 : 60, y: y < H * T / 2 ? H * T - 60 : 60 } : null;
}

function pintarCartas() {
  document.querySelector("#cartas").innerHTML = QUESOS.map(([n, c], i) =>
    `<li class="${hallados.has(i) ? "on" : ""}" style="--c:${c}"><i></i>${hallados.has(i) ? n : "???"}</li>`).join("");
}

function acabar(gano) {
  terminado = true;
  Sonido.fin(gano);
  const fin = document.querySelector("#fin");
  fin.querySelector("h2").textContent = gano ? "Escapaste con todo el queso" : "La oscuridad te devoró";
  fin.querySelector("p").textContent = "Quesos recogidos: " + hallados.size + " de 6";
  fin.hidden = false;
  document.querySelector("#reset").focus();
}

/* ---------- Vista lateral ---------- */

function drawSideLeg(x, phase) {
  const swing = Math.sin(phase) * 3.5;
  const lift = Math.max(0, Math.cos(phase)) * 2.5;
  ctx.beginPath();
  ctx.moveTo(x, 25);
  ctx.lineTo(x + swing, 31 - lift);
  ctx.stroke();
}

function drawSide(t) {
  const bob = player.moving ? Math.abs(Math.sin(t)) * -1.2 : 0;
  const tailWag = player.moving ? Math.sin(t * 0.5) * 3 : 0;

  ctx.shadowColor = player.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = player.color;
  ctx.strokeStyle = player.color;
  ctx.lineCap = "round";

  // Patitas (diagonales opuestas se mueven juntas)
  ctx.lineWidth = 4;
  drawSideLeg(9, t);
  drawSideLeg(21, t);
  drawSideLeg(14, t + Math.PI);
  drawSideLeg(26, t + Math.PI);

  ctx.translate(0, bob);

  // Cola
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, 22);
  ctx.bezierCurveTo(-8, 22, -6, 8 + tailWag, -12, 12 + tailWag);
  ctx.stroke();

  // Cuerpo
  ctx.beginPath();
  ctx.ellipse(16, 21, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cabeza
  ctx.beginPath();
  ctx.ellipse(26, 17, 8, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hocico
  ctx.beginPath();
  ctx.moveTo(30, 12);
  ctx.lineTo(39, 18);
  ctx.lineTo(30, 23);
  ctx.closePath();
  ctx.fill();

  // Orejas
  ctx.beginPath();
  ctx.arc(22, 9, 5, 0, Math.PI * 2);
  ctx.arc(29, 8, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;

  // Interior de la oreja
  ctx.fillStyle = "#ffb3e0";
  ctx.beginPath();
  ctx.arc(22, 9, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Ojo
  ctx.fillStyle = "#11172c";
  ctx.beginPath();
  ctx.arc(28, 15, 2, 0, Math.PI * 2);
  ctx.fill();

  // Nariz
  ctx.fillStyle = "#ffb3e0";
  ctx.beginPath();
  ctx.arc(38, 18, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Bigotes
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(33, 18); ctx.lineTo(41, 14);
  ctx.moveTo(33, 19); ctx.lineTo(42, 19);
  ctx.moveTo(33, 20); ctx.lineTo(41, 24);
  ctx.stroke();
}

/* ---------- Vista desde arriba (espalda), cabeza hacia arriba ---------- */

function drawTopLeg(side, y, phase) {
  // side: -1 = izquierda, 1 = derecha
  const swing = Math.sin(phase) * 3.5;
  const out = Math.max(0, Math.cos(phase)) * 1.5;
  ctx.beginPath();
  ctx.moveTo(16 + side * 7, y);
  ctx.lineTo(16 + side * (12 + out), y + swing);
  ctx.stroke();
}

function drawTop(t) {
  const tailWag = player.moving ? Math.sin(t * 0.5) * 5 : 0;

  ctx.shadowColor = player.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = player.color;
  ctx.strokeStyle = player.color;
  ctx.lineCap = "round";

  // Patitas (izq. delantera y der. trasera juntas)
  ctx.lineWidth = 4;
  drawTopLeg(-1, 13, t);
  drawTopLeg(1, 13, t + Math.PI);
  drawTopLeg(-1, 24, t + Math.PI);
  drawTopLeg(1, 24, t);

  // Cola serpenteando hacia atrás (abajo)
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, 28);
  ctx.bezierCurveTo(16 + tailWag, 33, 16 - tailWag, 38, 16 + tailWag, 44);
  ctx.stroke();

  // Cuerpo
  ctx.beginPath();
  ctx.ellipse(16, 20, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cabeza
  ctx.beginPath();
  ctx.ellipse(16, 8, 6.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hocico
  ctx.beginPath();
  ctx.moveTo(11.5, 4);
  ctx.lineTo(16, -4);
  ctx.lineTo(20.5, 4);
  ctx.closePath();
  ctx.fill();

  // Orejas
  ctx.beginPath();
  ctx.arc(9.5, 9, 4.5, 0, Math.PI * 2);
  ctx.arc(22.5, 9, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;

  // Interior de las orejas
  ctx.fillStyle = "#ffb3e0";
  ctx.beginPath();
  ctx.arc(9.5, 9, 2.3, 0, Math.PI * 2);
  ctx.arc(22.5, 9, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Ojos
  ctx.fillStyle = "#11172c";
  ctx.beginPath();
  ctx.arc(13, 5, 1.5, 0, Math.PI * 2);
  ctx.arc(19, 5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Nariz
  ctx.fillStyle = "#ffb3e0";
  ctx.beginPath();
  ctx.arc(16, -3, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Bigotes
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(14, 1); ctx.lineTo(7, -2);
  ctx.moveTo(14, 2); ctx.lineTo(6, 2);
  ctx.moveTo(18, 1); ctx.lineTo(25, -2);
  ctx.moveTo(18, 2); ctx.lineTo(26, 2);
  ctx.stroke();
}



/* ---------- Lógica ---------- */
const solido = (x, y) => (actual.g[Math.floor(y / T)]?.[Math.floor(x / T)] ?? 1) === 1;
const choca = (x, y) => solido(x, y) || solido(x + TAM, y) || solido(x, y + TAM) || solido(x + TAM, y + TAM);

const keyMap = { arrowup:"up", w:"up", arrowdown:"down", s:"down", arrowleft:"left", a:"left", arrowright:"right", d:"right" };
const pressed = dir => [...keys].some(k => keyMap[k] === dir) || [...touches.values()].includes(dir);

function update(dt) {
  tiempo += dt; avisoT -= dt; fundido = Math.max(0, fundido - dt * 3);
  if (terminado) return;
  let dx = pressed("right") - pressed("left"), dy = pressed("down") - pressed("up");
  if (dx) { player.view = "side"; player.facing = dx; }
  else if (dy) player.view = dy < 0 ? "up" : "down";
  const largo = Math.hypot(dx, dy);
  player.moving = largo > 0;
  if (largo) {
    iniciado = true;
    player.walkTime += dt * 16;
    const nx = player.x + dx / largo * player.speed * dt;
    if (!choca(nx, player.y)) player.x = nx;
    const ny = player.y + dy / largo * player.speed * dt;
    if (!choca(player.x, ny)) player.y = ny;
  } else player.walkTime = 0;
  if (iniciado) luz -= 1.4 * dt;
  destello = Math.max(0, destello - dt);

  const cx = player.x + TAM / 2, cy = player.y + TAM / 2;
  const cerca = c => { const [x, y] = centro(c); return Math.hypot(x - cx, y - cy) < 24; };
  actual.luces = actual.luces.filter(c => {
    if (!cerca(c)) return true;
    luz = Math.min(100, luz + 18); destello = 5; Sonido.luz();
    return false;
  });
  if (actual.queso !== null && cerca(actual.sitio)) {
    hallados.add(actual.queso);
    aviso = "Tarjeta de queso: " + QUESOS[actual.queso][0]; avisoT = 2.5;
    actual.queso = null; pintarCartas(); Sonido.queso();
  }
  if (sombra && iniciado && fundido === 0) {
    const d = Math.hypot(cx - sombra.x, cy - sombra.y) || 1;
    sombra.x += (cx - sombra.x) / d * 34 * dt;
    sombra.y += (cy - sombra.y) / d * 34 * dt;
    if (d < 26) luz -= 25 * dt;
  }
  const lado = cx < T * 0.6 ? 0 : cx > (W - 0.6) * T ? 1 : cy < T * 0.6 ? 2 : cy > (H - 0.6) * T ? 3 : -1;
  if (lado >= 0) {
    const [ox, oy] = DIRS[lado], [px, py] = PUERTAS[lado ^ 1];
    Sonido.puerta();
    entrar((actual.rx + ox) + "," + (actual.ry + oy), [px + ox, py + oy]);
  }
  Sonido.paso(dt, player.moving, luz, sombra && iniciado ? Math.max(0, 1 - Math.hypot(cx - sombra.x, cy - sombra.y) / 260) : 0);
  if (hallados.size === 6) acabar(true);
  else if (luz <= 0) { luz = 0; acabar(false); }
}

/* ---------- Dibujo ---------- */
function disco(x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}

function draw() {
  ctx.fillStyle = "#241a22"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  actual.manchas.forEach(([x, y, r]) => disco(x, y, r, "#4a101855"));
  actual.g.forEach((fila, y) => fila.forEach((v, x) => {
    if (!v) return;
    ctx.fillStyle = "#4b4250"; ctx.fillRect(x * T, y * T, T, T);
    ctx.fillStyle = "#6a5d6c"; ctx.fillRect(x * T, y * T, T, 5);
    ctx.fillStyle = "#2d2632"; ctx.fillRect(x * T + ((x + y) % 2 ? 12 : 26), y * T + 5, 2, T - 5);
  }));

  ctx.save();
  ctx.translate(player.x + TAM / 2 - 16 * S, player.y + TAM / 2 - 18 * S);
  if (player.view === "side") {
    if (player.facing === -1) { ctx.translate(32 * S, 0); ctx.scale(-1, 1); }
    ctx.scale(S, S); drawSide(player.walkTime);
  } else {
    if (player.view === "down") { ctx.translate(16 * S, 16 * S); ctx.rotate(Math.PI); ctx.translate(-16 * S, -16 * S); }
    ctx.scale(S, S); drawTop(player.walkTime);
  }
  ctx.restore();
  if (sombra) disco(sombra.x, sombra.y, 16 + Math.sin(tiempo * 5) * 3, "#000d");

  // Oscuridad
  const cx = player.x + TAM / 2, cy = player.y + TAM / 2;
  let r = 45 + luz * 1.1 + 220 * Math.min(1, destello / 2);
  if (!calma) r *= 1 + Math.sin(tiempo * 13) * 0.02 - (Math.random() < 0.015 ? 0.15 : 0);
  const sombraG = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
  sombraG.addColorStop(0, "rgba(255,190,90,.06)");
  sombraG.addColorStop(0.6, "rgba(3,0,6,.45)");
  sombraG.addColorStop(1, "rgba(3,0,6,.98)");
  ctx.fillStyle = sombraG; ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Lo que brilla en la oscuridad
  actual.luces.forEach(c => {
    const [x, y] = centro(c), p = Math.sin(tiempo * 4 + x) * 1.5;
    disco(x, y, 11 + p, "#ffd36b33"); disco(x, y, 4, "#fff2b8");
  });
  if (actual.queso !== null) {
    const [x, y] = centro(actual.sitio), color = QUESOS[actual.queso][1];
    ctx.fillStyle = "#1c1319"; ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.fillRect(x - 12, y - 15, 24, 30); ctx.strokeRect(x - 12, y - 15, 24, 30);
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo(x - 8, y + 1); ctx.lineTo(x + 8, y - 8); ctx.lineTo(x + 8, y + 8); ctx.lineTo(x - 8, y + 8); ctx.fill();
    disco(x + 2, y + 3, 2, "#1c1319");
  }
  if (sombra && Math.sin(tiempo * 1.7) > -0.8) {
    disco(sombra.x - 6, sombra.y - 3, 2.5, "#ff2b2b"); disco(sombra.x + 6, sombra.y - 3, 2.5, "#ff2b2b");
  }

  // Minimapa de habitaciones visitadas
  salas.forEach(s => {
    if (!s.vista) return;
    ctx.fillStyle = s === actual ? "#ffd36b" : s.queso !== null ? "#f59b23aa" : "#8a7d8c88";
    ctx.fillRect(canvas.width - 52 + s.rx * 12, 40 + s.ry * 9, 10, 7);
  });
  if (avisoT > 0) {
    ctx.font = "26px 'Pirata One', Georgia"; ctx.textAlign = "center";
    ctx.fillStyle = "#f1e6d0"; ctx.fillText(aviso, canvas.width / 2, 32);
  }
  if (fundido > 0) { ctx.fillStyle = `rgba(0,0,0,${fundido})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }

  const nivel = document.querySelector("#nivel");
  nivel.style.width = luz + "%";
  nivel.classList.toggle("baja", luz < 25);
}

/* ---------- Controles ---------- */
const buttons = document.querySelectorAll("[data-dir]");
const refreshButtons = () => buttons.forEach(b => b.classList.toggle("active", pressed(b.dataset.dir)));
function clearInput() { keys.clear(); touches.clear(); refreshButtons(); }
addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (keyMap[k]) { e.preventDefault(); keys.add(k); }
});
addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
addEventListener("blur", clearInput);
buttons.forEach(b => {
  b.addEventListener("pointerdown", e => {
    e.preventDefault(); b.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, b.dataset.dir); refreshButtons();
  });
  ["pointerup","pointercancel","lostpointercapture"].forEach(n =>
    b.addEventListener(n, e => { touches.delete(e.pointerId); refreshButtons(); }));
});
document.querySelector("#reset").addEventListener("click", nuevaPartida);

// El navegador solo permite sonar después de una tecla o un toque
addEventListener("keydown", () => Sonido.iniciar());
addEventListener("pointerdown", () => Sonido.iniciar(), true);
document.addEventListener("visibilitychange", () => Sonido.pausar(document.hidden));
const botonMudo = document.querySelector("#mute");
const alternarMudo = () => botonMudo.textContent = Sonido.alternar() ? "Activar sonido" : "Silenciar";
botonMudo.addEventListener("click", alternarMudo);
addEventListener("keydown", e => { if (e.key.toLowerCase() === "m") alternarMudo(); });

let lastTime = null;
function gameLoop(now) {
  const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt); draw();
  requestAnimationFrame(gameLoop);
}
nuevaPartida();
requestAnimationFrame(gameLoop);
