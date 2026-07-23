const THREE = window.THREE;
if (!THREE) {
  throw new Error('Three.js did not load.');
}

const canvas = document.querySelector('#world');
const fpsEl = document.querySelector('#fps');
const routeEl = document.querySelector('#route');
const speedEl = document.querySelector('#speed');
const cameraModeEl = document.querySelector('#camera-mode');
const hintEl = document.querySelector('#hint');
const statusEl = document.querySelector('#status');
const bootEl = document.querySelector('#boot');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('reduced-motion', reducedMotion);

const TAU = Math.PI * 2;
const clock = new THREE.Clock();
const worldObjects = {
  windows: [],
  bannerCloths: [],
  hoopLights: [],
  particles: [],
  fireflies: [],
  eyePairs: [],
  clouds: [],
  treeCanopies: [],
  water: null,
  lakeGlow: null,
  broom: null,
  rider: null
};

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07101f, reducedMotion ? 0.005 : 0.0072);
scene.background = makeSkyTexture();

const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 1600);
camera.position.set(-90, 62, 160);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, reducedMotion ? 1 : 1.15));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x081426, 1);

const loader = new THREE.TextureLoader();
const materials = createMaterials();

let paused = false;
let routeIndex = 0;
let cinematicCamera = true;
let fastFlight = false;
let routeClock = 0;
let fps = 0;
let fpsFrames = 0;
let fpsTime = 0;
let cameraLag = new THREE.Vector3(-96, 65, 154);
let lookLag = new THREE.Vector3();
let previousBroomPos = new THREE.Vector3();
let lastBroomForward = new THREE.Vector3(0, 0, -1);
let statusTimer = 0;
let renderedOnce = false;

const terrain = buildTerrain();
scene.add(terrain.mesh);
buildLighting();
buildMoon();
buildCastle();
buildLakeAndBridge();
buildStadium();
buildForest();
buildAtmosphere();
const broomRig = buildBroomRider();
scene.add(broomRig);
worldObjects.broom = broomRig;

const routeDefinitions = createRoutes();
routeEl.textContent = routeDefinitions[routeIndex].name;
speedEl.textContent = speedLabel();
cameraModeEl.textContent = cinematicCamera ? 'Cinematic' : 'Wide Chase';

setTimeout(() => {
  hintEl.style.opacity = '0.16';
}, 6000);

canvas.focus({ preventScroll: true });
window.addEventListener('resize', onResize);
window.addEventListener('keydown', onKeyDown);
renderer.setAnimationLoop(animate);

function createMaterials() {
  const stoneTexture = makeNoiseTexture('#657078', '#3d4652', 96, 1600);
  stoneTexture.wrapS = THREE.RepeatWrapping;
  stoneTexture.wrapT = THREE.RepeatWrapping;
  stoneTexture.repeat.set(6, 6);

  const grassTexture = makeNoiseTexture('#273d2b', '#445635', 128, 1400);
  grassTexture.wrapS = THREE.RepeatWrapping;
  grassTexture.wrapT = THREE.RepeatWrapping;
  grassTexture.repeat.set(18, 18);

  return {
    grass: new THREE.MeshStandardMaterial({ map: grassTexture, color: 0x5f6c45, roughness: 0.95, metalness: 0.0 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneTexture, color: 0x9aa5b5, roughness: 0.86, metalness: 0.02 }),
    darkStone: new THREE.MeshStandardMaterial({ color: 0x4b5666, roughness: 0.9, metalness: 0.0 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x263864, roughness: 0.72, metalness: 0.05 }),
    roofTrim: new THREE.MeshStandardMaterial({ color: 0x7d8dab, roughness: 0.6, metalness: 0.05 }),
    window: new THREE.MeshStandardMaterial({
      color: 0xffd783,
      emissive: 0xffa93e,
      emissiveIntensity: 1.7,
      roughness: 0.42
    }),
    courtyard: new THREE.MeshStandardMaterial({ color: 0x4e5660, roughness: 0.94 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x4d2f1d, roughness: 0.82 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x231915, roughness: 1.0 }),
    forestLeaf: new THREE.MeshStandardMaterial({ color: 0x07140f, roughness: 0.96 }),
    forestLeafAlt: new THREE.MeshStandardMaterial({ color: 0x0f2118, roughness: 0.98 }),
    bannerGold: new THREE.MeshStandardMaterial({ color: 0xe4b246, roughness: 0.72, side: THREE.DoubleSide }),
    bannerScarlet: new THREE.MeshStandardMaterial({ color: 0x8e2430, roughness: 0.72, side: THREE.DoubleSide }),
    bannerBlue: new THREE.MeshStandardMaterial({ color: 0x234f86, roughness: 0.72, side: THREE.DoubleSide }),
    bannerGreen: new THREE.MeshStandardMaterial({ color: 0x255d3c, roughness: 0.72, side: THREE.DoubleSide }),
    hoop: new THREE.MeshStandardMaterial({ color: 0xd7c27d, roughness: 0.32, metalness: 0.52 }),
    pitch: new THREE.MeshStandardMaterial({ color: 0x314428, roughness: 0.95 }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x122b42,
      roughness: 0.2,
      metalness: 0.0,
      transmission: 0.0,
      transparent: true,
      opacity: 0.82,
      clearcoat: 0.9,
      clearcoatRoughness: 0.16
    }),
    cloak: new THREE.MeshStandardMaterial({ color: 0x161520, roughness: 0.78 }),
    scarf: new THREE.MeshStandardMaterial({ color: 0xb9222a, roughness: 0.7 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xc58a61, roughness: 0.67 }),
    particle: new THREE.MeshBasicMaterial({ color: 0xffd978, transparent: true, opacity: 0.85, depthWrite: false }),
    eye: new THREE.MeshBasicMaterial({ color: 0xff4e33, transparent: true, opacity: 0.85, depthWrite: false })
  };
}

