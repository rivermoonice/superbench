// —— Config ——
const WORLD = 80;
const HALF = WORLD / 2;
const EYE = 1.7;
const WALK_SPEED = 7.5;
const FLY_SPEED = 12;
const LOOK_SENS = 0.0022;
const HARVEST_RANGE = 4.5;
const WORKBENCH_RANGE = 5;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// —— Materials inventory ——
const inventory = { wood: 0, stone: 0, reed: 0 };
const placed = [];

const recipes = [
  {
    id: 'campfire',
    name: 'Campfire',
    cost: { wood: 3, stone: 2 },
    build: (scene, pos) => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.12, 5, 8),
        new THREE.MeshLambertMaterial({ color: 0x6a6058, flatShading: true })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      g.add(ring);
      for (let i = 0; i < 5; i++) {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 0.7, 5),
          new THREE.MeshLambertMaterial({ color: 0x5c4030, flatShading: true })
        );
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i / 5) * Math.PI;
        log.position.y = 0.15;
        g.add(log);
      }
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.55, 5),
        new THREE.MeshBasicMaterial({ color: 0xff8840 })
      );
      flame.position.y = 0.45;
      flame.userData.pulse = true;
      g.add(flame);
      const light = new THREE.PointLight(0xff6622, 1.2, 12);
      light.position.y = 0.6;
      g.add(light);
      g.position.copy(pos);
      g.position.y = sampleHeight(pos.x, pos.z);
      scene.add(g);
      return g;
    }
  },
  {
    id: 'bench',
    name: 'Stone Bench',
    cost: { stone: 4, wood: 1 },
    build: (scene, pos) => {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.12, 0.4),
        new THREE.MeshLambertMaterial({ color: 0x8a8880, flatShading: true })
      );
      seat.position.y = 0.4;
      g.add(seat);
      for (const x of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.4, 0.3),
          new THREE.MeshLambertMaterial({ color: 0x6a6860, flatShading: true })
        );
        leg.position.set(x, 0.2, 0);
        g.add(leg);
      }
      g.position.copy(pos);
      g.position.y = sampleHeight(pos.x, pos.z);
      scene.add(g);
      return g;
    }
  },
  {
    id: 'lantern',
    name: 'Reed Lantern',
    cost: { reed: 3, wood: 1 },
    build: (scene, pos) => {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 1.4, 5),
        new THREE.MeshLambertMaterial({ color: 0x7a6040, flatShading: true })
      );
      pole.position.y = 0.7;
      g.add(pole);
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.32, 0.28),
        new THREE.MeshBasicMaterial({ color: 0xffcc66 })
      );
      lamp.position.y = 1.5;
      g.add(lamp);
      const light = new THREE.PointLight(0xffaa55, 0.9, 10);
      light.position.y = 1.5;
      g.add(light);
      g.position.copy(pos);
      g.position.y = sampleHeight(pos.x, pos.z);
      scene.add(g);
      return g;
    }
  }
];

// —— Heightmap ——
function noise2(x, z) {
  const n =
    Math.sin(x * 0.08) * Math.cos(z * 0.07) * 2.2 +
    Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.19) * 1.1 +
    Math.sin(x * 0.45) * Math.sin(z * 0.38) * 0.35;
  const dist = Math.sqrt(x * x + z * z);
  const island = Math.max(0, 1 - (dist / (HALF * 0.92)) ** 2.2);
  return n * island * 1.4 + island * 1.8 - 0.6;
}

function sampleHeight(x, z) {
  return Math.max(0.05, noise2(x, z));
}

// —— Scene setup ——
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const fogColor = new THREE.Color(0xc47840);
scene.fog = new THREE.FogExp2(fogColor, 0.018);
scene.background = new THREE.Color(0x2a1840);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, EYE + 2, 12);

