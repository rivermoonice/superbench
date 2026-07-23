/* Low-Poly World Explorer */

const canvas = document.getElementById('world');
const mmCanvas = document.getElementById('mm');
const mm = mmCanvas.getContext('2d');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const world = {
  islandRadius: 38,
  waterY: -1.2,
  trees: [],
  rocks: [],
  workbench: { x: 4, z: -5, radius: 2.6 },
  path: [],
  placed: [],
};

const player = {
  x: 0,
  y: 0,
  z: 12,
  yaw: Math.PI,
  pitch: 0,
  speed: 4.4,
  fly: false,
};

const inventory = { wood: 0, stone: 0, leaf: 0 };

const keys = {};
let dragging = false;
let lastMouse = { x: 0, y: 0 };
let currentFps = 0;
let frames = 0;
let fpsTime = 0;
let last = performance.now();
let compass = 'S';

const fpsEl = document.getElementById('fps');
const compassEl = document.getElementById('compass');
const invEl = document.getElementById('inv');
const hintEl = document.getElementById('hint');
const menuEl = document.getElementById('menu');
const recipesEl = document.getElementById('recipes');
const closeCraftBtn = document.getElementById('close-craft');

closeCraftBtn.addEventListener('click', () => {
  menuEl.classList.add('hidden');
});

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function terrainY(x, z) {
  const h = Math.sin(x * 0.09) * Math.cos(z * 0.09) * 2.6 + Math.sin(x * 0.24 + 1.1) * Math.cos(z * 0.19 - 0.4) * 1.1;
  const d = Math.sqrt(x * x + z * z);
  const mask = Math.max(0, 1 - Math.pow(d / world.islandRadius, 3));
  return h * mask - (1 - mask) * 6;
}

function makeTree(x, z) {
  const y = terrainY(x, z);
  const height = 1.7 + Math.random() * 1.3;
  const canopySize = 1.2 + Math.random() * 1.1;
  const color = shade('#2f7d3a', 0.9 + Math.random() * 0.2);
  const trunkColor = shade('#6b4423', 0.85 + Math.random() * 0.25);
  return { x, z, y, height, canopySize, color, trunkColor };
}

function makeRock(x, z) {
  const y = terrainY(x, z);
  return { x, z, y, size: 0.6 + Math.random() * 0.9, color: shade('#7a7a7a', 0.8 + Math.random() * 0.35) };
}