function makeSkyTexture() {
  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = 32;
  textureCanvas.height = 512;
  const ctx = textureCanvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, textureCanvas.height);
  gradient.addColorStop(0, '#03040c');
  gradient.addColorStop(0.34, '#0d1930');
  gradient.addColorStop(0.68, '#20304d');
  gradient.addColorStop(1, '#10243b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, textureCanvas.width, textureCanvas.height);
  for (let i = 0; i < 110; i += 1) {
    const y = Math.random() * textureCanvas.height * 0.58;
    const alpha = 0.35 + Math.random() * 0.5;
    ctx.fillStyle = `rgba(255,255,235,${alpha})`;
    ctx.fillRect(Math.random() * textureCanvas.width, y, 1, 1);
  }
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeNoiseTexture(base, fleck, size, dots) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < dots; i += 1) {
    const a = 0.05 + Math.random() * 0.22;
    ctx.fillStyle = hexToRgba(fleck, a);
    const r = 0.5 + Math.random() * 2.6;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, r, 0, TAU);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function hexToRgba(hex, alpha) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function groundHeight(x, z) {
  const lakeBasin = Math.exp(-((x + 64) ** 2 / 4200 + (z + 96) ** 2 / 1800)) * 7.2;
  const castlePlateau = Math.exp(-((x - 3) ** 2 / 4000 + (z - 4) ** 2 / 2900)) * 3.8;
  const stadiumPlateau = Math.exp(-((x - 130) ** 2 / 3800 + (z + 34) ** 2 / 2500)) * 2.6;
  const hills =
    Math.sin(x * 0.022) * 3.2 +
    Math.cos(z * 0.027) * 2.6 +
    Math.sin((x + z) * 0.016) * 2.0 +
    Math.cos(Math.hypot(x + 50, z - 42) * 0.03) * 2.0;
  return hills + castlePlateau + stadiumPlateau - lakeBasin - 2;
}

function buildTerrain() {
  const geometry = new THREE.PlaneGeometry(560, 560, 92, 92);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const y = groundHeight(x, z);
    position.setY(i, y);
    const forestBias = x < -104 || z > 98 ? 0.35 : 0;
    color.setHSL(0.28, 0.24 + forestBias, THREE.MathUtils.clamp(0.28 + y * 0.012 - forestBias * 0.3, 0.12, 0.48));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    map: materials.grass.map,
    vertexColors: true,
    roughness: 0.96
  }));
  mesh.receiveShadow = true;
  return { mesh };
}

function buildLighting() {
  scene.add(new THREE.HemisphereLight(0xb7c7ff, 0x1a2117, 2.05));

  const moon = new THREE.DirectionalLight(0xd8e5ff, 4.8);
  moon.position.set(-150, 210, 90);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -190;
  moon.shadow.camera.right = 190;
  moon.shadow.camera.top = 190;
  moon.shadow.camera.bottom = -190;
  moon.shadow.camera.near = 30;
  moon.shadow.camera.far = 460;
  scene.add(moon);

  const warm = new THREE.PointLight(0xffbd70, 3.2, 170, 1.8);
  warm.position.set(-8, 35, 28);
  scene.add(warm);

  const stadiumGlow = new THREE.PointLight(0xf2d489, 2.4, 180, 2);
  stadiumGlow.position.set(130, 42, -35);
  scene.add(stadiumGlow);

  const forestMoon = new THREE.SpotLight(0xbac9ff, reducedMotion ? 1.1 : 1.8, 230, 0.42, 0.8, 1.7);
  forestMoon.position.set(-178, 130, 80);
  forestMoon.target.position.set(-164, 6, 118);
  scene.add(forestMoon, forestMoon.target);
}

function buildMoon() {
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(18, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0xdfe9ff })
  );
  moon.position.set(-230, 180, -220);
  scene.add(moon);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(28, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.14, depthWrite: false })
  );
  glow.position.copy(moon.position);
  scene.add(glow);
}

