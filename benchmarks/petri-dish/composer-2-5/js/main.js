/* Petri Dish — Emergent Life Simulation */

const dish = document.getElementById('dish');
const chart = document.getElementById('chart');
const ctx = dish.getContext('2d');
const chartCtx = chart.getContext('2d');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const W = dish.width = 600;
const H = dish.height = 600;
const CX = W / 2;
const CY = H / 2;
const RADIUS = 260;

let width = W;
let height = H;

function resize() {
  const box = Math.min(window.innerWidth * 0.7, window.innerHeight * 0.85);
  dish.style.width = box + 'px';
  dish.style.height = box + 'px';
}
window.addEventListener('resize', resize);
resize();

const prey = [];
const predators = [];
const food = [];
const particles = [];
const history = [];
const maxHistory = 600;
let paused = false;
let simSpeed = 1;
let frames = 0;
let fpsTime = 0;
let currentFps = 0;
let last = performance.now();

const preyCountEl = document.getElementById('prey-count');
const predCountEl = document.getElementById('pred-count');
const fpsEl = document.getElementById('fps');
const countsEl = document.getElementById('counts');
const speedEl = document.getElementById('speed');
const speedVal = document.getElementById('speed-val');

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angle(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function createPrey(x, y) {
  return {
    x: x ?? rand(-RADIUS * 0.6, RADIUS * 0.6),
    y: y ?? rand(-RADIUS * 0.6, RADIUS * 0.6),
    vx: rand(-0.4, 0.4),
    vy: rand(-0.4, 0.4),
    r: 3.5,
    energy: 60 + rand(0, 40),
    color: '#6ee07a',
    trail: [],
  };
}

function createPredator(x, y) {
  return {
    x: x ?? rand(-RADIUS * 0.4, RADIUS * 0.4),
    y: y ?? rand(-RADIUS * 0.4, RADIUS * 0.4),
    vx: rand(-0.2, 0.2),
    vy: rand(-0.2, 0.2),
    r: 6.5,
    energy: 120 + rand(0, 60),
    color: '#e07a6e',
    trail: [],
  };
}

function spawnFood(count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * (RADIUS - 10);
    food.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, life: 300 + rand(0, 200) });
  }
}

function wrapAgent(agent) {
  const d = Math.hypot(agent.x, agent.y);
  if (d > RADIUS - agent.r) {
    const a = Math.atan2(agent.y, agent.x);
    agent.x = Math.cos(a) * (RADIUS - agent.r);
    agent.y = Math.sin(a) * (RADIUS - agent.r);
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const dot = agent.vx * nx + agent.vy * ny;
    agent.vx -= 2 * dot * nx;
    agent.vy -= 2 * dot * ny;
  }
}

function updatePrey(p, dt) {
  if (!reducedMotion) {
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 10) p.trail.shift();
  }

  let fx = 0;
  let fy = 0;

  // seek food
  let closest = null;
  let closestDist = 40;
  for (const f of food) {
    const d = dist(p, f);
    if (d < closestDist) {
      closestDist = d;
      closest = f;
    }
  }
  if (closest) {
    const a = angle(p, closest);
    fx += Math.cos(a) * 0.08;
    fy += Math.sin(a) * 0.08;
  }

  // flock
  for (const other of prey) {
    if (other === p) continue;
    const d = dist(p, other);
    if (d < 12 && d > 0) {
      fx -= (other.x - p.x) / d * 0.02;
      fy -= (other.y - p.y) / d * 0.02;
    }
  }

  // evade
  for (const pred of predators) {
    const d = dist(p, pred);
    if (d < 22) {
      const a = angle(pred, p);
      fx += Math.cos(a) * 0.15;
      fy += Math.sin(a) * 0.15;
    }
  }

  p.vx += fx;
  p.vy += fy;
  p.vx *= 0.94;
  p.vy *= 0.94;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 1.2) {
    p.vx = (p.vx / sp) * 1.2;
    p.vy = (p.vy / sp) * 1.2;
  }
  p.x += p.vx * 60 * dt;
  p.y += p.vy * 60 * dt;
  wrapAgent(p);
  p.energy -= 0.6 * dt;

  // eat
  for (let i = food.length - 1; i >= 0; i--) {
    if (dist(p, food[i]) < p.r + 3) {
      p.energy += 25;
      food.splice(i, 1);
    }
  }

  if (p.energy > 110) {
    p.energy /= 2;
    prey.push(createPrey(p.x, p.y));
  }
}