// Sky dome
const skyGeo = new THREE.SphereGeometry(160, 24, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x2a1048) },
    midColor: { value: new THREE.Color(0xc05030) },
    botColor: { value: new THREE.Color(0xf0a050) }
  },
  vertexShader: `
    varying vec3 vWorld;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 midColor;
    uniform vec3 botColor;
    varying vec3 vWorld;
    void main() {
      float h = normalize(vWorld).y;
      vec3 col = mix(botColor, midColor, smoothstep(-0.15, 0.25, h));
      col = mix(col, topColor, smoothstep(0.2, 0.85, h));
      gl_FragColor = vec4(col, 1.0);
    }
  `
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Lights
const ambient = new THREE.AmbientLight(0x8866aa, 0.35);
scene.add(ambient);
const hemi = new THREE.HemisphereLight(0x6a40a0, 0x4a3020, 0.45);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffcc88, 1.35);
sun.position.set(-40, 18, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 120;
sun.shadow.camera.left = -50;
sun.shadow.camera.right = 50;
sun.shadow.camera.top = 50;
sun.shadow.camera.bottom = -50;
sun.shadow.bias = -0.0005;
scene.add(sun);
const sunMesh = new THREE.Mesh(
  new THREE.SphereGeometry(3.5, 12, 12),
  new THREE.MeshBasicMaterial({ color: 0xffdd88 })
);
sunMesh.position.copy(sun.position).normalize().multiplyScalar(90);
scene.add(sunMesh);

// Terrain
function buildTerrain() {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  const cGrass = new THREE.Color(0x4a7a38);
  const cDirt = new THREE.Color(0x6a5a38);
  const cSand = new THREE.Color(0xc2a878);
  const cRock = new THREE.Color(0x6a6860);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = noise2(x, z);
    pos.setY(i, h);
    const dist = Math.sqrt(x * x + z * z);
    if (h < 0.35) tmp.copy(cSand);
    else if (h > 3.2) tmp.copy(cRock);
    else if (dist > HALF * 0.75) tmp.lerpColors(cGrass, cSand, 0.5);
    else tmp.lerpColors(cGrass, cDirt, (h % 1) * 0.3);
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}
buildTerrain();

// Water
const waterGeo = new THREE.PlaneGeometry(WORLD * 1.4, WORLD * 1.4, 32, 32);
waterGeo.rotateX(-Math.PI / 2);
const waterMat = new THREE.MeshPhongMaterial({
  color: 0x2a6088,
  transparent: true,
  opacity: 0.78,
  shininess: 90,
  specular: 0x88ccff,
  flatShading: true
});
const water = new THREE.Mesh(waterGeo, waterMat);
water.position.y = 0.15;
water.receiveShadow = true;
scene.add(water);

// Stone path
function buildPath() {
  const pts = [];
  for (let t = 0; t <= 1; t += 0.02) {
    const x = -8 + t * 22 + Math.sin(t * 6) * 2.5;
    const z = 10 - t * 18 + Math.cos(t * 4) * 1.5;
    pts.push(new THREE.Vector3(x, sampleHeight(x, z) + 0.04, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 48, 0.55, 4, false);
  const mat = new THREE.MeshLambertMaterial({ color: 0x8a8478, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
}
buildPath();

// Trees
const trees = [];
function makeTree(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 1.2 * scale, 5),
    new THREE.MeshLambertMaterial({ color: 0x5c4030, flatShading: true })
  );
  trunk.position.y = 0.6 * scale;
  trunk.castShadow = true;
  g.add(trunk);
  const hues = [0x2d6a28, 0x3a7a30, 0x286020];
  const col = hues[Math.floor(Math.random() * hues.length)];
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.85 * scale, 1.8 * scale, 6),
    new THREE.MeshLambertMaterial({ color: col, flatShading: true })
  );
  canopy.position.y = 1.7 * scale;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);
  if (scale > 0.9) {
    const top = new THREE.Mesh(
      new THREE.ConeGeometry(0.5 * scale, 1.0 * scale, 5),
      new THREE.MeshLambertMaterial({ color: col, flatShading: true })
    );
    top.position.y = 2.5 * scale;
    top.castShadow = true;
    g.add(top);
  }
  const y = sampleHeight(x, z);
  g.position.set(x, y, z);
  g.userData = { harvestable: true, type: 'tree', hp: 1 };
  scene.add(g);
  trees.push(g);
  return g;
}