function buildCastle() {
  const castle = new THREE.Group();
  castle.position.set(0, groundHeight(0, 0) + 0.3, 0);
  scene.add(castle);

  addCourtyard(castle);
  addKeep(castle, -12, 0, 0, 34, 52, 46);
  addKeep(castle, 28, 0, 10, 30, 43, 36);
  addKeep(castle, -50, 0, 18, 26, 36, 30);
  addKeep(castle, 3, 0, -42, 42, 38, 24);
  addCoveredBridge(castle, -30, 18, -8, 70, 14);

  addTower(castle, -43, 0, -35, 10, 86, 1.1);
  addTower(castle, 40, 0, -28, 9, 68, 0.7);
  addTower(castle, -48, 0, 46, 9, 72, 0.8);
  addTower(castle, 54, 0, 36, 11, 58, 0.35);
  addTower(castle, 4, 0, 56, 8, 48, 0.0);
  addTower(castle, 18, 0, -65, 7, 56, 0.4);

  addSpire(castle, -9, 56, 7, 7, 32);
  addSpire(castle, 26, 46, 8, 5, 23);
  addSpire(castle, -49, 38, 18, 4.8, 20);
  addSpire(castle, 3, 40, -42, 5.5, 24);
  addBattlements(castle, -12, 53, 0, 35, 48);
  addBattlements(castle, 28, 44, 10, 31, 38);
  addBattlements(castle, 3, 39, -42, 43, 26);
  addCastleWindows(castle);
}

function addCourtyard(parent) {
  const court = new THREE.Mesh(new THREE.CylinderGeometry(45, 51, 1.2, 9), materials.courtyard);
  court.position.set(0, 0.3, 18);
  court.scale.z = 0.76;
  court.receiveShadow = true;
  parent.add(court);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(39, 1.1, 8, 80), materials.darkStone);
  ring.position.set(0, 1.05, 18);
  ring.rotation.x = Math.PI / 2;
  ring.scale.y = 0.72;
  ring.receiveShadow = true;
  parent.add(ring);
}

function addKeep(parent, x, y, z, w, h, d) {
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials.stone);
  body.position.set(x, y + h / 2, z);
  body.castShadow = true;
  body.receiveShadow = true;
  parent.add(body);

  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, Math.max(w, d) * 0.56, h * 0.24, 4), materials.roof);
  roof.position.set(x, y + h + h * 0.12, z);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = d / Math.max(w, d);
  roof.castShadow = true;
  parent.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(Math.min(12, w * 0.34), h * 0.24, 0.8), materials.darkStone);
  door.position.set(x, y + h * 0.12, z + d / 2 + 0.45);
  parent.add(door);
}

function addTower(parent, x, y, z, radius, height, roofTilt) {
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, height, 16), materials.stone);
  tower.position.set(x, y + height / 2, z);
  tower.castShadow = true;
  tower.receiveShadow = true;
  parent.add(tower);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.18, radius * 1.28, 4.5, 16), materials.darkStone);
  cap.position.set(x, y + height + 1.2, z);
  cap.castShadow = true;
  parent.add(cap);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.45, radius * 2.7, 18), materials.roof);
  roof.position.set(x, y + height + radius * 1.45 + 3, z);
  roof.rotation.z = roofTilt * 0.08;
  roof.castShadow = true;
  parent.add(roof);

  for (let a = 0; a < TAU; a += TAU / 9) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(2, 4.5, 1.8), materials.darkStone);
    merlon.position.set(x + Math.cos(a) * radius * 1.12, y + height + 4.3, z + Math.sin(a) * radius * 1.12);
    merlon.rotation.y = -a;
    merlon.castShadow = true;
    parent.add(merlon);
  }

  for (let floor = 0; floor < Math.floor(height / 14); floor += 1) {
    for (let a = 0; a < TAU; a += TAU / 4) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.5, 0.35), materials.window);
      win.position.set(x + Math.cos(a) * (radius + 0.18), y + 9 + floor * 12, z + Math.sin(a) * (radius + 0.18));
      win.rotation.y = -a + Math.PI / 2;
      parent.add(win);
      worldObjects.windows.push(win);
    }
  }
}

function addSpire(parent, x, y, z, radius, height) {
  const spire = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 12), materials.roofTrim);
  spire.position.set(x, y + height / 2, z);
  spire.castShadow = true;
  parent.add(spire);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.28, 10, 8), materials.hoop);
  finial.position.set(x, y + height + radius * 0.22, z);
  parent.add(finial);
}

function addCoveredBridge(parent, x, z, angle, length, y) {
  const bridge = new THREE.Group();
  bridge.position.set(x, y, z);
  bridge.rotation.y = angle;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 5, 8), materials.stone);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridge.add(deck);

  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, 7, 9, 4), materials.roof);
  roof.position.y = 6.5;
  roof.rotation.y = Math.PI / 4;
  roof.scale.x = length / 14;
  roof.castShadow = true;
  bridge.add(roof);

  for (let i = -length / 2 + 7; i <= length / 2 - 7; i += 14) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4, 0.5, 8, 18, Math.PI), materials.darkStone);
    arch.position.set(i, -3.4, 4.3);
    arch.rotation.z = Math.PI;
    arch.castShadow = true;
    bridge.add(arch);
  }

  parent.add(bridge);
}