function updatePredator(pred, dt) {
  if (!reducedMotion) {
    pred.trail.push({ x: pred.x, y: pred.y });
    if (pred.trail.length > 10) pred.trail.shift();
  }

  let closest = null;
  let closestDist = 60;
  for (const p of prey) {
    const d = dist(pred, p);
    if (d < closestDist) {
      closestDist = d;
      closest = p;
    }
  }
  if (closest) {
    const a = angle(pred, closest);
    pred.vx += Math.cos(a) * 0.04;
    pred.vy += Math.sin(a) * 0.04;
  } else {
    if (Math.random() < 0.02) {
      const a = Math.random() * Math.PI * 2;
      pred.vx += Math.cos(a) * 0.02;
      pred.vy += Math.sin(a) * 0.02;
    }
  }

  pred.vx *= 0.96;
  pred.vy *= 0.96;
  const sp = Math.hypot(pred.vx, pred.vy);
  if (sp > 0.9) {
    pred.vx = (pred.vx / sp) * 0.9;
    pred.vy = (pred.vy / sp) * 0.9;
  }
  pred.x += pred.vx * 40 * dt;
  pred.y += pred.vy * 40 * dt;
  wrapAgent(pred);
  pred.energy -= 0.8 * dt;

  for (let i = prey.length - 1; i >= 0; i--) {
    if (dist(pred, prey[i]) < pred.r + prey[i].r) {
      pred.energy += 40;
      prey.splice(i, 1);
    }
  }

  if (pred.energy > 200) {
    pred.energy /= 2;
    predators.push(createPredator(pred.x, pred.y));
  }
}

function update(dt) {
  if (!paused) {
    const step = dt * simSpeed * 2;
    for (const p of prey) updatePrey(p, step);
    for (const pred of predators) updatePredator(pred, step);

    for (let i = prey.length - 1; i >= 0; i--) {
      if (prey[i].energy <= 0) prey.splice(i, 1);
    }
    for (let i = predators.length - 1; i >= 0; i--) {
      if (predators[i].energy <= 0) predators.splice(i, 1);
    }

    if (Math.random() < 0.15 * simSpeed) spawnFood(1);

    for (const f of food) f.life -= step;
    for (let i = food.length - 1; i >= 0; i--) {
      if (food[i].life <= 0) food.splice(i, 1);
    }
  }

  frames++;
  fpsTime += dt;
  if (fpsTime >= 1) {
    currentFps = Math.round(frames / fpsTime);
    frames = 0;
    fpsTime = 0;
    fpsEl.textContent = 'FPS ' + currentFps;
  }
  preyCountEl.textContent = prey.length;
  predCountEl.textContent = predators.length;
  countsEl.textContent = `Prey: ${prey.length} · Predators: ${predators.length}`;

  if (!paused && history.length > maxHistory) history.shift();
  if (!paused) history.push({ prey: prey.length, pred: predators.length });
}

function drawDish() {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, RADIUS, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#161a24';
  ctx.fillRect(0, 0, width, height);

  for (const f of food) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(CX + f.x, CY + f.y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const pred of predators) {
    if (!reducedMotion) {
      ctx.strokeStyle = 'rgba(224,122,110,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < pred.trail.length; i++) {
        const t = pred.trail[i];
        const x = CX + t.x;
        const y = CY + t.y;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = pred.color;
    ctx.beginPath();
    ctx.arc(CX + pred.x, CY + pred.y, pred.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const p of prey) {
    if (!reducedMotion) {
      ctx.strokeStyle = 'rgba(110,224,122,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < p.trail.length; i++) {
        const t = p.trail[i];
        const x = CX + t.x;
        const y = CY + t.y;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(CX + p.x, CY + p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CX, CY, RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

function drawChart() {
  chartCtx.clearRect(0, 0, chart.width, chart.height);
  chartCtx.fillStyle = '#14181f';
  chartCtx.fillRect(0, 0, chart.width, chart.height);

  if (history.length < 2) return;

  const step = chart.width / maxHistory;
  const maxPred = Math.max(10, ...history.map(h => h.pred));

  const drawLine = (key, color, maxVal) => {
    chartCtx.strokeStyle = color;
    chartCtx.lineWidth = 2;
    chartCtx.beginPath();
    for (let i = 0; i < history.length; i++) {
      const x = (maxHistory - history.length + i) * step;
      const y = chart.height - (history[i][key] / maxVal) * (chart.height - 20) - 10;
      if (i === 0) chartCtx.moveTo(x, y); else chartCtx.lineTo(x, y);
    }
    chartCtx.stroke();
  };

  drawLine('prey', '#6ee07a', Math.max(10, ...history.map(h => h.prey)));
  drawLine('pred', '#e07a6e', maxPred);
}

function render() {
  drawDish();
  drawChart();
}

function loop() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

document.getElementById('add-prey').addEventListener('click', () => {
  for (let i = 0; i < 10; i++) prey.push(createPrey());
});
document.getElementById('add-predator').addEventListener('click', () => {
  for (let i = 0; i < 3; i++) predators.push(createPredator());
});
document.getElementById('pause').addEventListener('click', (e) => {
  paused = !paused;
  e.target.textContent = paused ? 'Resume' : 'Pause';
});
document.getElementById('reset').addEventListener('click', () => {
  prey.length = 0;
  predators.length = 0;
  food.length = 0;
  history.length = 0;
  for (let i = 0; i < 30; i++) prey.push(createPrey());
  for (let i = 0; i < 5; i++) predators.push(createPredator());
  spawnFood(40);
});
speedEl.addEventListener('input', (e) => {
  simSpeed = parseFloat(e.target.value);
  speedVal.textContent = simSpeed + 'x';
});

for (let i = 0; i < 30; i++) prey.push(createPrey());
for (let i = 0; i < 5; i++) predators.push(createPredator());
spawnFood(40);
loop();
