const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const status = document.querySelector("#status");

const SCALE = 1.5; // tamaño de la rata (1 = original)

const player = {
  x: 70, y: 150,
  width: 32 * SCALE, height: 32 * SCALE,
  speed: 180, color: "#b5b1b3",
  facing: 1,      // 1 = derecha, -1 = izquierda (vista lateral)
  view: "side",   // "side" | "up" | "down"
  walkTime: 0,    // fase de la animación de caminar
  moving: false
};
const keys = new Set();
const touches = new Map();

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

/* ---------- Dibujo general ---------- */

function draw() {
  ctx.fillStyle = "#11172c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#24344f";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y); ctx.stroke();
  }

  ctx.save();
  ctx.translate(player.x, player.y);

  if (player.view === "side") {
    if (player.facing === -1) {
      ctx.translate(player.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.scale(SCALE, SCALE);
    drawSide(player.walkTime);
  } else {
    if (player.view === "down") {
      // Girar 180° alrededor del centro para mirar hacia abajo
      ctx.translate(player.width / 2, player.height / 2);
      ctx.rotate(Math.PI);
      ctx.translate(-player.width / 2, -player.height / 2);
    }
    ctx.scale(SCALE, SCALE);
    drawTop(player.walkTime);
  }

  ctx.restore();

  status.textContent = "Posición: " +
    Math.round(player.x) + ", " + Math.round(player.y);
}

const keyMap = {
  arrowup: "up", w: "up",
  arrowdown: "down", s: "down",
  arrowleft: "left", a: "left",
  arrowright: "right", d: "right"
};

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (keyMap[key]) {
    event.preventDefault();
    keys.add(key);
  }
});
window.addEventListener("keyup", event => {
  keys.delete(event.key.toLowerCase());
});

function pressed(dir) {
  return [...keys].some(key => keyMap[key] === dir)
    || [...touches.values()].includes(dir);
}

function update(dt) {
  let dx = 0, dy = 0;
  if (pressed("left")) dx -= 1;
  if (pressed("right")) dx += 1;
  if (pressed("up")) dy -= 1;
  if (pressed("down")) dy += 1;

  // Elegir la vista: lateral si hay movimiento horizontal,
  // de espalda si solo se mueve arriba o abajo.
  if (dx !== 0) {
    player.view = "side";
    player.facing = dx > 0 ? 1 : -1;
  } else if (dy !== 0) {
    player.view = dy < 0 ? "up" : "down";
  }

  // Evitar que la diagonal sea más rápida.
  const length = Math.hypot(dx, dy);
  player.moving = length > 0;
  if (length > 0) {
    dx /= length;
    dy /= length;
    player.walkTime += dt * 16; // velocidad de las patitas
  } else {
    player.walkTime = 0; // patas en reposo al detenerse
  }

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;

  // Mantener toda la rata dentro del escenario.
  player.x = Math.max(0,
    Math.min(canvas.width - player.width, player.x));
  player.y = Math.max(0,
    Math.min(canvas.height - player.height, player.y));
}

let lastTime = null;
function gameLoop(now) {
  const dt = lastTime === null ? 0 :
    Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);

const buttons = document.querySelectorAll("[data-dir]");
function refreshButtons() {
  buttons.forEach(button => {
    button.classList.toggle("active", pressed(button.dataset.dir));
  });
}
buttons.forEach(button => {
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, button.dataset.dir);
    refreshButtons();
  });
  function release(event) {
    touches.delete(event.pointerId);
    refreshButtons();
  }
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

function clearInput() {
  keys.clear();
  touches.clear();
  refreshButtons();
  lastTime = null;
}
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", clearInput);
document.querySelector("#reset").addEventListener("click", () => {
  clearInput();
  player.x = 70;
  player.y = 150;
  player.facing = 1;
  player.view = "side";
  player.walkTime = 0;
});