function addBattlements(parent, x, y, z, w, d) {
  const step = 8;
  for (let ix = -w / 2; ix <= w / 2; ix += step) {
    for (const zz of [-d / 2, d / 2]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4, 2.6), materials.darkStone);
      block.position.set(x + ix, y + 2, z + zz);
      block.castShadow = true;
      parent.add(block);
    }
  }
  for (let iz = -d / 2; iz <= d / 2; iz += step) {
    for (const xx of [-w / 2, w / 2]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4, 3.2), materials.darkStone);
      block.position.set(x + xx, y + 2, z + iz);
      block.castShadow = true;
      parent.add(block);
    }
  }
}

function addCastleWindows(parent) {
  const faceWindows = [
    { x: -12, z: 23.3, w: 34, floors: 4, y0: 13 },
    { x: 28, z: 28.3, w: 28, floors: 3, y0: 12 },
    { x: -50, z: 33.3, w: 22, floors: 3, y0: 11 },
    { x: 3, z: -29.5, w: 38, floors: 3, y0: 11, back: true }
  ];
  for (const row of faceWindows) {
    for (let floor = 0; floor < row.floors; floor += 1) {
      for (let ix = -row.w / 2 + 6; ix <= row.w / 2 - 5; ix += 9) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.2, 0.42), materials.window);
        win.position.set(row.x + ix, row.y0 + floor * 11, row.z);
        if (row.back) win.rotation.y = Math.PI;
        parent.add(win);
        worldObjects.windows.push(win);
      }
    }
  }
}

function buildLakeAndBridge() {
  const lake = new THREE.Group();
  lake.position.set(-70, -8.0, -105);
  scene.add(lake);

  const water = new THREE.Mesh(new THREE.CircleGeometry(72, 96), materials.water);
  water.rotation.x = -Math.PI / 2;
  water.scale.set(1.32, 0.66, 1);
  water.receiveShadow = true;
  lake.add(water);
  worldObjects.water = water;

  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(64, 96),
    new THREE.MeshBasicMaterial({ color: 0xbdd5ff, transparent: true, opacity: 0.08, depthWrite: false })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;
  glow.scale.set(1.3, 0.6, 1);
  lake.add(glow);
  worldObjects.lakeGlow = glow;

  const bridge = new THREE.Group();
  bridge.position.set(-47, groundHeight(-47, -70) + 9, -70);
  bridge.rotation.y = -0.45;
  scene.add(bridge);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(100, 4, 9), materials.stone);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridge.add(deck);

  for (let i = -42; i <= 42; i += 21) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(10, 1.2, 10, 30, Math.PI), materials.darkStone);
    arch.position.set(i, -7.5, 4.9);
    arch.rotation.z = Math.PI;
    arch.castShadow = true;
    bridge.add(arch);

    const pier = new THREE.Mesh(new THREE.BoxGeometry(4, 17, 8), materials.stone);
    pier.position.set(i + 10.5, -7, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    bridge.add(pier);
  }

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(102, 2.2, 1.2), materials.darkStone);
    rail.position.set(0, 3.2, side * 5.1);
    rail.castShadow = true;
    bridge.add(rail);
  }
}

function buildStadium() {
  const stadium = new THREE.Group();
  stadium.position.set(132, groundHeight(132, -36) + 1.0, -36);
  scene.add(stadium);

  const pitch = new THREE.Mesh(new THREE.CylinderGeometry(42, 46, 1.2, 64), materials.pitch);
  pitch.scale.z = 1.58;
  pitch.position.y = 0.2;
  pitch.receiveShadow = true;
  stadium.add(pitch);

  const ringLow = new THREE.Mesh(new THREE.TorusGeometry(55, 4.2, 10, 96), materials.darkStone);
  ringLow.position.y = 7;
  ringLow.rotation.x = Math.PI / 2;
  ringLow.scale.y = 1.48;
  ringLow.castShadow = true;
  stadium.add(ringLow);

  const ringHigh = new THREE.Mesh(new THREE.TorusGeometry(62, 3.2, 10, 96), materials.stone);
  ringHigh.position.y = 24;
  ringHigh.rotation.x = Math.PI / 2;
  ringHigh.scale.y = 1.48;
  ringHigh.castShadow = true;
  stadium.add(ringHigh);

  const bannerMats = [materials.bannerScarlet, materials.bannerGold, materials.bannerBlue, materials.bannerGreen];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    const x = Math.cos(a) * 66;
    const z = Math.sin(a) * 98;
    const towerHeight = i % 4 === 0 ? 46 : 36;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, towerHeight, 8), i % 2 ? materials.stone : materials.darkStone);
    tower.position.set(x, towerHeight / 2, z);
    tower.castShadow = true;
    tower.receiveShadow = true;
    stadium.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(6.8, 12, 8), materials.roof);
    cap.position.set(x, towerHeight + 6, z);
    cap.castShadow = true;
    stadium.add(cap);

    const banner = new THREE.Mesh(new THREE.PlaneGeometry(8, 18, 3, 8), bannerMats[i % bannerMats.length]);
    banner.position.set(Math.cos(a) * 57, 23, Math.sin(a) * 84);
    banner.rotation.y = -a + Math.PI / 2;
    banner.userData.phase = i * 0.7;
    stadium.add(banner);
    worldObjects.bannerCloths.push(banner);
  }

  for (const side of [-1, 1]) {
    for (const offset of [-13, 0, 13]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 27 + Math.abs(offset) * 0.4, 10), materials.hoop);
      post.position.set(side * 27, 14, offset);
      post.castShadow = true;
      stadium.add(post);

      const hoop = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.55, 10, 36), materials.hoop);
      hoop.position.set(side * 27, 29 + Math.abs(offset) * 0.16, offset);
      hoop.rotation.y = Math.PI / 2;
      hoop.castShadow = true;
      stadium.add(hoop);

      const light = new THREE.PointLight(0xffd06a, 0.55, 26, 1.8);
      light.position.copy(hoop.position);
      stadium.add(light);
      worldObjects.hoopLights.push(light);
    }
  }

  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xdfd6a1, transparent: true, opacity: 0.38, side: THREE.DoubleSide });
  for (const z of [-42, 0, 42]) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(72, 1.4), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, 1, z);
    stadium.add(stripe);
  }
}

