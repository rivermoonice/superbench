/* Hogwarts Broom Flight Simulator · Opus 4.8 · procedural Three.js benchmark */
const canvas = document.getElementById('flight-canvas');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a1025, 0.0065);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const clock = new THREE.Clock();
const world = new THREE.Group();
scene.add(world);
const assets = { trees: [], windows: [], particles: [], banners: [], hoops: [], eyes: [], sparkleList: [], bannerAnim: [] };

/* ── Material helpers ─────────────────────────────────────── */
const mat = (color, roughness = .7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const stone    = mat(0x5c6681, .92);
const stoneDk  = mat(0x303950, 1);
const slate    = mat(0x3d4d72, .88);
const warm     = mat(0xffb956, .35, .15); warm.emissive = new THREE.Color(0xb95f19); warm.emissiveIntensity = 1.7;
const moonMat  = mat(0xf4f0d1, .45); moonMat.emissive = new THREE.Color(0xbfc3a2); moonMat.emissiveIntensity = 1.4;
const blueM    = mat(0x213b9a, .73);
const robeM    = mat(0x183277, .95);
const redM     = mat(0x8c2039, .65);
const goldM    = mat(0xdca846, .34, .35);
const woodM    = mat(0x6b351e, .75);
const leafM    = mat(0x102d38, .98);
const grassM   = mat(0x1a3020, .92);
const towerCap = mat(0x293b6f, .82);
const eyeRed   = mat(0xf03c36, .25); eyeRed.emissive = new THREE.Color(0xff160f); eyeRed.emissiveIntensity = 4;

/* ── Primitive helpers ─────────────────────────────────────── */
function mesh(geo, m, x=0, y=0, z=0, parent=world) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function group(x=0, y=0, z=0, parent=world) {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function cylinder(r1, r2, h, m, x, y, z, rad=10, parent=world) {
  return mesh(new THREE.CylinderGeometry(r1, r2, h, rad), m, x, y, z, parent);
}
function box(w, h, d, m, x, y, z, parent=world) {
  return mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
}
function cone(r, h, m, x, y, z, parent=world) {
  return mesh(new THREE.ConeGeometry(r, h, 8), m, x, y, z, parent);
}

/* ── SKY ──────────────────────────────────────────────────── */
function createSky() {
  const starsGeo = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < 1100; i++) {
    const r = 260 + Math.random() * 220;
    const a = Math.random() * Math.PI * 2;
    const y = 35 + Math.random() * 170;
    positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const starsMat = new THREE.PointsMaterial({ color: 0xb8caff, size: .6, transparent: true, opacity: .82 });
  const stars = new THREE.Points(starsGeo, starsMat);
  scene.add(stars);
  assets.stars = stars;

  const moon = mesh(new THREE.SphereGeometry(13, 32, 32), moonMat, -92, 105, -150, scene);
  const haloMat = new THREE.SpriteMaterial({ color: 0xdce1b5, transparent: true, opacity: .14, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(60, 60, 1);
  halo.position.copy(moon.position);
  scene.add(halo);

  // Secondary moon for depth
  const moon2 = mesh(new THREE.SphereGeometry(6, 16, 16), moonMat, 80, 88, -130, scene);
  const halo2Mat = new THREE.SpriteMaterial({ color: 0xdce1b5, transparent: true, opacity: .08, blending: THREE.AdditiveBlending });
  const halo2 = new THREE.Sprite(halo2Mat);
  halo2.scale.set(30, 30, 1);
  halo2.position.copy(moon2.position);
  scene.add(halo2);
}

/* ── TERRAIN ──────────────────────────────────────────────── */
function createTerrain() {
  // Main ground
  const groundGeo = new THREE.CircleGeometry(300, 72);
  const ground = mesh(groundGeo, mat(0x0b1825, .98), 0, -7, 0);
  ground.rotation.x = -Math.PI / 2;

  // Raised hills
  const hillPositions = [
    [90, -5, -100, 28], [-120, -5, 60, 22], [80, -5, 80, 18], [-60, -5, -120, 25]
  ];
  hillPositions.forEach(([x, y, z, r]) => {
    const hill = mesh(new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, 0, Math.PI * .38), grassM, x, y, z);
    hill.rotation.x = -Math.PI / 2;
    hill.receiveShadow = true;
  });

  // Stone path leading to castle
  const pathGeo = new THREE.PlaneGeometry(8, 80);
  const pathMesh = mesh(pathGeo, mat(0x3a4258, .95), -18, -6.8, 70);
  pathMesh.rotation.x = -Math.PI / 2;
  pathMesh.rotation.z = -0.08;
  pathMesh.receiveShadow = true;

  // Path cobblestones
  for (let i = 0; i < 40; i++) {
    const sb = box(1.2, 0.15, 1.8, mat(0x4a5268, .9), -18 + (Math.random() - .5) * 5, -6.72, 40 + i * 1.8);
    sb.rotation.y = Math.random() * .4;
  }
}

/* ── CASTLE ───────────────────────────────────────────────── */
function createCastle() {
  const castle = group(-18, 0, -76);

  // Main body sections (stepped pyramid)
  box(40, 10, 30, stone, 0, 0, 0, castle);
  box(33, 20, 24, stone, -1, 12, 0, castle);
  box(20, 12, 28, stone, 0, 28, 0, castle);
  box(14, 8, 20, stone, 0, 40, 0, castle);

  // Outer wall sections
  box(8, 9, 3, stone, -26, 0, -5, castle);
  box(8, 9, 3, stone, 26, 0, -5, castle);
  box(8, 9, 3, stone, -26, 0, 5, castle);
  box(8, 9, 3, stone, 26, 0, 5, castle);

  // Towers: [x, z, radius, height, capColor]
  const towers = [
    [-18, -12, 9, 32, 0x293b6f],
    [18, -12, 8, 38, 0x293b6f],
    [-16, 12, 6.5, 26, 0x293b6f],
    [16, 12, 6.5, 28, 0x293b6f],
    [0, -2, 5.5, 32, 0x293b6f],
    [-28, 0, 5, 20, 0x3d4d72],
    [28, 0, 5, 20, 0x3d4d72],
  ];

  towers.forEach(([x, z, r, h, cap]) => {
    const capMat = mat(cap);
    cylinder(r, r * 1.05, h, stone, x, h / 2, z, 12, castle);
    cone(r * 1.28, 10, capMat, x, h + 5, z, castle);
    // Window glow
    cylinder(r * .22, r * .22, 1, warm, x, h * .64, z - r * .98, 8, castle);
    assets.windows.push({ x: x, y: h * .64, z: z - r * .98, light: null });
  });

  // Battlements on main roof
  for (let x = -17; x <= 17; x += 4.3) {
    box(2.2, 2.2, 2.2, stone, x, 43, 0, castle);
  }

  // Window strips on towers and walls
  for (let i = 0; i < 28; i++) {
    const x = -15 + (i % 9) * 3.8;
    const y = 5 + (i % 4) * 6;
    const z = i % 2 ? -11.1 : 11.1;
    box(1.2, 2.2, .35, warm, x, y, z, castle);
  }

  // Grand archway entrance
  const arch = group(0, 0, 15, castle);
  box(10, 13, 2, stoneDk, 0, 6, 0, arch);
  // Arch curve (using torus segment)
  const archCurve = mesh(new THREE.TorusGeometry(5, 1.8, 8, 32, Math.PI), stoneDk, 0, 13, 0, arch);
  archCurve.rotation.x = Math.PI / 2;
  archCurve.rotation.z = Math.PI / 2;

  // Gate door
  const door = box(7, 10, .5, mat(0x2a1a0a, .8), 0, 5, .3, arch);

  // Courtyard floor
  const court = box(20, .6, 18, stoneDk, 0, -.2, 8, castle);
  court.material.color.set(0x252e44);
  court.material.roughness = .95;

  // Flags on towers
  towers.forEach(([x, z, r, h], i) => {
    const flagPole = cylinder(.08, .08, 6, mat(0x8a7a6a), x, h + 8, z, 6, castle);
    const flagColor = i % 3 === 0 ? redM : i % 3 === 1 ? blueM : goldM;
    const flag = box(3.5, 2, .12, flagColor, x + 1.75, h + 10.5, z, castle);
    flag.rotation.y = .2;
    assets.banners.push(flag);
  });
}

/* ── STADIUM (Quidditch pitch) ───────────────────────────── */
function createStadium() {
  const stadium = group(62, -4, -40);

  // Oval field
  const field = mesh(new THREE.CylinderGeometry(24, 24, 1, 48), mat(0x173746, .96), 0, 0, 0, stadium);
  field.scale.z = .7;

  // Stands (near side)
  box(36, 9, 3.5, stoneDk, 0, 4.5, 22, stadium);
  // Stands (far side)
  box(36, 9, 3.5, stoneDk, 0, 4.5, -22, stadium);
  // Stands (left side)
  box(3.5, 9, 40, stoneDk, -24, 4.5, 0, stadium);
  // Stands (right side)
  box(3.5, 9, 40, stoneDk, 24, 4.5, 0, stadium);

  // Crowd tiers
  for (let side = -1; side <= 1; side += 2) {
    for (let i = -13; i <= 13; i += 4.4) {
      box(3, 2.5, 3.5, mat(side === 1 ? 0x343b72 : 0x26304f), i, 9.5, side * 22, stadium);
    }
  }

  // Corner towers
  [[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(([x, z]) => {
    cylinder(3.5, 3.8, 26, stone, x, 13, z, 10, stadium);
    cone(5.2, 7, stoneDk, x, 29, z, stadium);
  });

  // Goal hoops (3 rings each side)
  [-1, 1].forEach(side => {
    for (let ring = -1; ring <= 1; ring++) {
      const hoopGroup = group(side * 28, 12, ring * 5, stadium);
      cylinder(.15, .15, 13, goldM, 0, 0, 0, 8, hoopGroup);
      hoopGroup.rotation.z = Math.PI / 2;
      const ringGeo = new THREE.TorusGeometry(3.2, .22, 8, 24);
      const ringMesh = new THREE.Mesh(ringGeo, goldM);
      ringMesh.rotation.x = Math.PI / 2;
      hoopGroup.add(ringMesh);
      assets.hoops.push(hoopGroup);
    }
  });

  // Banners on stands
  for (let i = 0; i < 9; i++) {
    const col = i % 2 ? redM : blueM;
    const b = box(2.8, 7, .14, col, -26 + i * 7, 19, 21.2, stadium);
    b.rotation.z = i % 2 ? .08 : -.08;
    assets.banners.push(b);
  }
}

/* ── LAKE & BRIDGE ─────────────────────────────────────────── */
function createLakeBridge() {
  // Black lake - reflective water
  const lakeMat = new THREE.MeshPhysicalMaterial({
    color: 0x123e5b,
    transparent: true,
    opacity: .72,
    roughness: .13,
    metalness: .28,
    transmission: .18
  });
  const lake = mesh(new THREE.PlaneGeometry(150, 85), lakeMat, -2, -5.1, 38);
  lake.rotation.x = -Math.PI / 2;
  lake.receiveShadow = true;

  // Water ripple points
  for (let i = 0; i < 180; i++) {
    const p = mesh(
      new THREE.SphereGeometry(.06 + Math.random() * .12, 5, 5),
      new THREE.MeshBasicMaterial({ color: 0xb4eaff, transparent: true, opacity: .5 + Math.random() * .3 }),
      -78 + Math.random() * 150, -5 + Math.random() * .2, -5 + Math.random() * 82
    );
    assets.particles.push(p);
  }

  // Stone bridge
  const bridge = group(-6, -1, 15);
  box(52, 5, 9, stone, 0, 0, 0, bridge);
  // Bridge pillars
  for (let i = -18; i <= 18; i += 6) {
    box(3.5, 5, 9, stoneDk, i, -3, 0, bridge);
  }
  // Arch under bridge
  const archGeo = new THREE.TorusGeometry(13, 3.5, 8, 32, Math.PI);
  const arch = mesh(archGeo, stoneDk, 0, -1, 4.5, bridge);
  arch.rotation.x = Math.PI / 2;
  arch.rotation.z = Math.PI / 2;
  arch.scale.z = .52;

  // Lake edge stones
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 68 + Math.random() * 8;
    const sx = Math.cos(a) * r - 2;
    const sz = Math.sin(a) * r * .56 + 38;
    if (Math.abs(sx) < 72 && Math.abs(sz - 38) < 40) {
      box(1 + Math.random() * 2, .8 + Math.random() * .6, 1 + Math.random() * 1.5, stoneDk, sx, -6.2, sz);
    }
  }
}

/* ── FOREST ────────────────────────────────────────────────── */
function createForest() {
  const treeCount = 135;
  for (let i = 0; i < treeCount; i++) {
    // Place trees around the lake and castle edges
    let x, z;
    do {
      x = -82 + Math.random() * 50;
      z = -22 + Math.random() * 115;
    } while (Math.sqrt((x + 18) ** 2 + (z + 76) ** 2) < 42); // keep out of castle

    const h = 7 + Math.random() * 13;
    const t = group(x, -4.5, z);
    t.rotation.z = (Math.random() - .5) * .22;

    // Trunk
    cylinder(.35 + Math.random() * .5, .7, h, woodM, 0, h / 2, 0, 7, t);

    // Layered cone canopy
    for (let j = 0; j < 4; j++) {
      cone(3.5 - j * .5, 5.5, leafM, 0, h * .5 + j * 2.2, 0, t);
    }

    // Small bushes at base
    if (i % 5 === 0) {
      cone(1.5, 2, mat(0x1a3828), 1.5, 1, 0, t);
      cone(1.2, 1.8, mat(0x162e22), -1.2, 1, .8, t);
    }

    assets.trees.push(t);

    // Glowing creature eyes (hidden in ~every 11th tree)
    if (i % 11 === 0) {
      [-.55, .55].forEach(s => {
        const eye = mesh(new THREE.SphereGeometry(.17, 8, 8), eyeRed, s * 1.3, h * .7, 1.2, t);
        assets.eyes.push(eye);
      });
    }
  }

  // Ground mushroom clusters
  for (let i = 0; i < 20; i++) {
    const mx = -75 + Math.random() * 45;
    const mz = -10 + Math.random() * 110;
    const mh = .5 + Math.random() * 1.5;
    cylinder(.08, .12, mh, mat(0x9a8870), mx, -5 + mh / 2, mz);
    mesh(new THREE.SphereGeometry(.3 + Math.random() * .2, 8, 6, 0, Math.PI * 2, 0, Math.PI * .5), mat(0x7a2a2a), mx, -5 + mh + .15, mz);
  }
}

/* ── WIZARD RIDER ──────────────────────────────────────────── */
function createRider() {
  const rider = group(0, 12, 0);

  // Broomstick
  const broom = group(0, 0, 0, rider);
  broom.rotation.z = .05;

  // Handle
  cylinder(.16, .2, 9, woodM, 0, 0, 0, 10, broom).rotation.z = Math.PI / 2;

  // Bristles (14 small cones at end)
  for (let i = 0; i < 14; i++) {
    const br = mesh(new THREE.ConeGeometry(.19, 1, 6), goldM, 4.2 + (i % 2) * .18, (i - 7) * .06, 0, broom);
    br.rotation.z = Math.PI / 2;
    br.rotation.y = (i - 7) * .1;
  }

  // Body group (positioned at front of broom)
  const body = group(-1.2, .3, 0, rider);

  // Robe (main body cone)
  cone(1.3, 3, robeM, 0, 1.4, 0, body);

  // Torso / jacket
  cylinder(.6, .68, 1.3, blueM, 0, 3.3, 0, 10, body);

  // Pointed wizard hat
  cone(.82, 1.4, mat(0x101734), 0, 4.6, 0, body);

  // Scarf / neck
  box(.35, .26, 2.8, redM, -.08, 3.35, 0, body);

  // Arms holding broom
  const arm = box(1.8, .32, .4, robeM, .3, 3.1, 0, body);
  arm.rotation.z = -.28;

  // Second arm (reaching forward)
  const arm2 = box(1.4, .28, .35, robeM, -1.1, 3.4, 0, body);
  arm2.rotation.z = .45;

  // Magical aura point light
  const aura = new THREE.PointLight(0x6b8dff, 2, 12);
  aura.position.set(-1, 3.5, 0);
  rider.add(aura);
  assets.riderAura = aura;

  return rider;
}

/* ── SPARKLE PARTICLES ─────────────────────────────────────── */
function createSparkles() {
  // Magical dust around the broom
  const g = new THREE.BufferGeometry();
  const p = [];
  for (let i = 0; i < 520; i++) {
    p.push(
      -100 + Math.random() * 190,
      -2 + Math.random() * 50,
      -100 + Math.random() * 175
    );
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({
    color: 0x9ec6ff,
    size: .13,
    transparent: true,
    opacity: .65,
    blending: THREE.AdditiveBlending
  }));
  world.add(points);
  assets.sparkles = points;

  // Extra broom-end sparkles (local to rider — stored separately)
  const bg = new THREE.BufferGeometry();
  const bp = [];
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 3;
    bp.push(Math.cos(a) * r, Math.random() * 2, Math.sin(a) * r);
  }
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const broomSparkles = new THREE.Points(bg, new THREE.PointsMaterial({
    color: 0xffd280,
    size: .18,
    transparent: true,
    opacity: .9,
    blending: THREE.AdditiveBlending
  }));
  world.add(broomSparkles);
  assets.broomSparkles = broomSparkles;
}

/* ── WINDOW POINT LIGHTS ───────────────────────────────────── */
function createWindowLights() {
  assets.windows.forEach(({ x, y, z }) => {
    const pl = new THREE.PointLight(0xffaa44, 2.5, 14);
    pl.position.set(x, y, z);
    world.add(pl);
    assets.windowsLight = assets.windowsLight || [];
    assets.windowsLight.push(pl);
  });
}

/* ── LANDING PLATFORM ─────────────────────────────────────── */
function createLandingPlatform() {
  const plat = group(-18, -3.5, 58);
  // Stone platform
  const pBase = mesh(new THREE.CylinderGeometry(5, 5.5, 2, 16), stone, 0, 0, 0, plat);
  pBase.receiveShadow = true;
  // Railing pillars
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    cylinder(.1, .1, 2.5, stoneDk, Math.cos(a) * 4.5, 2.25, Math.sin(a) * 4.5, 6, plat);
  }
  // Torch lights on platform
  [-1, 1].forEach(s => {
    const torch = new THREE.PointLight(0xff8822, 3, 10);
    torch.position.set(s * 3.5, 3, 0);
    plat.add(torch);
  });
}

/* ── BUILD WORLD ───────────────────────────────────────────── */
createSky();
createTerrain();
createCastle();
createStadium();
createLakeBridge();
createForest();
createLandingPlatform();
createSparkles();

const rider = createRider();
world.add(rider);

/* ── LIGHTING ──────────────────────────────────────────────── */
scene.add(new THREE.HemisphereLight(0x6878b0, 0x080b14, 1.5));

const key = new THREE.DirectionalLight(0x9ba9e8, 2.4);
key.position.set(-60, 100, -90);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -130;
key.shadow.camera.right = 130;
key.shadow.camera.top = 130;
key.shadow.camera.bottom = -130;
scene.add(key);

// Warm fill light from castle windows
const fillLight = new THREE.PointLight(0xff9944, 1.2, 80);
fillLight.position.set(-18, 30, -76);
scene.add(fillLight);

/* ── FLIGHT ROUTES ─────────────────────────────────────────── */
// 6 pre-programmed routes using CatmullRomCurve3-compatible waypoints
const routes = [
  {
    name: 'CASTLE ARRIVAL',
    speed: 128,
    points: [
      [-82, 42, 22], [-55, 34, -25], [-35, 48, -62],
      [-12, 27, -74], [-23, 20, -98], [-5, 26, -76]
    ]
  },
  {
    name: 'QUIDDITCH HOOPS',
    speed: 116,
    points: [
      [4, 16, -48], [33, 10, -45], [58, 12, -45],
      [84, 17, -38], [62, 27, -25], [51, 36, -43]
    ]
  },
  {
    name: 'TREELINE SKIM',
    speed: 104,
    points: [
      [-17, 18, 65], [-45, 10, 82], [-65, 13, 55],
      [-72, 18, 22], [-57, 22, -7], [-41, 25, 30]
    ]
  },
  {
    name: 'LAKE SWEEP',
    speed: 132,
    points: [
      [46, 26, -23], [36, 7, 4], [10, 2, 15],
      [-22, 4, 34], [-48, 8, 55], [-20, 20, 71]
    ]
  },
  {
    name: 'CASTLE CLOSE PASS',
    speed: 118,
    points: [
      [-2, 15, -38], [-28, 13, -45], [-45, 12, -68],
      [-12, 17, -88], [12, 15, -72], [2, 22, -48]
    ]
  },
  {
    name: 'FINAL HERO SHOT',
    speed: 138,
    points: [
      [-45, 36, 52], [-5, 45, 20], [42, 39, -15],
      [68, 41, -57], [18, 52, -105], [-32, 47, -70]
    ]
  }
];

/* ── FLIGHT STATE ──────────────────────────────────────────── */
let routeIndex = 0;
let routeT = 0.02;
let paused = false;
let fastMode = false;
let followCam = false;
let lastTime = performance.now();
let frames = 0;
let fpsTime = 0;
let currentFps = 60;

/* ── HUD ELEMENTS ──────────────────────────────────────────── */
const routeNameEl = document.getElementById('route-name');
const routeNoEl = document.getElementById('route-index');
const speedEl = document.getElementById('speed');
const modeEl = document.getElementById('camera-mode');
const fpsEl = document.getElementById('fps');
const progressBar = document.getElementById('progress-bar');
const statusEl = document.getElementById('status-text');
const markersEl = document.getElementById('route-markers');

routes.forEach((_, i) => {
  const dot = document.createElement('i');
  if (i === 0) dot.className = 'active';
  markersEl.appendChild(dot);
});

function updateHud() {
  const r = routes[routeIndex];
  routeNameEl.textContent = r.name;
  routeNoEl.textContent = String(routeIndex + 1).padStart(2, '0');
  speedEl.textContent = Math.round(r.speed * (fastMode ? 2 : 1));
  modeEl.textContent = followCam ? 'FOLLOW' : 'CINEMATIC';
  progressBar.style.width = (routeT * 100) + '%';
  Array.from(markersEl.children).forEach((d, i) => {
    d.classList.toggle('active', i === routeIndex);
  });
  if (paused) {
    statusEl.textContent = 'FLIGHT PAUSED';
  } else if (fastMode) {
    statusEl.textContent = 'FAST MODE \u00b7 200%';
  } else {
    statusEl.textContent = 'AUTO-FLIGHT ACTIVE';
  }
}

/* ── PATH INTERPOLATION (smooth Hermite) ───────────────────── */
function pointAt(points, t) {
  const n = points.length - 1;
  const x = t * n;
  const i = Math.min(Math.floor(x), n - 1);
  const f = x - i;
  const a = points[i];
  const b = points[i + 1];
  // Smoothstep
  const s = f * f * (3 - 2 * f);
  return new THREE.Vector3(
    a[0] + (b[0] - a[0]) * s,
    a[1] + (b[1] - a[1]) * s,
    a[2] + (b[2] - a[2]) * s
  );
}

/* ── FLIGHT UPDATE ─────────────────────────────────────────── */
function fly(dt) {
  if (!paused) {
    const speed = fastMode ? 0.13 : 0.05;
    routeT += dt * speed;
    if (routeT > 1) {
      routeT = 0;
      routeIndex = (routeIndex + 1) % routes.length;
    }
  }

  const r = routes[routeIndex];
  const pos = pointAt(r.points, routeT);
  const ahead = pointAt(r.points, Math.min(routeT + 0.016, 1));

  // Tangent for banking
  const tangent = ahead.clone().sub(pos).normalize();

  // Smooth rider position
  rider.position.lerp(pos, .12);

  // Rider faces direction of travel
  rider.lookAt(ahead);

  // Gentle banking roll based on path curvature
  const bankAmount = Math.sin(performance.now() * 0.0016) * 0.05;
  rider.rotation.z = bankAmount;

  // Cinematic vs follow camera
  if (followCam) {
    // Third-person follow
    const camPos = pos.clone()
      .add(tangent.clone().multiplyScalar(-9))
      .add(new THREE.Vector3(0, 3.5, 0));
    camera.position.lerp(camPos, .08);
    camera.lookAt(pos.clone().add(tangent.multiplyScalar(14)));
  } else {
    // Orbiting cinematic camera
    const orbitAngle = performance.now() * 0.00018;
    const camHeight = 10 + Math.sin(performance.now() * 0.00028) * 6;
    const orbitRadius = 24 + Math.sin(performance.now() * 0.00022) * 5;
    const orbitPos = pos.clone().add(new THREE.Vector3(
      Math.sin(orbitAngle) * orbitRadius,
      camHeight,
      Math.cos(orbitAngle) * orbitRadius
    ));
    camera.position.lerp(orbitPos, .025);
    camera.lookAt(pos);
  }

  // Animate sparkle particles gently
  if (assets.sparkles) {
    assets.sparkles.rotation.y += dt * 0.018;
  }
  if (assets.broomSparkles) {
    assets.broomSparkles.position.copy(rider.position);
    assets.broomSparkles.position.x += 4;
    assets.broomSparkles.rotation.y += dt * 0.6;
  }

  // Water ripple animation
  assets.particles.forEach((p, i) => {
    p.position.y += Math.sin(performance.now() * 0.0004 + i) * dt * 0.015;
    p.material.opacity = 0.4 + Math.sin(performance.now() * 0.001 + i * 0.3) * 0.2;
  });

  // Creature eyes pulse
  assets.eyes.forEach((eye, i) => {
    eye.material.emissiveIntensity = 3 + Math.sin(performance.now() * 0.002 + i * 0.7) * 1.5;
  });

  // Banner wave animation
  assets.banners.forEach((b, i) => {
    b.rotation.z = Math.sin(performance.now() * 0.0015 + i * 0.5) * 0.08;
  });

  // Aura pulse on rider
  if (assets.riderAura) {
    assets.riderAura.intensity = 1.6 + Math.sin(performance.now() * 0.002) * 0.5;
  }

  // Star twinkle
  if (assets.stars) {
    assets.stars.material.opacity = 0.7 + Math.sin(performance.now() * 0.0005) * 0.12;
  }

  updateHud();
}

/* ── MAIN LOOP ─────────────────────────────────────────────── */
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);

  fly(dt);

  // FPS counter
  frames++;
  if (now - fpsTime > 600) {
    currentFps = Math.round(frames * 1000 / (now - fpsTime));
    fpsEl.textContent = currentFps;
    frames = 0;
    fpsTime = now;
  }

  renderer.render(scene, camera);
}

/* ── INPUT ─────────────────────────────────────────────────── */
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'Space':
      paused = !paused;
      e.preventDefault();
      break;
    case 'ArrowRight':
      routeIndex = (routeIndex + 1) % routes.length;
      routeT = 0;
      break;
    case 'ArrowLeft':
      routeIndex = (routeIndex + routes.length - 1) % routes.length;
      routeT = 0;
      break;
    case 'KeyM':
      followCam = !followCam;
      break;
    case 'KeyF':
      fastMode = !fastMode;
      break;
  }
  updateHud();
});

/* ── BOOT ──────────────────────────────────────────────────── */
updateHud();
animate(performance.now());
setTimeout(() => {
  document.getElementById('loading').classList.add('done');
}, 700);
