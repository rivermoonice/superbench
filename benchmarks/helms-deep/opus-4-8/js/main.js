const canvas = document.getElementById('world');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0e1418);
scene.fog = new THREE.FogExp2(0x131b21, 0.019);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 450);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;

const player = { pos: new THREE.Vector3(0, 2.15, 29), velocity: new THREE.Vector3(), yaw: Math.PI, pitch: -0.05, grounded: false };
const keys = {};
const colliders = [];
const clock = new THREE.Clock();
const torches = [], rain = [], fires = [];

const stone = new THREE.MeshStandardMaterial({ color: 0x3a4448, roughness: .87, metalness: .04 });
const darkStone = new THREE.MeshStandardMaterial({ color: 0x212a2e, roughness: .92 });
const wetStone = new THREE.MeshStandardMaterial({ color: 0x525e62, roughness: .52, metalness: .08 });
const timber = new THREE.MeshStandardMaterial({ color: 0x3b2820, roughness: .9 });
const timberLight = new THREE.MeshStandardMaterial({ color: 0x664832, roughness: .82 });
const mud = new THREE.MeshStandardMaterial({ color: 0x2e2b26, roughness: 1 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x213840, roughness: .22, metalness: .38, transparent: true, opacity: .82 });
const crystalMat = new THREE.MeshStandardMaterial({ color: 0x96c6ce, emissive: 0x22484e, emissiveIntensity: 1.8, roughness: .22, metalness: .22 });

function box(name, x, y, z, w, h, d, material, solid) {
  if (solid === undefined) solid = true;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  if (solid) {
    colliders.push({ minX: x-w/2-.45, maxX: x+w/2+.45, minY: y-h/2, maxY: y+h/2, minZ: z-d/2-.45, maxZ: z+d/2+.45 });
  }
  return mesh;
}

function cylinder(name, x, y, z, r, h, material, radial, solid) {
  if (radial === undefined) radial = 10;
  if (solid === undefined) solid = true;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, radial), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  if (solid) {
    colliders.push({ minX: x-r-.4, maxX: x+r+.4, minY: y-h/2, maxY: y+h/2, minZ: z-r-.4, maxZ: z+r+.4 });
  }
  return mesh;
}

function addLabel(text, x, y, z) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d5dce0';
  ctx.font = 'bold 28px Arial';
  ctx.letterSpacing = '3px';
  ctx.fillText(text.toUpperCase(), 16, 55);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .7 }));
  s.position.set(x, y, z);
  s.scale.set(6, 1.1, 1);
  scene.add(s);
}

function torch(x, y, z) {
  const glow = new THREE.PointLight(0xffa040, 2.2, 14, 2);
  glow.position.set(x, y, z);
  glow.castShadow = true;
  scene.add(glow);
  const bowl = cylinder('iron brazier', x, y - 0.38, z, 0.36, 0.2, darkStone, 8, false);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  flame.position.set(x, y, z);
  scene.add(flame);
  torches.push({ glow, flame, phase: Math.random() * 8 });
}

function stairs(x, z, count, width, stepH, dir) {
  dir = dir || 1;
  for (let i = 0; i < count; i++) {
    box('causeway step', x, i * stepH + 0.09, z + i * 0.5 * dir, width, 0.2 + i * stepH, 0.55, wetStone);
  }
}

function mountain(x, z, s) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(s, s * 3.2, 7), darkStone);
  m.position.set(x, s * 1.4, z);
  m.rotation.y = Math.random() * Math.PI;
  m.castShadow = true;
  scene.add(m);
}

function createWetStoneTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#525e62';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = (Math.random() - 0.5) * 28;
    ctx.fillStyle = `rgba(${82+v},${94+v},${98+v},0.4)`;
    ctx.fillRect(Math.random()*256, Math.random()*256, Math.random()*4+1, Math.random()*4+1);
  }
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 18 + Math.random() * 16);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x-40, y-40, 80, 80);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createMudTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2e2b26';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = (Math.random() - 0.5) * 30;
    ctx.fillStyle = `rgba(${46+v},${43+v},${38+v},0.5)`;
    ctx.fillRect(Math.random()*256, Math.random()*256, Math.random()*5+1, Math.random()*5+1);
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 28 + Math.random() * 20);
    g.addColorStop(0, 'rgba(28,35,42,0.55)');
    g.addColorStop(0.5, 'rgba(38,42,50,0.25)');
    g.addColorStop(1, 'rgba(46,43,38,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, 40, 25, Math.random()*Math.PI, 0, Math.PI*2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function createWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b2820';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(50,32,18,0.45)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 9 + Math.random() * 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    let x = 0;
    while (x < 256) {
      x += Math.random() * 22 + 6;
      ctx.lineTo(x, y + (Math.random() - 0.5) * 4);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    ctx.beginPath();
    ctx.arc(x, y, 4 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28,18,10,0.5)';
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

wetStone.map = createWetStoneTexture();
mud.map = createMudTexture();
timber.map = createWoodTexture();
timberLight.map = createWoodTexture();

box('mud valley', 0, -1.2, 0, 190, 2, 190, mud, false);

for (let i = 0; i < 26; i++) {
  const a = i / 26 * Math.PI * 2;
  mountain(Math.cos(a) * 74, Math.sin(a) * 74, 11 + Math.random() * 14);
}

for (let i = 0; i < 16; i++) {
  const a = -1.1 + i / 15 * 2.2;
  const r = 22;
  const x = Math.sin(a) * r;
  const z = Math.cos(a) * r - 2;
  box('Deeping Wall', x, 4.8, z, 2.1, 9, 5.2, wetStone);
  if (i % 2 === 0) {
    box('crenellation', x, 10, z, 2.4, 0.95, 5.6, stone);
  }
}

for (let i = 0; i < 14; i++) {
  const a = -1.1 + i / 13 * 2.2;
  const r = 23.5;
  box('parapet walk', Math.sin(a) * r, 9.5, Math.cos(a) * r - 2, 1.4, 0.38, 3.2, darkStone, false);
}

box('Hornburg central keep', 0, 7.5, -5, 16, 15, 14, stone);
box('Great Hall', 0, 10, -6, 13, 12, 12, stone);
box('Great Hall roof', 0, 16.2, -6, 14, 1.6, 13, timberLight);

for (const x of [-9, 9]) {
  cylinder('Hornburg side tower', x, 8, -5, 3.5, 16, stone, 12);
  cylinder('tower battlement', x, 16.5, -5, 3.8, 1.2, darkStone, 12, false);
  box('tower hoarding platform', x, 11.2, -3.5, 2, 3.6, 1.4, timberLight);
  for (let hx = -0.8; hx <= 0.8; hx += 0.8) {
    box('hoarding support', x + hx, 9.6, -2.1, 0.18, 1.6, 0.18, timber);
  }
}

box('ornate gate frame', 0, 3.5, 1.8, 5.5, 6.2, 1, darkStone);
box('gate arch beam', 0, 6.6, 1.5, 7.2, 0.7, 1.1, timberLight);
box('gate left door', -1.5, 3.2, 1.5, 2.4, 6.2, 0.45, timber);
box('gate right door', 1.5, 3.2, 1.5, 2.4, 6.2, 0.45, timber);
for (let i = 0; i < 4; i++) {
  box('door band', -1.5, 1.5 + i * 2, 1.75, 2.2, 0.3, 0.15, darkStone);
  box('door band', 1.5, 1.5 + i * 2, 1.75, 2.2, 0.3, 0.15, darkStone);
}

addLabel('THE HORNBURG', -4, 15, -5);

for (let i = 0; i < 11; i++) {
  const z = 32 - i * 2.8;
  box('causeway slab ' + i, 0, -0.05, z, 8.5, 0.24, 2.8, wetStone, false);
  box('causeway wall left', -5.3, 1.3, z, 1.3, 2.8, 3, stone);
  box('causeway wall right', 5.3, 1.3, z, 1.3, 2.8, 3, stone);
}

stairs(0, 6, 8, 7.5, 0.28, -1);
addLabel('THE CAUSEWAY', -6, 3.5, 24);

for (let i = 0; i < 8; i++) {
  const x = -8 + i * 2.3;
  box('scaffolding post L', x, 3.2, 6, 0.28, 5.5, 0.28, timberLight);
  box('scaffolding post R', x, 3.2, 9, 0.28, 5.5, 0.28, timberLight);
  box('scaffolding rail L', x, 5.5, 6, 2.3, 0.22, 0.32, timberLight);
  box('scaffolding rail R', x, 5.5, 9, 2.3, 0.22, 0.32, timberLight);
}
box('scaffolding crossbeam', 0, 7.8, 7.5, 18.5, 0.28, 0.28, timberLight);

for (const x of [-4.5, 4.5]) {
  for (const z of [7, 13]) {
    box('supply crate', x + (Math.random() - 0.5) * 0.6, 0.8, z + (Math.random() - 0.5) * 0.6, 1.55, 1.55, 1.55, timber);
  }
}

for (const x of [-15, 15]) {
  box('weapon rack', x, 2.2, -5, 0.2, 3.5, 2.2, darkStone);
  box('weapon rack base', x, 0.3, -5, 0.6, 0.6, 2.6, stone);
}

for (let i = 0; i < 13; i++) {
  box('internal ramp', -11 + i * 0.46, 0.28 + i * 0.24, 11 - i * 0.92, 5.2, 0.38, 2, wetStone, false);
}

box('Deeping Culvert channel', -13, -0.08, 7, 3.2, 0.75, 20, darkStone);
box('culvert water', -13, 0.28, 7, 1.5, 0.1, 18, waterMat, false);
box('culvert wall left', -11.4, 0.5, 7, 0.6, 1.2, 20, stone);
box('culvert wall right', -14.6, 0.5, 7, 0.6, 1.2, 20, stone);

box('Glittering Caves entrance', 14, 3.5, 10, 9, 7, 2.2, darkStone);
box('cave arch top', 14, 7.6, 10, 9.4, 1.2, 2.5, stone);
for (let i = 0; i < 14; i++) {
  const cx = new THREE.Mesh(new THREE.ConeGeometry(0.14 + Math.random() * 0.22, 1.4 + Math.random() * 1.8, 6), crystalMat);
  cx.position.set(11 + Math.random() * 6, 1 + Math.random() * 5, 8.5 + Math.random() * 2.5);
  cx.rotation.z = Math.PI;
  scene.add(cx);
}
addLabel('GLITTERING CAVES', 11, 8.5, 9);

for (let i = 0; i < 5; i++) {
  const ladder = box('siege ladder', -16 + i * 1.8, 5.2, -2 + i * 0.9, 0.24, 11, 1.4, timberLight, false);
  ladder.rotation.z = -0.24;
  for (let r = 1; r < 10; r += 1.5) {
    box('ladder rung', -16 + i * 1.8, r, -2 + i * 0.9, 0.05, 0.08, 1.3, timberLight, false);
  }
}

for (let i = 0; i < 12; i++) {
  const arrow = box('scattered arrow', -6 + Math.random() * 12, 0.2, 4 + Math.random() * 13, 0.05, 0.05, 1.5, timberLight, false);
  arrow.rotation.y = Math.random() * Math.PI;
  arrow.rotation.x = (Math.random() - 0.5) * 0.3;
}

for (let i = 0; i < 5; i++) {
  const plank = box('broken plank', -5 + Math.random() * 10, 0.08, 6 + Math.random() * 10, 0.35, 0.12, 1.2 + Math.random() * 2, timber, false);
  plank.rotation.y = Math.random() * Math.PI;
  plank.rotation.x = (Math.random() - 0.5) * 0.2;
}

for (const p of [[-8.5, 5.2, -1.5], [8.5, 5.2, -1.5], [-7.5, 3.2, 8], [7.5, 3.2, 8], [0, 6.5, 1.5], [-22, 4.5, -6], [22, 4.5, -6]]) {
  torch(p[0], p[1], p[2]);
}

for (let i = 0; i < 20; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 48 + Math.random() * 18;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  const l = new THREE.PointLight(0xff6828, 1.4, 8);
  l.position.set(x, 1.2, z);
  scene.add(l);
  const fireMesh = new THREE.Mesh(new THREE.CircleGeometry(1.1, 8), new THREE.MeshBasicMaterial({ color: 0xff6830, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  fireMesh.position.set(x, 0.35, z);
  fireMesh.rotation.x = -Math.PI / 2;
  scene.add(fireMesh);
  fires.push({ light: l, phase: Math.random() * 8 });
}

scene.add(new THREE.HemisphereLight(0x748090, 0x12100e, 0.52));
const moon = new THREE.DirectionalLight(0xa4c0ce, 0.72);
moon.position.set(-32, 48, 22);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
scene.add(moon);

const rainGeo = new THREE.BufferGeometry();
const rainCount = 1800;
const rainPos = new Float32Array(rainCount * 3);
const rainVel = [];
for (let i = 0; i < rainCount; i++) {
  rainPos[i * 3] = (Math.random() - 0.5) * 110;
  rainPos[i * 3 + 1] = Math.random() * 38;
  rainPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
  rainVel.push(0.36 + Math.random() * 0.36);
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
scene.add(new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0x8ab6cc, size: 0.1, transparent: true, opacity: 0.64, depthWrite: false })));

function blocked(x, z, y) {
  return colliders.some(function(c) {
    return x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && y - 0.9 < c.maxY && y + 1.2 > c.minY;
  });
}

function location() {
  const x = player.pos.x;
  const z = player.pos.z;
  if (z > 25) return 'The Causeway';
  if (z > 12 && Math.abs(x) < 10) return 'Lower Courtyard';
  if (x < -11) return 'The Culvert';
  if (x > 11) return 'Glittering Caves';
  if (z < 2 && Math.abs(x) < 10) return 'The Hornburg';
  return 'Deeping Wall';
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const dir = new THREE.Vector3();
  if (keys.KeyW) dir.add(forward);
  if (keys.KeyS) dir.sub(forward);
  if (keys.KeyD) dir.add(right);
  if (keys.KeyA) dir.sub(right);
  if (dir.lengthSq()) dir.normalize();

  const run = keys.ShiftLeft || keys.ShiftRight;
  const speed = run ? 10.2 : 5.4;
  const next = player.pos.clone().addScaledVector(dir, speed * dt);

  if (!blocked(next.x, player.pos.z, player.pos.y)) player.pos.x = next.x;
  if (!blocked(player.pos.x, next.z, player.pos.y)) player.pos.z = next.z;

  player.velocity.y -= 22 * dt;
  player.pos.y += player.velocity.y * dt;
  if (player.pos.y < 2.15) {
    player.pos.y = 2.15;
    player.velocity.y = 0;
    player.grounded = true;
  }

  camera.position.copy(player.pos);
  camera.rotation.set(player.pitch, player.yaw, 0);

  torches.forEach(function(t) {
    const flicker = 1 + Math.sin(time * 11 + t.phase) * 0.13;
    t.glow.intensity = 2.2 * flicker;
    t.flame.scale.y = flicker;
  });

  fires.forEach(function(f) {
    f.light.intensity = 1.1 + Math.sin(time * 7 + f.phase) * 0.32;
  });

  const rp = rainGeo.attributes.position.array;
  for (let i = 0; i < rainCount; i++) {
    const j = i * 3;
    rp[j] += dt * 1.6;
    rp[j + 1] -= dt * (19 + rainVel[i] * 9);
    if (rp[j + 1] < -2) {
      rp[j + 1] = 38;
      rp[j] = (Math.random() - 0.5) * 110;
    }
  }
  rainGeo.attributes.position.needsUpdate = true;

  document.getElementById('location').textContent = location();
  document.getElementById('bearing').textContent = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((player.yaw % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
  document.getElementById('pace').textContent = run ? 'RUN' : 'WALK';

  renderer.render(scene, camera);
}

document.getElementById('enter-button').addEventListener('click', function() {
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('hud').classList.add('active');
  canvas.requestPointerLock();
});

document.addEventListener('pointerlockchange', function() {
  if (document.pointerLockElement !== canvas) {
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('hud').classList.remove('active');
  }
});

document.addEventListener('mousemove', function(e) {
  if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0018;
  player.pitch = THREE.MathUtils.clamp(player.pitch, -1.45, 1.45);
});

addEventListener('keydown', function(e) {
  keys[e.code] = true;
  if (e.code === 'Space' && player.grounded) {
    player.velocity.y = 8.6;
    player.grounded = false;
  }
  if (['Space', 'ArrowUp', 'ArrowDown'].indexOf(e.code) !== -1) e.preventDefault();
});

addEventListener('keyup', function(e) {
  keys[e.code] = false;
});

addEventListener('resize', function() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

animate();