function buildForest() {
  const forest = new THREE.Group();
  scene.add(forest);
  const treeCount = reducedMotion ? 64 : 106;
  const safeCuts = [
    new THREE.Vector3(-142, 0, 112),
    new THREE.Vector3(-169, 0, 134),
    new THREE.Vector3(-137, 0, 159),
    new THREE.Vector3(-102, 0, 138)
  ];

  for (let i = 0; i < treeCount; i += 1) {
    const x = -210 + Math.random() * 150;
    const z = 76 + Math.random() * 128;
    if (safeCuts.some((p) => Math.hypot(x - p.x, z - p.z) < 15)) continue;
    const y = groundHeight(x, z);
    const tree = makeDarkTree(18 + Math.random() * 28, 2.0 + Math.random() * 2.2, i);
    tree.position.set(x, y, z);
    tree.rotation.y = Math.random() * TAU;
    forest.add(tree);
  }

  const fogBank = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 88, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0x93a1c7, transparent: true, opacity: reducedMotion ? 0.06 : 0.11, depthWrite: false, side: THREE.DoubleSide })
  );
  fogBank.position.set(-150, 7.5, 132);
  fogBank.rotation.x = -Math.PI / 2;
  forest.add(fogBank);

  const eyeGeometry = new THREE.SphereGeometry(0.75, 8, 6);
  for (let i = 0; i < 18; i += 1) {
    const pair = new THREE.Group();
    const x = -208 + Math.random() * 112;
    const z = 98 + Math.random() * 100;
    const y = groundHeight(x, z) + 5 + Math.random() * 12;
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeometry, materials.eye);
      eye.position.x = side * 1.2;
      pair.add(eye);
    }
    pair.position.set(x, y, z);
    pair.lookAt(-140, y, 122);
    pair.userData.phase = Math.random() * TAU;
    forest.add(pair);
    worldObjects.eyePairs.push(pair);
  }
}

function makeDarkTree(height, spread, index) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.8, height, 6), materials.bark);
  trunk.position.y = height / 2;
  trunk.rotation.x = (Math.random() - 0.5) * 0.12;
  trunk.rotation.z = (Math.random() - 0.5) * 0.12;
  trunk.castShadow = true;
  tree.add(trunk);

  for (let i = 0; i < 4; i += 1) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, spread * 7, 5), materials.bark);
    branch.position.y = height * (0.42 + i * 0.11);
    branch.rotation.z = 1.0 + Math.random() * 0.55;
    branch.rotation.y = Math.random() * TAU;
    branch.castShadow = true;
    tree.add(branch);
  }

  const canopyCount = 2 + (index % 3);
  for (let i = 0; i < canopyCount; i += 1) {
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(spread * (4.2 - i * 0.45), height * 0.5, 7),
      i % 2 ? materials.forestLeaf : materials.forestLeafAlt
    );
    canopy.position.y = height * (0.68 + i * 0.11);
    canopy.rotation.y = Math.random() * TAU;
    canopy.castShadow = true;
    tree.add(canopy);
    worldObjects.treeCanopies.push(canopy);
  }
  return tree;
}