function shade(hex, factor) {
  const c = hex.replace('#', '');
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  const to = (v) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return '#' + [to(r), to(g), to(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function project(x, y, z) {
  const fov = 70;
  const px = x - player.x;
  const py = y - (player.y + 1.1);
  const pz = z - player.z;

  const cosY = Math.cos(player.yaw);
  const sinY = Math.sin(player.yaw);
  const rx = px * cosY + pz * sinY;
  const rz = -px * sinY + pz * cosY;

  if (rz <= 0.1) return null;
  const fovScale = 0.8 / (rz * Math.tan((fov * Math.PI) / 360));
  return {
    x: canvas.width / 2 + rx * fovScale * canvas.width,
    y: canvas.height / 2 - py * fovScale * canvas.height,
    scale: clamp(fovScale, 0.0001, 2),
    depth: rz,
  };
}

function drawSky() {
  const horizon = Math.floor(canvas.height * 0.48);
  const grad = ctx.createLinearGradient(0, horizon - 40, 0, canvas.height);
  grad.addColorStop(0, '#1c1036');
  grad.addColorStop(0.45, '#4f2d6b');
  grad.addColorStop(0.75, '#d76b35');
  grad.addColorStop(1, '#ffaa57');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const sun = project(35, 22, -110);
  if (sun) {
    const grad = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 55);
    grad.addColorStop(0, 'rgba(255, 230, 170, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 180, 100, 0.7)');
    grad.addColorStop(0.7, 'rgba(255, 130, 70, 0.25)');
    grad.addColorStop(1, 'rgba(255, 100, 50, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const waterLine = canvas.height * 0.52;
  ctx.fillStyle = '#1d3054';
  ctx.fillRect(0, waterLine, canvas.width, canvas.height - waterLine);
}

function drawWater(waterOffset) {
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#225880';
  ctx.fillRect(0, canvas.height * 0.52, canvas.width, canvas.height * 0.48);

  if (!reducedMotion) {
    ctx.strokeStyle = 'rgba(180, 220, 255, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const y = canvas.height * 0.54 + i * 18 + Math.sin(waterOffset + i * 0.7) * 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= canvas.width; x += 10) {
        ctx.lineTo(x, y + Math.sin(x * 0.03 + waterOffset + i) * 2.5);
      }
      ctx.stroke();
    }

    const specX = canvas.width * 0.5 + Math.sin(waterOffset * 1.3) * 40;
    const specY = canvas.height * 0.6 + Math.cos(waterOffset) * 20;
    const spec = ctx.createRadialGradient(specX, specY, 2, specX, specY, 28);
    spec.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    spec.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
    spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = spec;
    ctx.fillRect(0, canvas.height * 0.52, canvas.width, canvas.height * 0.48);
  }
  ctx.restore();
}

function drawShadow(x, y, radius) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain() {
  ctx.fillStyle = '#c2b280';
  ctx.fillRect(0, canvas.height * 0.52, canvas.width, canvas.height * 0.48);

  const gridSize = 38;
  const startX = Math.floor((player.x - canvas.width / 2) / gridSize) * gridSize;
  const startZ = Math.floor((player.z - canvas.width / 2) / gridSize) * gridSize;

  for (let x = startX; x < startX + canvas.width + gridSize * 2; x += gridSize) {
    for (let z = startZ; z < startZ + canvas.width + gridSize * 2; z += gridSize) {
      const corners = [
        { x, z },
        { x: x + gridSize, z },
        { x: x + gridSize, z: z + gridSize },
        { x, z: z + gridSize },
      ];

      const pts = corners.map((c) => {
        const y = terrainY(c.x, c.z);
        return project(c.x, y, c.z);
      });

      if (pts.some((p) => p === null)) continue;

      const aboveWater = pts.some((p) => p.y < canvas.height * 0.52);
      if (!aboveWater) continue;

      const avgDepth = pts.reduce((s, p) => s + p.depth, 0) / pts.length;
      const alpha = clamp(1 - avgDepth / 90, 0.05, 1);

      const col = shade('#8da658', 0.95 + Math.sin(x * 0.05 + z * 0.04) * 0.06);
      ctx.fillStyle = col;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPath() {
  ctx.strokeStyle = '#d6cfc1';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let started = false;
  for (let t = 0; t <= 1; t += 0.012) {
    const x = Math.sin(t * Math.PI * 2.6) * 13;
    const z = -28 + t * 56;
    const y = terrainY(x, z);
    const p = project(x, y + 0.05, z);
    if (!p || p.y > canvas.height * 0.52) continue;
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.stroke();
}

function drawWorkbench() {
  const wx = world.workbench.x;
  const wz = world.workbench.z;
  const wy = terrainY(wx, wz);
  const shadow = project(wx, wy + 0.05, wz);
  if (shadow) drawShadow(shadow.x, shadow.y, 28 * shadow.scale);

  const parts = [
    { x: 0, y: 0.25, w: 1.5, h: 0.55, color: '#7a4a25' },
    { x: 0, y: 0.8, w: 1.6, h: 0.18, color: '#915e30' },
    { x: -0.55, y: 0.05, w: 0.18, h: 0.55, color: '#6b3a1e' },
    { x: 0.55, y: 0.05, w: 0.18, h: 0.55, color: '#6b3a1e' },
  ];

  for (const part of parts) {
    const p = project(wx + part.x, wy + part.y, wz);
    if (!p || p.y > canvas.height * 0.52) continue;
    const w = part.w * 22 * p.scale;
    const h = part.h * 22 * p.scale;
    ctx.fillStyle = part.color;
    ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
  }
}

function drawPlaced() {
  for (const obj of world.placed) {
    const p = project(obj.x, obj.y, obj.z);
    if (!p || p.y > canvas.height * 0.52) continue;

    if (obj.type === 'bench') {
      const shadow = project(obj.x, obj.y + 0.05, obj.z);
      if (shadow) drawShadow(shadow.x, shadow.y, 24 * shadow.scale);
      const seat = project(obj.x, obj.y + 0.55, obj.z);
      const leg1 = project(obj.x - 0.35, obj.y + 0.28, obj.z + 0.25);
      const leg2 = project(obj.x + 0.35, obj.y + 0.28, obj.z - 0.25);
      if (seat) {
        ctx.fillStyle = '#915e30';
        ctx.fillRect(seat.x - 0.42 * 22 * seat.scale, seat.y - 0.27 * 22 * seat.scale, 0.85 * 22 * seat.scale, 0.55 * 22 * seat.scale);
      }
      [leg1, leg2].forEach((l) => {
        if (!l) return;
        ctx.fillStyle = '#6b3a1e';
        ctx.fillRect(l.x - 0.1 * 22 * l.scale, l.y - 0.5 * 22 * l.scale, 0.1 * 22 * l.scale, 0.5 * 22 * l.scale);
      });
    }

    if (obj.type === 'pillar') {
      const shadow = project(obj.x, obj.y + 0.05, obj.z);
      if (shadow) drawShadow(shadow.x, shadow.y, 18 * shadow.scale);
      const p1 = project(obj.x, obj.y + 0.5, obj.z);
      const p2 = project(obj.x, obj.y + 2.8, obj.z);
      if (p1 && p2) {
        ctx.strokeStyle = '#7a7a7a';
        ctx.lineWidth = 10 * p1.scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.fillStyle = '#646464';
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, 8 * p1.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (obj.type === 'leaf_pile') {
      const shadow = project(obj.x, obj.y + 0.05, obj.z);
      if (shadow) drawShadow(shadow.x, shadow.y, 20 * shadow.scale);
      if (p) {
        ctx.fillStyle = '#4f7d44';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 12 * p.scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6b9b60';
        ctx.beginPath();
        ctx.arc(p.x - 3 * p.scale, p.y - 3 * p.scale, 7 * p.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawRock(rock, screen) {
  const shadow = project(rock.x, rock.y + 0.05, rock.z);
  if (shadow) drawShadow(shadow.x, shadow.y, 22 * shadow.scale);
  const s = screen.scale;
  const r = rock.size * 18 * s;
  ctx.fillStyle = rock.color;
  ctx.beginPath();
  ctx.moveTo(screen.x, screen.y - r);
  ctx.lineTo(screen.x + r * 0.9, screen.y - r * 0.3);
  ctx.lineTo(screen.x + r * 0.7, screen.y + r * 0.6);
  ctx.lineTo(screen.x - r * 0.8, screen.y + r * 0.7);
  ctx.lineTo(screen.x - r, screen.y - r * 0.2);
  ctx.closePath();
  ctx.fill();
}

function drawTree(tree, screen) {
  const shadow = project(tree.x, tree.y + 0.05, tree.z);
  if (shadow) drawShadow(shadow.x, shadow.y, 24 * shadow.scale);

  const sx = screen.x;
  const sy = screen.y;
  const s = screen.scale;

  const trunkH = tree.height * 26 * s;
  const trunkW = 5 * s;
  ctx.fillStyle = tree.trunkColor;
  ctx.fillRect(sx - trunkW / 2, sy - trunkH, trunkW, trunkH);

  const canopyY = sy - trunkH - tree.canopySize * 22 * s;
  const canopyR = tree.canopySize * 28 * s;
  ctx.fillStyle = tree.color;
  ctx.beginPath();
  ctx.moveTo(sx, canopyY - canopyR);
  ctx.lineTo(sx + canopyR, canopyY + canopyR * 0.6);
  ctx.lineTo(sx - canopyR, canopyY + canopyR * 0.6);
  ctx.closePath();
  ctx.fill();
}

function drawHUD() {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(canvas.width - 148, 14, 134, 98);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  ctx.strokeRect(canvas.width - 148, 14, 134, 98);

  ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FPS ' + currentFps, canvas.width - 81, 34);

  ctx.textAlign = 'left';
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('Compass ' + compass, canvas.width - 136, 58);

  const items = Object.entries(inventory).map(([k, v]) => `${k}: ${v}`).join('   ');
  ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(items, canvas.width - 136, 78);
}

function drawMinimap() {
  const mw = 150;
  const mh = 150;
  const padding = 16;
  const mmX = canvas.width - mw - padding;
  const mmY = canvas.height - mh - padding;

  mm.fillStyle = 'rgba(10,8,8,0.72)';
  mm.fillRect(mmX, mmY, mw, mh);
  mm.strokeStyle = 'rgba(255,255,255,0.12)';
  mm.lineWidth = 1;
  mm.strokeRect(mmX, mmY, mw, mh);

  const scale = 2;
  const cx = mmX + mw / 2;
  const cy = mmY + mh / 2;
  const px = cx + player.x * scale;
  const py = cy + player.z * scale;

  mm.fillStyle = '#ff9966';
  mm.beginPath();
  mm.arc(px, py, 2.4, 0, Math.PI * 2);
  mm.fill();

  const fx = Math.sin(player.yaw) * 8;
  const fy = -Math.cos(player.yaw) * 8;
  mm.strokeStyle = '#ffcbaa';
  mm.lineWidth = 1.5;
  mm.beginPath();
  mm.moveTo(px, py);
  mm.lineTo(px + fx, py + fy);
  mm.stroke();

  mm.fillStyle = '#cc8855';
  mm.fillRect(world.workbench.x * scale + cx - 2, world.workbench.z * scale + cy - 2, 5, 5);

  mm.fillStyle = '#4a7c3f';
  for (const tree of world.trees) {
    mm.fillRect(tree.x * scale + cx - 1.5, tree.z * scale + cy - 1.5, 3, 3);
  }

  mm.fillStyle = '#8a8a8a';
  for (const rock of world.rocks) {
    mm.fillRect(rock.x * scale + cx - 2, rock.z * scale + cy - 2, 4, 4);
  }

  mm.fillStyle = '#c98a5a';
  for (const obj of world.placed) {
    mm.fillRect(obj.x * scale + cx - 1.5, obj.z * scale + cy - 1.5, 3, 3);
  }
}

function render(time) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawSky();
  drawTerrain();
  drawPath();
  drawWorkbench();
  drawPlaced();

  const sortedTrees = world.trees
    .map((t) => {
      const p = project(t.x, t.y + t.height * 0.6, t.z);
      return p ? { tree: t, screen: p } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.screen.depth - a.screen.depth);

  for (const item of sortedTrees) {
    drawTree(item.tree, item.screen);
  }

  const sortedRocks = world.rocks
    .map((r) => {
      const p = project(r.x, r.y + r.size * 0.5, r.z);
      return p ? { rock: r, screen: p } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.screen.depth - a.screen.depth);

  for (const item of sortedRocks) {
    drawRock(item.rock, item.screen);
  }

  drawWater(time * 0.8);
  drawHUD();
  drawMinimap();

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('E harvest · C craft · F fly · R rock', canvas.width / 2, canvas.height - 34);
  ctx.textAlign = 'start';
}

function update(dt) {
  const forward = { x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) };
  const right = { x: Math.cos(player.yaw), z: -Math.sin(player.yaw) };
  let moveX = 0;
  let moveZ = 0;
  if (keys['w']) { moveX += forward.x; moveZ += forward.z; }
  if (keys['s']) { moveX -= forward.x; moveZ -= forward.z; }
  if (keys['a']) { moveX -= right.x; moveZ -= right.z; }
  if (keys['d']) { moveX += right.x; moveZ += right.z; }
  const len = Math.hypot(moveX, moveZ);
  if (len > 1) { moveX /= len; moveZ /= len; }
  const speed = player.fly ? 10 : player.speed;

  if (player.fly) {
    player.x += moveX * speed * dt;
    player.z += moveZ * speed * dt;
    player.y += (keys[' '] ? 1 : 0) * speed * dt - (keys['shift'] ? 1 : 0) * speed * dt;
    player.x = clamp(player.x, -40, 40);
    player.z = clamp(player.z, -40, 40);
    player.y = clamp(player.y, 1, 60);
  } else {
    player.x += moveX * speed * dt;
    player.z += moveZ * speed * dt;
    player.y = terrainY(player.x, player.z) + 1.7;
    const d = Math.hypot(player.x, player.z);
    if (d > world.islandRadius) {
      const a = Math.atan2(player.z, player.x);
      player.x = Math.cos(a) * world.islandRadius;
      player.z = Math.sin(a) * world.islandRadius;
      player.y = terrainY(player.x, player.z) + 1.7;
    }
  }

  frames++;
  fpsTime += dt;
  if (fpsTime >= 1) {
    currentFps = Math.round(frames / fpsTime);
    frames = 0;
    fpsTime = 0;
  }

  const aDeg = ((Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw)) * 180 / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  compass = dirs[Math.round(aDeg / 45) % 8];
  fpsEl.textContent = currentFps;
  compassEl.textContent = compass;
  invEl.textContent = Object.entries(inventory).map(([k, v]) => `${k}: ${v}`).join('   ');
}

function loop() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt);
  render(now / 1000);
  requestAnimationFrame(loop);
}

function harvest() {
  const dir = { x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) };
  const origin = { x: player.x, y: player.y + 1.1, z: player.z };
  let closest = null;
  let closestDist = 4;

  for (const tree of world.trees) {
    const tx = tree.x - origin.x;
    const tz = tree.z - origin.z;
    const dist = Math.hypot(tx, tz);
    const tLen = Math.hypot(dir.x, dir.z);
    const dot = (tx * dir.x + tz * dir.z) / (tLen || 1);
    if (dist > 6 || dot < 0) continue;
    if (dot < closestDist) {
      closestDist = dot;
      closest = tree;
    }
  }

  if (closest) {
    world.trees.splice(world.trees.indexOf(closest), 1);
    inventory.wood = (inventory.wood || 0) + 2;
    inventory.leaf = (inventory.leaf || 0) + 1;
  }
}

function mineRock() {
  const dir = { x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) };
  const origin = { x: player.x, y: player.y + 1.1, z: player.z };
  let closest = null;
  let closestDist = 3.5;

  for (const rock of world.rocks) {
    const tx = rock.x - origin.x;
    const tz = rock.z - origin.z;
    const dist = Math.hypot(tx, tz);
    const tLen = Math.hypot(dir.x, dir.z);
    const dot = (tx * dir.x + tz * dir.z) / (tLen || 1);
    if (dist > 5 || dot < 0) continue;
    if (dot < closestDist) {
      closestDist = dot;
      closest = rock;
    }
  }

  if (closest) {
    world.rocks.splice(world.rocks.indexOf(closest), 1);
    inventory.stone = (inventory.stone || 0) + 2;
  }
}

function toggleCraft() {
  const d = Math.hypot(player.x - world.workbench.x, player.z - world.workbench.z);
  if (d > 3.8) return;
  menuEl.classList.toggle('hidden');
  if (!menuEl.classList.contains('hidden')) renderRecipes();
}

function renderRecipes() {
  recipesEl.innerHTML = '';
  const recipes = [
    { name: 'Wooden Bench', cost: { wood: 3 }, build() { world.placed.push({ type: 'bench', x: player.x, y: terrainY(player.x, player.z), z: player.z }); } },
    { name: 'Stone Pillar', cost: { stone: 3 }, build() { world.placed.push({ type: 'pillar', x: player.x, y: terrainY(player.x, player.z), z: player.z }); } },
    { name: 'Leaf Pile', cost: { leaf: 3, wood: 1 }, build() { world.placed.push({ type: 'leaf_pile', x: player.x, y: terrainY(player.x, player.z), z: player.z }); } },
  ];
  for (const r of recipes) {
    const ok = Object.entries(r.cost).every(([m, n]) => (inventory[m] || 0) >= n);
    const b = document.createElement('button');
    b.className = 'item';
    b.disabled = !ok;
    b.textContent = r.name + '  ·  ' + Object.entries(r.cost).map(([m, n]) => `${m}:${n}`).join(', ');
    b.onclick = () => {
      for (const [m, n] of Object.entries(r.cost)) inventory[m] -= n;
      r.build();
      renderRecipes();
    };
    recipesEl.appendChild(b);
  }
}

window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'e') harvest();
  if (e.key.toLowerCase() === 'r') mineRock();
  if (e.key.toLowerCase() === 'c') toggleCraft();
  if (e.key.toLowerCase() === 'f') player.fly = !player.fly;
  if (e.key === 'Escape') menuEl.classList.add('hidden');
});
window.addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = false));

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) {
    dragging = true;
    lastMouse.x = e.clientX;
    lastMouse.y = e.clientY;
  }
});
window.addEventListener('mouseup', () => (dragging = false));
window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastMouse.x;
  const dy = e.clientY - lastMouse.y;
  player.yaw -= dx * 0.006;
  player.pitch = clamp(player.pitch - dy * 0.006, -0.65, 0.65);
  lastMouse.x = e.clientX;
  lastMouse.y = e.clientY;
});
window.addEventListener('resize', () => {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
});

const ctx = canvas.getContext('2d');

for (let i = 0; i < 70; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 6 + Math.random() * 22;
  world.trees.push(makeTree(Math.cos(a) * r, Math.sin(a) * r));
}

for (let i = 0; i < 18; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 6 + Math.random() * 26;
  world.rocks.push(makeRock(Math.cos(a) * r, Math.sin(a) * r));
}

world.trees.sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z));
world.rocks.sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z));

setTimeout(() => { hintEl.style.opacity = '0'; }, 5000);
loop();
