/* Jabberwock — A 3D Game in Verse */

const canvas = document.getElementById('world');
const verseEl = document.getElementById('verse');
const fpsEl = document.getElementById('fps');
const hintEl = document.getElementById('hint');
const menuEl = document.getElementById('menu');
const menuTitle = document.getElementById('menu-title');
const menuBody = document.getElementById('menu-body');
const menuAction = document.getElementById('menu-action');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1025);
scene.fog = new THREE.Fog(0x1a1025, 40, 160);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 1.7, 20);

const sun = new THREE.DirectionalLight(0xffe5b4, 1.1);
sun.position.set(40, 50, -30);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 120;
sun.shadow.camera.left = -50;
sun.shadow.camera.right = 50;
sun.shadow.camera.top = 50;
sun.shadow.camera.bottom = -50;
scene.add(sun);
scene.add(new THREE.AmbientLight(0x8899bb, 0.5));

function makeGround(color, y) {
  const geo = new THREE.PlaneGeometry(120, 120, 40, 40);
  const mat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

const wabeGround = makeGround(0x8da658, 0);
const woodGround = makeGround(0x3a4a2a, -0.2);

const tumtumTree = new THREE.Group();
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 7, 6), new THREE.MeshStandardMaterial({ color: 0x8b5a2b, flatShading: true }));
trunk.position.y = 3.5;
trunk.castShadow = true;
tumtumTree.add(trunk);
const leaves = new THREE.Mesh(new THREE.ConeGeometry(4, 9, 7), new THREE.MeshStandardMaterial({ color: 0x2d5a27, flatShading: true }));
leaves.position.y = 10;
leaves.castShadow = true;
tumtumTree.add(leaves);
tumtumTree.position.set(0, 0, 0);
scene.add(tumtumTree);

const victoryTree = new THREE.Group();
const vTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 5, 6), new THREE.MeshStandardMaterial({ color: 0xa0704a, flatShading: true }));
vTrunk.position.y = 2.5;
vTrunk.castShadow = true;
victoryTree.add(vTrunk);
const vLeaves = new THREE.Mesh(new THREE.ConeGeometry(3.5, 7, 7), new THREE.MeshStandardMaterial({ color: 0xd4a056, flatShading: true }));
vLeaves.position.y = 7;
vLeaves.castShadow = true;
victoryTree.add(vLeaves);
victoryTree.position.set(35, 0, 0);
scene.add(victoryTree);

const toves = [];
for (let i = 0; i < 25; i++) {
  const tove = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 5, 4), new THREE.MeshStandardMaterial({ color: 0x5a6b8a, flatShading: true }));
  body.position.y = 0.4;
  tove.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.8, 4), new THREE.MeshStandardMaterial({ color: 0x4a5a75, flatShading: true }));
  tail.position.set(0, 0.2, -0.4);
  tail.rotation.x = Math.PI / 3;
  tove.add(tail);
  tove.position.set(rand(-18, 18), 0, rand(-18, 18));
  tove.userData = { baseX: tove.position.x, baseZ: tove.position.z, phase: Math.random() * Math.PI * 2 };
  scene.add(tove);
  toves.push(tove);
}

const jabberwock = new THREE.Group();
const jBody = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, flatShading: true }));
jBody.position.y = 2.5;
jBody.castShadow = true;
jabberwock.add(jBody);
const jHead = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: 0x2a1a0a, flatShading: true }));
jHead.position.y = 5.2;
jHead.castShadow = true;
jabberwock.add(jHead);
const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3300 }));
eye1.position.set(-0.35, 5.5, 0.7);
jabberwock.add(eye1);
const eye2 = eye1.clone();
eye2.position.set(0.35, 5.5, 0.7);
jabberwock.add(eye2);
jabberwock.position.set(-30, 0, -25);
jabberwock.userData = { health: 4, state: 'patrol', phase: 0 };
scene.add(jabberwock);

const sword = new THREE.Group();
const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.6, 0.08), new THREE.MeshStandardMaterial({ color: 0xddeeff, metalness: 0.6, roughness: 0.3 }));
blade.position.y = 0.8;
sword.add(blade);
const guard = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0xb8860b }));
guard.position.y = 0.05;
sword.add(guard);
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a1e }));
handle.position.y = -0.25;
sword.add(handle);
sword.visible = false;
scene.add(sword);

const poem = [
  "’Twas brillig, and the slithy toves",
  "Did gyre and gimble in the wabe:",
  "All mimsy were the borogoves,",
  "And the mome raths outgrabe.",
];

const verses = {
  start: "You stand by the Tumtum tree.\nThe wood is quiet for now.",
  encounter: "He left it dead, and with its head\nHe went galumphing back.",
  victory: "O frabjous day! Callooh! Callay!\nThe beamish boy returns.",
};

let state = 'wabe';
let health = 3;
let attacking = false;
let attackTimer = 0;
let yaw = 0;
let pitch = 0;
let dragging = false;
let lastMouse = { x: 0, y: 0 };
const keys = {};
let last = performance.now();
let frames = 0;
let fpsTime = 0;
let currentFps = 0;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function showVerse(text) {
  verseEl.textContent = text;
}

function showMenu(title, body, actionText, onAction) {
  menuTitle.textContent = title;
  menuBody.textContent = body;
  menuAction.textContent = actionText;
  menuAction.onclick = () => {
    menuEl.classList.add('hidden');
    if (onAction) onAction();
  };
  menuEl.classList.remove('hidden');
}