function buildAtmosphere() {
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0x9fb0cf, transparent: true, opacity: reducedMotion ? 0.05 : 0.08, depthWrite: false });
  for (let i = 0; i < 18; i += 1) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(10 + Math.random() * 18, 12, 8), cloudMat.clone());
    cloud.position.set(-220 + Math.random() * 470, 74 + Math.random() * 65, -210 + Math.random() * 420);
    cloud.scale.set(2.4 + Math.random() * 3.2, 0.22 + Math.random() * 0.18, 0.9 + Math.random() * 1.4);
    cloud.userData.drift = 0.8 + Math.random() * 1.8;
    scene.add(cloud);
    worldObjects.clouds.push(cloud);
  }

  const count = reducedMotion ? 64 : 140;
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    positions.push(-210 + Math.random() * 360, 6 + Math.random() * 80, -160 + Math.random() * 360);
    color.setHSL(0.12 + Math.random() * 0.08, 0.9, 0.68);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const fireflies = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 1.5,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  }));
  scene.add(fireflies);
  worldObjects.fireflies.push(fireflies);

  const sparkleGeo = new THREE.SphereGeometry(0.34, 8, 6);
  const sparkleCount = reducedMotion ? 14 : 32;
  for (let i = 0; i < sparkleCount; i += 1) {
    const spark = new THREE.Mesh(sparkleGeo, materials.particle.clone());
    spark.position.set(-190 + Math.random() * 110, 8 + Math.random() * 42, 78 + Math.random() * 112);
    spark.userData.base = spark.position.clone();
    spark.userData.phase = Math.random() * TAU;
    scene.add(spark);
    worldObjects.particles.push(spark);
  }
}

function buildBroomRider() {
  const rig = new THREE.Group();
  const broom = new THREE.Group();
  broom.rotation.y = Math.PI / 2;
  rig.add(broom);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 13, 10), materials.wood);
  handle.rotation.z = Math.PI / 2;
  handle.castShadow = true;
  broom.add(handle);

  const tail = new THREE.Group();
  tail.position.x = -6.6;
  for (let i = 0; i < 18; i += 1) {
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, 5.2, 5), materials.wood);
    twig.position.set(-0.6 - Math.random() * 0.8, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.2);
    twig.rotation.z = Math.PI / 2 + (Math.random() - 0.5) * 0.35;
    twig.rotation.y = (Math.random() - 0.5) * 0.4;
    twig.castShadow = true;
    tail.add(twig);
  }
  broom.add(tail);

  const rider = new THREE.Group();
  rider.position.set(0.2, 1.8, 0);
  rider.rotation.z = -0.18;
  rig.add(rider);
  worldObjects.rider = rider;

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.05, 2.2, 6, 12), materials.cloak);
  body.scale.set(0.85, 1.0, 0.55);
  body.rotation.x = Math.PI / 2.4;
  body.position.set(0, 0.25, 0);
  body.castShadow = true;
  rider.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), materials.skin);
  head.position.set(1.28, 1.22, 0);
  head.castShadow = true;
  rider.add(head);

  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.55, 12), materials.roof);
  hat.position.set(1.18, 2.22, 0);
  hat.rotation.z = -0.16;
  hat.castShadow = true;
  rider.add(hat);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.12, 16), materials.roof);
  brim.position.set(1.2, 1.58, 0);
  brim.rotation.z = -0.16;
  brim.castShadow = true;
  rider.add(brim);

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.34), materials.scarf);
  scarf.position.set(-0.35, 1.05, -0.25);
  scarf.rotation.z = -0.28;
  rider.add(scarf);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.8, 8), materials.cloak);
    arm.position.set(0.75, 0.8, side * 0.78);
    arm.rotation.x = side * 0.7;
    arm.rotation.z = Math.PI / 2.9;
    arm.castShadow = true;
    rider.add(arm);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.1, 8), materials.cloak);
    leg.position.set(-0.6, -0.5, side * 0.45);
    leg.rotation.x = side * 0.35;
    leg.rotation.z = Math.PI / 2.2;
    leg.castShadow = true;
    rider.add(leg);
  }

  const trailMat = new THREE.MeshBasicMaterial({ color: 0xffd36c, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 9, 1, 8), trailMat);
  trail.position.set(-5.8, 0.15, 0);
  trail.rotation.y = Math.PI / 2;
  trail.userData.isTrail = true;
  rig.add(trail);

  return rig;
}

function createRoutes() {
  return [
    makeRoute('Castle Arrival', 31, [
      [-178, 96, -160], [-124, 78, -106], [-78, 55, -62], [-43, 31, -26],
      [-18, 57, 31], [-53, 80, 38], [-61, 48, -28], [-18, 31, -72],
      [35, 42, -53], [58, 70, 14], [10, 76, 70], [-50, 58, 48], [-178, 96, -160]
    ]),
    makeRoute('Castle Close Pass', 23, [
      [-80, 28, 58], [-34, 18, 46], [3, 15, 32], [38, 20, 30],
      [63, 33, -12], [37, 26, -48], [4, 17, -58], [-33, 23, -36],
      [-54, 31, 18], [-80, 28, 58]
    ]),
    makeRoute('Stadium Run', 24, [
      [52, 32, -38], [92, 24, -40], [111, 30, -68], [132, 30, -36],
      [157, 29, -7], [183, 42, -36], [152, 66, -78], [118, 76, -68],
      [97, 54, -24], [122, 31, 16], [160, 34, -5], [188, 78, -36],
      [132, 88, -96], [52, 32, -38]
    ]),
    makeRoute('Lake and Bridge', 22, [
      [34, 33, -42], [-8, 31, -68], [-45, 16, -96], [-74, 13, -119],
      [-110, 15, -118], [-135, 25, -85], [-96, 18, -62], [-43, 20, -70],
      [16, 42, -39], [34, 33, -42]
    ]),
    makeRoute('Scary Forest', 25, [
      [-96, 31, 62], [-124, 22, 95], [-150, 16, 118], [-176, 20, 134],
      [-154, 18, 156], [-121, 20, 143], [-93, 27, 110], [-112, 42, 72],
      [-155, 45, 90], [-184, 32, 124], [-96, 31, 62]
    ]),
    makeRoute('Final Hero Shot', 34, [
      [-168, 82, 156], [-82, 105, 122], [14, 112, 94], [118, 106, 34],
      [198, 91, -54], [116, 122, -152], [-18, 132, -172], [-138, 112, -118],
      [-222, 92, -34], [-196, 92, -192]
    ])
  ];
}