function scatterTrees() {
  let n = 0;
  let tries = 0;
  while (n < 48 && tries < 400) {
    tries++;
    const a = Math.random() * Math.PI * 2;
    const r = 6 + Math.random() * (HALF * 0.72);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = sampleHeight(x, z);
    if (h < 0.5 || h > 3.5) continue;
    // keep path clear
    if (Math.abs(z - (10 - ((x + 8) / 22) * 18)) < 2.2) continue;
    makeTree(x, z, 0.75 + Math.random() * 0.55);
    n++;
  }
}
scatterTrees();

// Reeds near water (harvestable reed)
const reeds = [];
function makeReed(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.04, 0.7 + Math.random() * 0.4, 3),
      new THREE.MeshLambertMaterial({ color: 0x6a8a40, flatShading: true })
    );
    blade.position.set((Math.random() - 0.5) * 0.3, 0.35, (Math.random() - 0.5) * 0.3);
    blade.rotation.z = (Math.random() - 0.5) * 0.3;
    g.add(blade);
  }
  g.position.set(x, sampleHeight(x, z), z);
  g.userData = { harvestable: true, type: 'reed', hp: 1 };
  scene.add(g);
  reeds.push(g);
}
for (let i = 0; i < 18; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = HALF * 0.55 + Math.random() * 8;
  makeReed(Math.cos(a) * r, Math.sin(a) * r);
}

// Stones
const stones = [];
function makeStone(x, z) {
  const geo = new THREE.DodecahedronGeometry(0.25 + Math.random() * 0.2, 0);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: 0x7a7870, flatShading: true })
  );
  mesh.position.set(x, sampleHeight(x, z) + 0.12, z);
  mesh.rotation.set(Math.random(), Math.random(), Math.random());
  mesh.castShadow = true;
  mesh.userData = { harvestable: true, type: 'stone', hp: 1 };
  scene.add(mesh);
  stones.push(mesh);
}
for (let i = 0; i < 22; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 4 + Math.random() * (HALF * 0.65);
  makeStone(Math.cos(a) * r, Math.sin(a) * r);
}

// Workbench
const workbench = new THREE.Group();
{
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.12, 0.8),
    new THREE.MeshLambertMaterial({ color: 0x6a5038, flatShading: true })
  );
  top.position.y = 0.85;
  top.castShadow = true;
  workbench.add(top);
  for (const [lx, lz] of [[-0.6, -0.28], [0.6, -0.28], [-0.6, 0.28], [0.6, 0.28]]) {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.85, 0.1),
      new THREE.MeshLambertMaterial({ color: 0x4a3828, flatShading: true })
    );
    leg.position.set(lx, 0.42, lz);
    workbench.add(leg);
  }
  const anvil = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.2, 0.25),
    new THREE.MeshLambertMaterial({ color: 0x555560, flatShading: true })
  );
  anvil.position.set(0.3, 1.0, 0);
  workbench.add(anvil);
}
workbench.position.set(2, sampleHeight(2, 2), 2);
scene.add(workbench);

// Minimap offscreen
const minimapCanvas = document.createElement('canvas');
minimapCanvas.width = 128;
minimapCanvas.height = 128;
const mmap = minimapCanvas.getContext('2d');
const minimapTex = new THREE.CanvasTexture(minimapCanvas);
// draw as HUD via DOM instead
const minimapEl = document.createElement('canvas');
minimapEl.width = 112;
minimapEl.height = 112;
minimapEl.id = 'minimap';
minimapEl.setAttribute('aria-label', 'Minimap');
Object.assign(minimapEl.style, {
  width: '112px',
  height: '112px',
  borderRadius: '50%',
  border: '2px solid #e8a040',
  background: 'rgba(20,16,28,0.82)',
  display: 'block'
});
document.getElementById('hud-right').insertBefore(minimapEl, document.getElementById('inventory'));
const mctx = minimapEl.getContext('2d');