function spawnParticles(position, color, count) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) {
    const geo = new THREE.SphereGeometry(0.08, 4, 4);
    const mat = new THREE.MeshBasicMaterial({ color });
    const p = new THREE.Mesh(geo, mat);
    p.position.copy(position);
    p.userData.vel = new THREE.Vector3(rand(-1, 1), rand(0.5, 2), rand(-1, 1));
    p.userData.life = 1;
    scene.add(p);
    setTimeout(() => scene.remove(p), 1200);
  }
}

function strike() {
  if (attacking || state !== 'fight') return;
  attacking = true;
  attackTimer = 0.4;
  sword.visible = true;
  sword.rotation.x = -Math.PI / 3;

  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const origin = camera.position.clone();
  const dist = jabberwock.position.distanceTo(origin);
  const dot = dir.dot(jabberwock.position.clone().sub(origin).normalize());
  if (dist < 8 && dot > 0.3) {
    jabberwock.userData.health -= 1;
    spawnParticles(jabberwock.position, 0xffaa55, 12);
    if (jabberwock.userData.health <= 0) {
      victory();
    }
  }
}

function victory() {
  state = 'victory';
  showMenu('Victory', verses.victory, 'Play again', () => location.reload());
}

function resetGame() {
  state = 'wabe';
  health = 3;
  attacking = false;
  attackTimer = 0;
  yaw = 0;
  pitch = 0;
  camera.position.set(0, 1.7, 20);
  camera.rotation.set(0, 0, 0);
  jabberwock.userData.health = 4;
  jabberwock.userData.state = 'patrol';
  jabberwock.position.set(-30, 0, -25);
  jabberwock.visible = true;
  sword.visible = false;
  showVerse(verses.start);
}

function enterWood() {
  if (state !== 'wabe') return;
  state = 'encounter';
  showVerse(poem[2] + '\n' + poem[3]);
  jabberwock.userData.state = 'chase';
  setTimeout(() => {
    if (state === 'encounter') {
      state = 'fight';
      showVerse('The Jabberwock, with eyes of flame,\nCame whiffling through the tulgey wood.');
      sword.visible = true;
    }
  }, 4000);
}

window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});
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
  yaw -= dx * 0.006;
  pitch = clamp(pitch - dy * 0.006, -0.6, 0.6);
  lastMouse.x = e.clientX;
  lastMouse.y = e.clientY;
});
window.addEventListener('click', () => {
  if (state === 'fight') strike();
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function update(dt) {
  if (state === 'wabe') {
    const speed = 5;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let move = new THREE.Vector3();
    if (keys['w']) move.add(forward);
    if (keys['s']) move.sub(forward);
    if (keys['a']) move.sub(right);
    if (keys['d']) move.add(right);
    if (move.length() > 1) move.normalize();
    camera.position.addScaledVector(move, speed * dt);
    camera.position.x = clamp(camera.position.x, -55, 55);
    camera.position.z = clamp(camera.position.z, -55, 55);

    if (camera.position.distanceTo(new THREE.Vector3(-20, 0, -20)) < 8) {
      enterWood();
    }
  }

  if (state === 'fight' || state === 'encounter') {
    const speed = 5;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let move = new THREE.Vector3();
    if (keys['w']) move.add(forward);
    if (keys['s']) move.sub(forward);
    if (keys['a']) move.sub(right);
    if (keys['d']) move.add(right);
    if (move.length() > 1) move.normalize();
    camera.position.addScaledVector(move, speed * dt);
    camera.position.x = clamp(camera.position.x, -55, 55);
    camera.position.z = clamp(camera.position.z, -55, 55);

    const j = jabberwock;
    const toPlayer = camera.position.clone().sub(j.position).normalize();
    j.lookAt(j.position.x + toPlayer.x, j.position.y, j.position.z + toPlayer.z);
    if (j.userData.state === 'chase') {
      j.position.addScaledVector(toPlayer, 4 * dt);
    }

    if (attacking) {
      attackTimer -= dt;
      sword.rotation.x = lerp(-Math.PI / 3, Math.PI / 4, 1 - attackTimer / 0.4);
      if (attackTimer <= 0) {
        attacking = false;
        sword.visible = false;
      }
    }
  }

  if (state === 'victory') {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let move = new THREE.Vector3();
    if (keys['w']) move.add(forward);
    if (keys['s']) move.sub(forward);
    if (keys['a']) move.sub(right);
    if (keys['d']) move.add(right);
    if (move.length() > 1) move.normalize();
    camera.position.addScaledVector(move, 5 * dt);
    camera.position.x = clamp(camera.position.x, -55, 55);
    camera.position.z = clamp(camera.position.z, -55, 55);
  }

  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  for (const tove of toves) {
    if (!reducedMotion) {
      tove.position.x = tove.userData.baseX + Math.sin(performance.now() * 0.001 + tove.userData.phase) * 1.2;
      tove.position.z = tove.userData.baseZ + Math.cos(performance.now() * 0.0013 + tove.userData.phase) * 1.2;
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
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function loop() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

showVerse(poem[0] + '\n' + poem[1]);
loop();
setTimeout(() => { hintEl.style.opacity = '0'; }, 5000);