function makeRoute(name, duration, points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.45);
  const samples = [];
  for (let i = 0; i < 180; i += 1) {
    samples.push(curve.getPoint(i / 180));
  }
  return { name, duration, curve, samples };
}

function sampleRoute(route, t) {
  const point = route.curve.getPointAt(t);
  const ahead = route.curve.getPointAt((t + 0.008) % 1);
  const behind = route.curve.getPointAt((t + 0.992) % 1);
  const tangent = ahead.clone().sub(behind).normalize();
  return { point, tangent, ahead };
}

function onKeyDown(event) {
  const key = event.key.toLowerCase();
  if (key === ' ' || key === 'spacebar') {
    event.preventDefault();
    paused = !paused;
    announce(paused ? 'Auto-flight paused' : 'Auto-flight resumed');
  }
  if (key === 'arrowright') {
    event.preventDefault();
    setRoute(routeIndex + 1);
  }
  if (key === 'arrowleft') {
    event.preventDefault();
    setRoute(routeIndex - 1);
  }
  if (key === 'm') {
    cinematicCamera = !cinematicCamera;
    cameraModeEl.textContent = cinematicCamera ? 'Cinematic' : 'Wide Chase';
    announce(cinematicCamera ? 'Cinematic camera' : 'Wide chase camera');
  }
  if (key === 'f') {
    fastFlight = !fastFlight;
    speedEl.textContent = speedLabel();
    announce(fastFlight ? 'Faster flight' : 'Tour speed');
  }
}

function setRoute(next) {
  routeIndex = (next + routeDefinitions.length) % routeDefinitions.length;
  routeClock = 0;
  const route = routeDefinitions[routeIndex];
  const start = sampleRoute(route, 0);
  cameraLag.copy(start.point).add(new THREE.Vector3(0, 10, 22));
  routeEl.textContent = route.name;
  announce(route.name);
}

function speedLabel() {
  const base = reducedMotion ? 0.75 : 1.0;
  return `${(base * (fastFlight ? 1.72 : 1)).toFixed(1)}x`;
}

function announce(text) {
  statusEl.textContent = text;
  statusEl.style.opacity = '1';
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusEl.style.opacity = '0';
  }, 1200);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

function animate(now) {
  const dt = Math.min(clock.getDelta(), 0.05);
  const route = routeDefinitions[routeIndex];
  if (!paused) {
    const speed = (fastFlight ? 1.72 : 1.0) * (reducedMotion ? 0.75 : 1.0);
    routeClock += dt * speed;
    if (routeClock >= route.duration) {
      routeClock %= route.duration;
      if (routeIndex === routeDefinitions.length - 1) setRoute(0);
    }
  }

  const routeT = (routeClock / route.duration) % 1;
  const sample = sampleRoute(route, routeT);
  updateBroom(sample, dt, now * 0.001);
  updateCamera(sample, routeT, dt, now * 0.001);
  updateWorld(dt, now * 0.001);
  updateHud(dt);

  renderer.render(scene, camera);
  if (!renderedOnce) {
    renderedOnce = true;
    window.__broomBooted = true;
    if (bootEl) bootEl.className = 'is-hidden';
  }
}

function updateBroom(sample, dt, time) {
  const pos = sample.point;
  const forward = sample.tangent.clone().normalize();
  const velocity = pos.clone().sub(previousBroomPos);
  const speed = velocity.length() / Math.max(dt, 0.001);
  previousBroomPos.copy(pos);

  const turn = forward.clone().cross(lastBroomForward).y;
  lastBroomForward.lerp(forward, Math.min(1, dt * 7)).normalize();

  const up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4().lookAt(new THREE.Vector3(), forward, up);
  const targetQuat = new THREE.Quaternion().setFromRotationMatrix(matrix);
  const climb = THREE.MathUtils.clamp(forward.y, -0.8, 0.8);
  const bank = THREE.MathUtils.clamp(turn * -9 + Math.sin(time * 2.4) * 0.08, -0.86, 0.86);
  const bankQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(climb * 0.25, Math.PI, bank, 'XYZ'));
  targetQuat.multiply(bankQuat);

  broomRig.position.copy(pos);
  broomRig.quaternion.slerp(targetQuat, Math.min(1, dt * 5.8));
  broomRig.scale.setScalar(1.15 + Math.sin(time * 9) * 0.015);

  if (worldObjects.rider) {
    worldObjects.rider.rotation.x = Math.sin(time * 6) * 0.035 + THREE.MathUtils.clamp(speed * 0.0008, 0, 0.1);
    worldObjects.rider.rotation.z = -0.18 + bank * 0.18;
  }
}