// Player state
const keys = Object.create(null);
let yaw = 0;
let pitch = 0;
let flyMode = false;
let pointerLocked = false;
let craftOpen = false;
const playerPos = new THREE.Vector3(0, EYE + sampleHeight(0, 8), 8);
const velocity = new THREE.Vector3();
let bobPhase = 0;

// Input
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyF') flyMode = !flyMode;
  if (e.code === 'KeyC') {
    if (nearWorkbench()) toggleCraft();
  }
  if (e.code === 'KeyE' && !craftOpen) tryHarvest();
  if (e.code === 'Escape' && craftOpen) closeCraft();
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('click', () => {
  if (!craftOpen) canvas.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
});
document.addEventListener('mousemove', (e) => {
  if (!pointerLocked) return;
  yaw -= e.movementX * LOOK_SENS;
  pitch -= e.movementY * LOOK_SENS;
  pitch = Math.max(-1.4, Math.min(1.4, pitch));
});

// Touch / drag look without pointer lock
let dragging = false;
let lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (craftOpen) return;
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging || pointerLocked || craftOpen) return;
  yaw -= (e.clientX - lastX) * LOOK_SENS * 1.4;
  pitch -= (e.clientY - lastY) * LOOK_SENS * 1.4;
  pitch = Math.max(-1.4, Math.min(1.4, pitch));
  lastX = e.clientX;
  lastY = e.clientY;
});

function nearWorkbench() {
  const dx = playerPos.x - workbench.position.x;
  const dz = playerPos.z - workbench.position.z;
  return Math.hypot(dx, dz) < WORKBENCH_RANGE;
}

function closestHarvestable() {
  let best = null;
  let bestD = HARVEST_RANGE;
  const all = [...trees, ...reeds, ...stones];
  for (const obj of all) {
    if (!obj.visible || !obj.userData.harvestable) continue;
    const d = playerPos.distanceTo(obj.position);
    if (d < bestD) {
      bestD = d;
      best = obj;
    }
  }
  return best;
}

function tryHarvest() {
  const obj = closestHarvestable();
  if (!obj) return;
  const t = obj.userData.type;
  if (t === 'tree') {
    inventory.wood += 2;
    // particles
    spawnBurst(obj.position, 0x3a7a30, reducedMotion ? 4 : 12);
  } else if (t === 'reed') {
    inventory.reed += 2;
    spawnBurst(obj.position, 0x6a8a40, reducedMotion ? 3 : 8);
  } else if (t === 'stone') {
    inventory.stone += 1;
    spawnBurst(obj.position, 0x8a8880, reducedMotion ? 3 : 8);
  }
  obj.visible = false;
  obj.userData.harvestable = false;
  updateInventoryUI();
}

const particles = [];
function spawnBurst(pos, color, n) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.08, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    m.position.copy(pos);
    m.position.y += 0.5;
    m.userData.vel = new THREE.Vector3(
      (Math.random() - 0.5) * 4,
      2 + Math.random() * 3,
      (Math.random() - 0.5) * 4
    );
    m.userData.life = 0.8;
    scene.add(m);
    particles.push(m);
  }
}

function canAfford(cost) {
  return Object.keys(cost).every((k) => inventory[k] >= cost[k]);
}

function pay(cost) {
  for (const k of Object.keys(cost)) inventory[k] -= cost[k];
}

function toggleCraft() {
  if (craftOpen) closeCraft();
  else openCraft();
}

function openCraft() {
  craftOpen = true;
  document.getElementById('craft-menu').classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderRecipes();
  document.getElementById('craft-close').focus();
}

function closeCraft() {
  craftOpen = false;
  document.getElementById('craft-menu').classList.add('hidden');
}

function renderRecipes() {
  const list = document.getElementById('recipe-list');
  list.innerHTML = '';
  for (const r of recipes) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    const costStr = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' · ');
    btn.innerHTML = `<span class="recipe-name">${r.name}</span><span class="recipe-cost">${costStr}</span>`;
    btn.disabled = !canAfford(r.cost);
    btn.addEventListener('click', () => {
      if (!canAfford(r.cost)) return;
      pay(r.cost);
      const place = playerPos.clone();
      place.x += Math.sin(yaw) * 1.5;
      place.z += Math.cos(yaw) * 1.5;
      const obj = r.build(scene, place);
      placed.push(obj);
      updateInventoryUI();
      renderRecipes();
    });
    li.appendChild(btn);
    list.appendChild(li);
  }
}

document.getElementById('craft-close').addEventListener('click', closeCraft);

function updateInventoryUI() {
  const el = document.getElementById('inv-items');
  el.innerHTML = `
    <div class="inv-row"><span>Wood</span><span>${inventory.wood}</span></div>
    <div class="inv-row"><span>Stone</span><span>${inventory.stone}</span></div>
    <div class="inv-row"><span>Reed</span><span>${inventory.reed}</span></div>
  `;
}
updateInventoryUI();

// FPS
let frames = 0;
let fps = 0;
let lastFpsT = performance.now();
const fpsEl = document.getElementById('fps');
const compassNeedle = document.getElementById('compass-needle');
const interactHint = document.getElementById('interact-hint');
const controlsHint = document.getElementById('controls-hint');
setTimeout(() => controlsHint.classList.add('fade'), 5000);

// Clamp to island
function clampIsland(x, z) {
  const r = Math.hypot(x, z);
  const maxR = HALF * 0.88;
  if (r > maxR) {
    const s = maxR / r;
    return { x: x * s, z: z * s };
  }
  return { x, z };
}

// Water ripples
const waterPos = water.geometry.attributes.position;
const waterBase = new Float32Array(waterPos.array);

// Loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  frames++;
  const now = performance.now();
  if (now - lastFpsT >= 1000) {
    fps = frames;
    frames = 0;
    lastFpsT = now;
    fpsEl.textContent = `FPS: ${fps}`;
  }

  // Water
  for (let i = 0; i < waterPos.count; i++) {
    const x = waterBase[i * 3];
    const z = waterBase[i * 3 + 2];
    const y =
      0.08 * Math.sin(x * 0.4 + t * 1.5) +
      0.05 * Math.cos(z * 0.35 + t * 1.2) +
      0.03 * Math.sin((x + z) * 0.25 + t * 2);
    waterPos.setY(i, y);
  }
  waterPos.needsUpdate = true;
  water.geometry.computeVertexNormals();

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.life -= dt;
    p.userData.vel.y -= 9 * dt;
    p.position.addScaledVector(p.userData.vel, dt);
    p.scale.multiplyScalar(0.96);
    if (p.userData.life <= 0) {
      scene.remove(p);
      particles.splice(i, 1);
    }
  }

  // Flame pulse on campfires
  for (const obj of placed) {
    obj.traverse((c) => {
      if (c.userData.pulse) {
        c.scale.y = 1 + Math.sin(t * 8) * 0.12;
        c.scale.x = 1 + Math.sin(t * 10) * 0.08;
      }
    });
  }

  if (!craftOpen) {
    // Movement
    const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const wish = new THREE.Vector3();
    if (keys['KeyW'] || keys['ArrowUp']) wish.add(forward);
    if (keys['KeyS'] || keys['ArrowDown']) wish.sub(forward);
    if (keys['KeyA'] || keys['ArrowLeft']) wish.sub(right);
    if (keys['KeyD'] || keys['ArrowRight']) wish.add(right);
    if (wish.lengthSq() > 0) wish.normalize();

    const speed = flyMode ? FLY_SPEED : WALK_SPEED;
    const targetVel = wish.multiplyScalar(speed);
    const friction = flyMode ? 8 : 10;
    velocity.x += (targetVel.x - velocity.x) * Math.min(1, friction * dt);
    velocity.z += (targetVel.z - velocity.z) * Math.min(1, friction * dt);

    if (flyMode) {
      if (keys['Space']) velocity.y = speed * 0.7;
      else if (keys['ShiftLeft'] || keys['KeyQ']) velocity.y = -speed * 0.7;
      else velocity.y *= 0.9;
      playerPos.x += velocity.x * dt;
      playerPos.y += velocity.y * dt;
      playerPos.z += velocity.z * dt;
      const c = clampIsland(playerPos.x, playerPos.z);
      playerPos.x = c.x;
      playerPos.z = c.z;
      const ground = sampleHeight(playerPos.x, playerPos.z) + EYE;
      playerPos.y = Math.max(ground, Math.min(18, playerPos.y));
    } else {
      playerPos.x += velocity.x * dt;
      playerPos.z += velocity.z * dt;
      const c = clampIsland(playerPos.x, playerPos.z);
      playerPos.x = c.x;
      playerPos.z = c.z;
      const ground = sampleHeight(playerPos.x, playerPos.z) + EYE;
      playerPos.y += (ground - playerPos.y) * Math.min(1, 12 * dt);
      velocity.y = 0;
    }

    // Camera bob
    const moving = wish.lengthSq() > 0.01 || velocity.lengthSq() > 0.5;
    if (!reducedMotion && !flyMode && moving) {
      bobPhase += dt * 10;
    }
    const bob = (!reducedMotion && !flyMode) ? Math.sin(bobPhase) * 0.04 : 0;

    camera.position.set(playerPos.x, playerPos.y + bob, playerPos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }

  // Compass
  const deg = ((yaw * 180) / Math.PI + 360) % 360;
  let dir = 'N';
  if (deg >= 45 && deg < 135) dir = 'W';
  else if (deg >= 135 && deg < 225) dir = 'S';
  else if (deg >= 225 && deg < 315) dir = 'E';
  compassNeedle.textContent = dir;
  compassNeedle.style.transform = `rotate(${-deg}deg)`;

  // Interact hint
  if (nearWorkbench()) {
    interactHint.textContent = 'Press C — Workbench';
    interactHint.classList.remove('hidden');
  } else {
    const h = closestHarvestable();
    if (h) {
      const label = h.userData.type === 'tree' ? 'tree' : h.userData.type === 'reed' ? 'reeds' : 'stone';
      interactHint.textContent = `Press E — harvest ${label}`;
      interactHint.classList.remove('hidden');
    } else {
      interactHint.classList.add('hidden');
    }
  }

  // Minimap
  drawMinimap();

  renderer.render(scene, camera);
}