function updateCamera(sample, routeT, dt, time) {
  const forward = sample.tangent.clone().normalize();
  const side = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const height = cinematicCamera ? 8.5 + Math.sin(routeT * TAU * 2) * 2.4 : 19;
  const distance = cinematicCamera ? 28 + Math.sin(routeT * TAU * 3.0) * 5.5 : 58;
  const sideOffset = cinematicCamera ? Math.sin(routeT * TAU * 1.35) * 8.5 : 16;
  const shake = reducedMotion ? 0 : Math.sin(time * 18) * 0.36 + Math.sin(time * 9.7) * 0.22;

  const desired = sample.point.clone()
    .addScaledVector(forward, -distance)
    .addScaledVector(side, sideOffset)
    .add(new THREE.Vector3(0, height + shake, 0));
  cameraLag.lerp(desired, cinematicCamera ? 1 - Math.pow(0.02, dt) : 1 - Math.pow(0.06, dt));

  const routeName = routeDefinitions[routeIndex].name;
  const openingLookAhead = routeName === 'Castle Arrival' && routeT < 0.18 ? 72 : 0;
  const lookTarget = sample.point.clone()
    .addScaledVector(forward, cinematicCamera ? 26 + openingLookAhead : 38)
    .add(new THREE.Vector3(0, cinematicCamera ? 3.2 : 6.5, 0));
  lookLag.lerp(lookTarget, 1 - Math.pow(0.018, dt));

  camera.position.copy(cameraLag);
  camera.lookAt(lookLag);
  camera.fov = cinematicCamera ? 66 + Math.sin(routeT * TAU) * 2.5 : 58;
  camera.updateProjectionMatrix();
}

function updateWorld(dt, time) {
  for (let i = 0; i < worldObjects.windows.length; i += 1) {
    const win = worldObjects.windows[i];
    win.material.emissiveIntensity = 1.25 + Math.sin(time * 1.7 + i * 0.71) * 0.34;
  }

  if (worldObjects.water) {
    worldObjects.water.position.y = Math.sin(time * 0.8) * 0.16;
    worldObjects.water.rotation.z += dt * 0.025;
  }
  if (worldObjects.lakeGlow) {
    worldObjects.lakeGlow.material.opacity = reducedMotion ? 0.06 : 0.07 + Math.sin(time * 1.5) * 0.025;
  }

  for (const banner of worldObjects.bannerCloths) {
    banner.rotation.z = Math.sin(time * 2.4 + banner.userData.phase) * (reducedMotion ? 0.025 : 0.07);
    const pos = banner.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      pos.setZ(i, Math.sin(time * 3.2 + y * 0.35 + banner.userData.phase) * (reducedMotion ? 0.08 : 0.32));
    }
    pos.needsUpdate = true;
  }

  for (let i = 0; i < worldObjects.hoopLights.length; i += 1) {
    worldObjects.hoopLights[i].intensity = 0.5 + Math.sin(time * 3 + i) * 0.16;
  }

  for (const spark of worldObjects.particles) {
    const base = spark.userData.base;
    const phase = spark.userData.phase;
    spark.position.set(
      base.x + Math.sin(time * 1.3 + phase) * 2.4,
      base.y + Math.sin(time * 2.1 + phase) * 1.5,
      base.z + Math.cos(time * 1.6 + phase) * 2.0
    );
    spark.material.opacity = 0.32 + Math.abs(Math.sin(time * 2.6 + phase)) * 0.58;
  }

  for (const pair of worldObjects.eyePairs) {
    pair.children.forEach((eye) => {
      eye.material.opacity = 0.15 + Math.abs(Math.sin(time * 1.7 + pair.userData.phase)) * 0.72;
    });
  }

  for (const cloud of worldObjects.clouds) {
    cloud.position.x += dt * cloud.userData.drift * (reducedMotion ? 0.18 : 0.7);
    if (cloud.position.x > 270) cloud.position.x = -250;
  }

  if (worldObjects.fireflies[0] && !reducedMotion) {
    worldObjects.fireflies[0].rotation.y += dt * 0.018;
    worldObjects.fireflies[0].rotation.x = Math.sin(time * 0.16) * 0.04;
  }
}

function updateHud(dt) {
  fpsFrames += 1;
  fpsTime += dt;
  if (fpsTime >= 0.5) {
    fps = Math.round(fpsFrames / fpsTime);
    fpsFrames = 0;
    fpsTime = 0;
    fpsEl.textContent = String(fps);
  }
}