function drawMinimap() {
  const s = 112;
  mctx.clearRect(0, 0, s, s);
  mctx.save();
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2);
  mctx.clip();
  mctx.fillStyle = '#1a2230';
  mctx.fillRect(0, 0, s, s);
  // island tint
  mctx.fillStyle = '#c47840';
  mctx.globalAlpha = 0.35;
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  mctx.fill();
  mctx.globalAlpha = 1;
  // water ring edge
  mctx.strokeStyle = '#3a7098';
  mctx.lineWidth = 6;
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2);
  mctx.stroke();
  // trees
  mctx.fillStyle = '#e8a040';
  for (const tr of trees) {
    if (!tr.visible) continue;
    const mx = s / 2 + (tr.position.x / HALF) * (s * 0.4);
    const mz = s / 2 + (tr.position.z / HALF) * (s * 0.4);
    mctx.fillRect(mx - 1, mz - 1, 2, 2);
  }
  // workbench
  {
    const mx = s / 2 + (workbench.position.x / HALF) * (s * 0.4);
    const mz = s / 2 + (workbench.position.z / HALF) * (s * 0.4);
    mctx.fillStyle = '#f0d080';
    mctx.fillRect(mx - 2, mz - 2, 4, 4);
  }
  // player
  const px = s / 2 + (playerPos.x / HALF) * (s * 0.4);
  const pz = s / 2 + (playerPos.z / HALF) * (s * 0.4);
  mctx.save();
  mctx.translate(px, pz);
  mctx.rotate(-yaw);
  mctx.fillStyle = '#fff8e8';
  mctx.beginPath();
  mctx.moveTo(0, -5);
  mctx.lineTo(4, 4);
  mctx.lineTo(0, 2);
  mctx.lineTo(-4, 4);
  mctx.closePath();
  mctx.fill();
  mctx.restore();
  mctx.restore();
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

animate();
