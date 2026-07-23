
// CapsuleGeometry polyfill for older THREE builds
if (!THREE.CapsuleGeometry) {
  THREE.CapsuleGeometry = class CapsuleGeometry extends THREE.BufferGeometry {
    constructor(radius = 1, length = 1, capSegments = 4, radialSegments = 8) {
      super();
      const cyl = new THREE.CylinderGeometry(radius, radius, length, radialSegments, 1, true);
      const top = new THREE.SphereGeometry(radius, radialSegments, capSegments, 0, Math.PI * 2, 0, Math.PI / 2);
      const bot = new THREE.SphereGeometry(radius, radialSegments, capSegments, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      top.translate(0, length / 2, 0);
      bot.translate(0, -length / 2, 0);
      const m1 = new THREE.Mesh(cyl);
      const m2 = new THREE.Mesh(top);
      const m3 = new THREE.Mesh(bot);
      // simple merge via Cylinder+spheres fallback: use lathe-like capsule from sphere scaled
      const g = new THREE.SphereGeometry(radius, radialSegments, capSegments * 2);
      g.scale(1, (length + radius * 2) / (radius * 2), 1);
      this.copy(g);
    }
  };
}

/**
 * Jabberwock — creative commitments:
 * Brillig = late amber dusk tipping into violet (4:30pm light, long shadows)
 * Slithy toves = corkscrew-bodied creatures that gyre (spin) and gimble (drill into ground)
 * Wabe = the open grass ring around the Tumtum tree (circular clearing)
 * Borogoves = tall thin birds, mimsy = limp/swaying
 * Mome raths = green pig-like things that outgrabe (honk-lurch)
 * Jubjub = distant shrieking silhouette in the canopy
 * Bandersnatch = optional ambush runner in the wood
 * Jabberwock = long-necked winged serpent with flame eyes, whiffles (weaves), burbles (pulse glow)
 * Vorpal sword = teal-edge blade; snicker-snack = two timed strikes with freeze-frame slash
 * Tulgey wood = dark twisted forest zone
 * Uffish thought = forced still moment under Tumtum before the beast arrives
 * Galumphing = heavy bouncy victory walk + poem reprise
 * Callooh Callay = end card with closing stanza
 */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const POEM = {
  open: `'Twas brillig, and the slithy toves\nDid gyre and gimble in the wabe:\nAll mimsy were the borogoves,\nAnd the mome raths outgrabe.`,
  warning: `"Beware the Jabberwock, my son!\nThe jaws that bite, the claws that catch!\nBeware the Jubjub bird, and shun\nThe frumious Bandersnatch!"`,
  battle: `And, as in uffish thought he stood,\nThe Jabberwock, with eyes of flame,\nCame whiffling through the tulgey wood,\nAnd burbled as it came!`,
  strike: `One, two! One, two! And through and through\nThe vorpal blade went snicker-snack!`,
  victory: `"And hast thou slain the Jabberwock?\nCome to my arms, my beamish boy!\nO frabjous day! Callooh! Callay!"\nHe chortled in his joy.`,
  close: `'Twas brillig, and the slithy toves\nDid gyre and gimble in the wabe:\nAll mimsy were the borogoves,\nAnd the mome raths outgrabe.`
};

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1430);
scene.fog = new THREE.FogExp2(0x2a1840, 0.022);

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 200);
const hemi = new THREE.HemisphereLight(0x8866cc, 0x3a2818, 0.55);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffa060, 1.1);
sun.position.set(-30, 20, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);
scene.add(new THREE.AmbientLight(0x443366, 0.35));

// Ground zones
function makeGround() {
  // Wabe — circular clearing
  const wabe = new THREE.Mesh(
    new THREE.CircleGeometry(22, 48),
    new THREE.MeshLambertMaterial({ color: 0x4a6a38, flatShading: true })
  );
  wabe.rotation.x = -Math.PI / 2;
  wabe.receiveShadow = true;
  scene.add(wabe);

  // Ring path
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(8, 9.5, 48),
    new THREE.MeshLambertMaterial({ color: 0x8a7a58, flatShading: true, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  // Tulgey wood floor (darker, offset -Z)
  const wood = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 40),
    new THREE.MeshLambertMaterial({ color: 0x1a2818, flatShading: true })
  );
  wood.rotation.x = -Math.PI / 2;
  wood.position.set(0, -0.01, -35);
  wood.receiveShadow = true;
  scene.add(wood);
}
makeGround();

// Tumtum tree — landmark: thick spiral trunk + layered discs
const tumtum = new THREE.Group();
{
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.8, 8, 8),
    new THREE.MeshLambertMaterial({ color: 0x5a4030, flatShading: true })
  );
  trunk.position.y = 4;
  trunk.castShadow = true;
  tumtum.add(trunk);
  for (let i = 0; i < 5; i++) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5 - i * 0.55, 5 - i * 0.5, 1.2, 7),
      new THREE.MeshLambertMaterial({ color: 0x2a5a30 + i * 0x040200, flatShading: true })
    );
    disc.position.y = 7 + i * 1.3;
    disc.castShadow = true;
    tumtum.add(disc);
  }
  // spiral groove markers
  for (let i = 0; i < 8; i++) {
    const peg = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.8, 0.3),
      new THREE.MeshLambertMaterial({ color: 0x3a2818, flatShading: true })
    );
    const a = (i / 8) * Math.PI * 2;
    peg.position.set(Math.cos(a) * 1.3, 2 + i * 0.6, Math.sin(a) * 1.3);
    tumtum.add(peg);
  }
}
tumtum.position.set(0, 0, 0);
scene.add(tumtum);

// Tulgey trees
function makeTulgeyTree(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.5, 6 + Math.random() * 4, 5),
    new THREE.MeshLambertMaterial({ color: 0x2a2018, flatShading: true })
  );
  trunk.position.y = 3;
  trunk.rotation.z = (Math.random() - 0.5) * 0.4;
  trunk.castShadow = true;
  g.add(trunk);
  const canopy = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.5 + Math.random(), 0),
    new THREE.MeshLambertMaterial({ color: 0x1a3a28, flatShading: true })
  );
  canopy.position.y = 6 + Math.random() * 2;
  canopy.castShadow = true;
  g.add(canopy);
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}
for (let i = 0; i < 40; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 24 + Math.random() * 30;
  let x = Math.cos(a) * r;
  let z = Math.sin(a) * r;
  // denser in -Z wood
  if (i < 25) {
    x = (Math.random() - 0.5) * 40;
    z = -20 - Math.random() * 35;
  }
  makeTulgeyTree(x, z);
}

// Creatures
const toves = [];
function makeTove(x, z) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.35, 0.12, 48, 6),
    new THREE.MeshLambertMaterial({ color: 0xc07040, flatShading: true })
  );
  body.scale.set(1, 0.7, 1);
  g.add(body);
  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x40e0a0 })
  );
  eye.position.set(0.3, 0.15, 0.2);
  g.add(eye);
  g.position.set(x, 0.4, z);
  g.userData = { phase: Math.random() * Math.PI * 2, r: Math.hypot(x, z) || 5, baseA: Math.atan2(z, x) };
  scene.add(g);
  toves.push(g);
}
for (let i = 0; i < 7; i++) {
  const a = (i / 7) * Math.PI * 2;
  makeTove(Math.cos(a) * 12, Math.sin(a) * 12);
}

const borogoves = [];
function makeBorogove(x, z) {
  const g = new THREE.Group();
  const leg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 1.8, 4),
    new THREE.MeshLambertMaterial({ color: 0x6a7080, flatShading: true })
  );
  leg.position.y = 0.9;
  g.add(leg);
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 6, 5),
    new THREE.MeshLambertMaterial({ color: 0x8890a0, flatShading: true })
  );
  body.position.y = 1.9;
  body.scale.set(1, 1.4, 0.8);
  g.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 5, 5),
    new THREE.MeshLambertMaterial({ color: 0xa0a8b8, flatShading: true })
  );
  head.position.set(0.15, 2.3, 0);
  g.add(head);
  g.position.set(x, 0, z);
  g.userData = { phase: Math.random() * 10 };
  scene.add(g);
  borogoves.push(g);
}
for (let i = 0; i < 5; i++) {
  makeBorogove(-15 + Math.random() * 30, 8 + Math.random() * 10);
}

const raths = [];
function makeRath(x, z) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 6, 5),
    new THREE.MeshLambertMaterial({ color: 0x40a050, flatShading: true })
  );
  body.scale.set(1.3, 0.8, 1);
  body.position.y = 0.35;
  g.add(body);
  const snout = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.4, 5),
    new THREE.MeshLambertMaterial({ color: 0x308040, flatShading: true })
  );
  snout.rotation.z = -Math.PI / 2;
  snout.position.set(0.5, 0.4, 0);
  g.add(snout);
  g.position.set(x, 0, z);
  g.userData = { phase: Math.random() * 5, dir: Math.random() * Math.PI * 2 };
  scene.add(g);
  raths.push(g);
}
for (let i = 0; i < 4; i++) makeRath(5 + Math.random() * 10, -5 + Math.random() * 8);

// Jubjub bird (ambient in canopy)
const jubjub = new THREE.Group();
{
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 1.2, 5),
    new THREE.MeshLambertMaterial({ color: 0x6a2060, flatShading: true })
  );
  body.rotation.z = Math.PI / 2;
  jubjub.add(body);
  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.1, 0.5),
    new THREE.MeshLambertMaterial({ color: 0x4a1048, flatShading: true })
  );
  jubjub.add(wing);
}
jubjub.position.set(8, 12, -5);
scene.add(jubjub);

// Bandersnatch
const bandersnatch = new THREE.Group();
{
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.7, 2.2),
    new THREE.MeshLambertMaterial({ color: 0x704020, flatShading: true })
  );
  body.position.y = 0.5;
  bandersnatch.add(body);
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.6, 0.8),
    new THREE.MeshLambertMaterial({ color: 0x805030, flatShading: true })
  );
  head.position.set(0, 0.7, 1.3);
  bandersnatch.add(head);
  for (const s of [-1, 1]) {
    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.35, 4),
      new THREE.MeshLambertMaterial({ color: 0xe8e0d0, flatShading: true })
    );
    fang.position.set(s * 0.15, 0.45, 1.7);
    fang.rotation.x = Math.PI;
    bandersnatch.add(fang);
  }
}
bandersnatch.position.set(15, 0, -28);
bandersnatch.visible = false;
scene.add(bandersnatch);

// Jabberwock — the threat
const jabberwock = new THREE.Group();
const jParts = {};
{
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.9, 2.5, 4, 8),
    new THREE.MeshLambertMaterial({ color: 0x2a4038, flatShading: true })
  );
  body.position.y = 2;
  body.castShadow = true;
  jabberwock.add(body);
  jParts.body = body;

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.45, 3.5, 6),
    new THREE.MeshLambertMaterial({ color: 0x3a5048, flatShading: true })
  );
  neck.position.set(0, 4.2, 0.8);
  neck.rotation.x = 0.5;
  neck.castShadow = true;
  jabberwock.add(neck);
  jParts.neck = neck;

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.7, 1.4),
    new THREE.MeshLambertMaterial({ color: 0x4a6058, flatShading: true })
  );
  head.position.set(0, 5.5, 2.2);
  head.castShadow = true;
  jabberwock.add(head);
  jParts.head = head;

  // eyes of flame
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4010 })
    );
    eye.position.set(s * 0.28, 5.65, 2.7);
    jabberwock.add(eye);
    const glow = new THREE.PointLight(0xff4010, 1.5, 12);
    glow.position.copy(eye.position);
    jabberwock.add(glow);
  }

  // jaws
  const jaw = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.25, 0.9),
    new THREE.MeshLambertMaterial({ color: 0x3a4840, flatShading: true })
  );
  jaw.position.set(0, 5.15, 2.6);
  jabberwock.add(jaw);
  jParts.jaw = jaw;

  // wings
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.12, 1.8),
      new THREE.MeshLambertMaterial({ color: 0x1a3028, flatShading: true, side: THREE.DoubleSide })
    );
    wing.position.set(s * 2, 3, 0);
    wing.rotation.z = s * 0.4;
    jabberwock.add(wing);
    jParts['wing' + s] = wing;
  }

  // claws
  for (const s of [-1, 1]) {
    const claw = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 1.2, 5),
      new THREE.MeshLambertMaterial({ color: 0x8a9080, flatShading: true })
    );
    claw.position.set(s * 0.7, 0.6, 0.8);
    claw.rotation.x = 0.5;
    jabberwock.add(claw);
  }

  // tail
  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 3, 5),
    new THREE.MeshLambertMaterial({ color: 0x2a3830, flatShading: true })
  );
  tail.position.set(0, 1.5, -2.2);
  tail.rotation.x = Math.PI / 2;
  jabberwock.add(tail);
  jParts.tail = tail;
}
jabberwock.position.set(0, 0, -45);
jabberwock.visible = false;
scene.add(jabberwock);

// Player / sword
const player = {
  x: 0, z: 14, y: 1.6,
  yaw: Math.PI, pitch: 0,
  hp: 3, speed: 8
};

// Vorpal sword (viewmodel-ish in world)
const sword = new THREE.Group();
{
  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 0.35, 6),
    new THREE.MeshLambertMaterial({ color: 0x4a3020, flatShading: true })
  );
  hilt.position.y = -0.15;
  sword.add(hilt);
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.06, 0.08),
    new THREE.MeshLambertMaterial({ color: 0x70e0c8, flatShading: true })
  );
  sword.add(guard);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.1, 0.04),
    new THREE.MeshLambertMaterial({ color: 0xc8e8e0, flatShading: true, emissive: 0x104040, emissiveIntensity: 0.3 })
  );
  blade.position.y = 0.55;
  sword.add(blade);
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 1.05, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x70e0c8 })
  );
  edge.position.y = 0.55;
  sword.add(edge);
}
scene.add(sword);

// Slash VFX
const slashArc = new THREE.Mesh(
  new THREE.TorusGeometry(1.2, 0.06, 6, 16, Math.PI),
  new THREE.MeshBasicMaterial({ color: 0x70e0c8, transparent: true, opacity: 0 })
);
slashArc.rotation.x = Math.PI / 2;
scene.add(slashArc);

// State machine
let phase = 'title'; // title | wabe | uffish | battle | victory | end
let jabberHp = 5;
let jabberAlive = true;
let strikeCharge = 0;
let strikeAnim = 0;
let strikesLanded = 0;
let verseTimer = 0;
let bandersActive = false;
let bandersHp = 2;
let gameStarted = false;
let shake = 0;
let burble = 0;
let victoryT = 0;
let particles = [];

const verseEl = document.getElementById('verse-text');
const promptEl = document.getElementById('prompt');
const swordFill = document.getElementById('sword-fill');

function showVerse(text, duration = 6) {
  verseEl.textContent = text;
  verseEl.classList.add('show');
  verseTimer = duration;
}

function hideVerse() {
  verseEl.classList.remove('show');
}

// Input
const keys = Object.create(null);
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') {
    e.preventDefault();
    tryStrike();
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

let pointerLocked = false;
canvas.addEventListener('click', () => {
  if (phase === 'title' || phase === 'end') return;
  canvas.requestPointerLock();
  tryStrike();
});
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
});
document.addEventListener('mousemove', (e) => {
  if (!pointerLocked) return;
  player.yaw -= e.movementX * 0.002;
  player.pitch -= e.movementY * 0.002;
  player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch));
});

document.getElementById('btn-begin').addEventListener('click', startGame);
document.getElementById('btn-again').addEventListener('click', () => {
  location.reload();
});

function startGame() {
  document.getElementById('title-screen').classList.add('hidden');
  gameStarted = true;
  phase = 'wabe';
  showVerse(POEM.open, 8);
  promptEl.textContent = 'Explore the wabe. Seek the Tumtum tree.';
  canvas.requestPointerLock();
}

function tryStrike() {
  if (!gameStarted || phase === 'end' || phase === 'uffish') return;
  if (strikeAnim > 0) return;
  if (strikeCharge < 0.35) return;
  strikeAnim = 0.45;
  strikeCharge = 0;
  strikesLanded++;

  // snicker-snack feedback
  slashArc.material.opacity = 1;
  if (!reducedMotion) shake = 0.35;

  const origin = new THREE.Vector3(player.x, player.y, player.z);
  const dir = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));

  // Hit jabberwock
  if (jabberAlive && jabberwock.visible) {
    const toJ = jabberwock.position.clone().sub(origin);
    const dist = toJ.length();
    const aligned = dir.dot(toJ.normalize());
    if (dist < 8 && aligned > 0.35) {
      jabberHp -= 1;
      spawnSparks(jabberwock.position.clone().add(new THREE.Vector3(0, 4, 0)), 0x70e0c8);
      if (jabberHp <= 0) killJabberwock();
      else showVerse(POEM.strike, 3);
    }
  }

  // Hit bandersnatch
  if (bandersActive && bandersnatch.visible) {
    const toB = bandersnatch.position.clone().sub(origin);
    if (toB.length() < 4 && dir.dot(toB.normalize()) > 0.2) {
      bandersHp -= 1;
      spawnSparks(bandersnatch.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xe08040);
      if (bandersHp <= 0) {
        bandersActive = false;
        bandersnatch.visible = false;
        promptEl.textContent = 'The Bandersnatch flees into the wood.';
      }
    }
  }
}

function spawnSparks(pos, color) {
  const n = reducedMotion ? 4 : 16;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.1, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    m.position.copy(pos);
    m.userData.vel = new THREE.Vector3(
      (Math.random() - 0.5) * 8,
      Math.random() * 6,
      (Math.random() - 0.5) * 8
    );
    m.userData.life = 0.6;
    scene.add(m);
    particles.push(m);
  }
}

function killJabberwock() {
  jabberAlive = false;
  // death: collapse
  spawnSparks(jabberwock.position.clone().add(new THREE.Vector3(0, 3, 0)), 0xff4010);
  spawnSparks(jabberwock.position.clone().add(new THREE.Vector3(0, 3, 0)), 0x70e0c8);
  showVerse(POEM.strike + '\n\nHe left it dead, and with its head\nHe went galumphing back.', 6);
  phase = 'victory';
  victoryT = 0;
  promptEl.textContent = 'Galumph back to the wabe.';
}

function beginUffish() {
  phase = 'uffish';
  showVerse(POEM.battle, 7);
  promptEl.textContent = 'In uffish thought…';
  // hold still ~3s then battle
  setTimeout(() => {
    if (phase !== 'uffish') return;
    phase = 'battle';
    jabberwock.visible = true;
    jabberwock.position.set(0, 0, -38);
    bandersActive = true;
    bandersnatch.visible = true;
    promptEl.textContent = 'The jaws that bite! Charge the vorpal blade — strike!';
  }, reducedMotion ? 1500 : 3500);
}

// Zone checks
function distToTumtum() {
  return Math.hypot(player.x - tumtum.position.x, player.z - tumtum.position.z);
}

function inWood() {
  return player.z < -18;
}

// Loop
const clock = new THREE.Clock();
let frames = 0, fps = 0, lastFps = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  frames++;
  const now = performance.now();
  if (now - lastFps >= 1000) {
    fps = frames;
    frames = 0;
    lastFps = now;
    document.getElementById('fps').textContent = `FPS: ${fps}`;
  }

  if (verseTimer > 0) {
    verseTimer -= dt;
    if (verseTimer <= 0) hideVerse();
  }

  // Ambient creatures
  for (const tv of toves) {
    // gyre: orbit spin, gimble: bob into ground
    tv.userData.phase += dt;
    const a = tv.userData.baseA + t * 0.6;
    const r = tv.userData.r;
    tv.position.x = Math.cos(a) * r;
    tv.position.z = Math.sin(a) * r;
    tv.position.y = 0.3 + Math.abs(Math.sin(tv.userData.phase * 3)) * 0.35;
    tv.rotation.y += dt * 4;
    tv.rotation.x = Math.sin(tv.userData.phase * 2) * 0.5;
  }
  for (const b of borogoves) {
    // mimsy sway
    b.rotation.z = Math.sin(t * 1.2 + b.userData.phase) * 0.15;
    b.position.y = Math.sin(t * 0.8 + b.userData.phase) * 0.05;
  }
  for (const r of raths) {
    // outgrabe: lurch forward in bursts
    r.userData.phase += dt;
    if (Math.sin(r.userData.phase * 2) > 0.9) {
      r.position.x += Math.cos(r.userData.dir) * dt * 2;
      r.position.z += Math.sin(r.userData.dir) * dt * 2;
    }
    r.scale.y = 0.9 + Math.abs(Math.sin(r.userData.phase * 3)) * 0.15;
  }
  // Jubjub flight
  jubjub.position.x = 8 + Math.sin(t * 0.4) * 15;
  jubjub.position.z = -5 + Math.cos(t * 0.3) * 10;
  jubjub.position.y = 10 + Math.sin(t * 0.7) * 2;
  jubjub.rotation.y = t * 0.5;
  if (jParts) {
    // wing flap on jubjub
    jubjub.children[1].rotation.z = Math.sin(t * 8) * 0.4;
  }

  if (gameStarted && phase !== 'end' && phase !== 'title') {
    // movement
    if (phase !== 'uffish') {
      const f = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      const r = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      const wish = new THREE.Vector3();
      if (keys['KeyW'] || keys['ArrowUp']) wish.add(f);
      if (keys['KeyS'] || keys['ArrowDown']) wish.sub(f);
      if (keys['KeyA'] || keys['ArrowLeft']) wish.sub(r);
      if (keys['KeyD'] || keys['ArrowRight']) wish.add(r);
      if (wish.lengthSq() > 0) {
        wish.normalize();
        let sp = player.speed;
        if (phase === 'victory') {
          // galumphing: bouncy heavy
          sp = 5;
          player.y = 1.6 + (reducedMotion ? 0 : Math.abs(Math.sin(t * 8)) * 0.25);
        } else {
          player.y = 1.6;
        }
        player.x += wish.x * sp * dt;
        player.z += wish.z * sp * dt;
      }
      // bounds
      player.x = Math.max(-45, Math.min(45, player.x));
      player.z = Math.max(-55, Math.min(25, player.z));
      // tumtum collision
      if (distToTumtum() < 2.5) {
        const a = Math.atan2(player.z, player.x);
        player.x = Math.cos(a) * 2.5;
        player.z = Math.sin(a) * 2.5;
      }
    }

    // charge sword
    strikeCharge = Math.min(1, strikeCharge + dt * 0.55);
    swordFill.style.width = `${strikeCharge * 100}%`;

    if (strikeAnim > 0) {
      strikeAnim -= dt;
      slashArc.material.opacity = Math.max(0, strikeAnim * 2);
    }

    // phase transitions
    if (phase === 'wabe') {
      if (distToTumtum() < 6) {
        showVerse(POEM.warning, 7);
        promptEl.textContent = 'Rest by the Tumtum tree. Then enter the tulgey wood (north).';
      }
      if (inWood() && distToTumtum() > 10) {
        beginUffish();
      }
    }

    if (phase === 'battle' && jabberAlive) {
      // whiffling approach
      const target = new THREE.Vector3(player.x, 0, player.z);
      const toP = target.clone().sub(jabberwock.position);
      const dist = toP.length();
      if (dist > 5) {
        toP.normalize();
        // weave (whiffle)
        const side = new THREE.Vector3(-toP.z, 0, toP.x);
        jabberwock.position.addScaledVector(toP, dt * 3.2);
        jabberwock.position.addScaledVector(side, Math.sin(t * 3) * dt * 4);
      }
      jabberwock.lookAt(player.x, 0, player.z);
      // burble pulse
      burble = 0.5 + Math.sin(t * 5) * 0.5;
      jParts.body.scale.setScalar(1 + burble * 0.05);
      jParts.jaw.rotation.x = Math.sin(t * 6) * 0.3;
      if (jParts['wing-1']) {
        jParts['wing-1'].rotation.z = -0.4 + Math.sin(t * 5) * 0.3;
        jParts['wing1'].rotation.z = 0.4 - Math.sin(t * 5) * 0.3;
      }
      // attack if close
      if (dist < 4.5 && Math.sin(t * 2) > 0.95) {
        if (!reducedMotion) shake = 0.4;
        promptEl.textContent = 'The claws that catch! Strike back!';
      }
    }

    if (bandersActive) {
      const toP = new THREE.Vector3(player.x - bandersnatch.position.x, 0, player.z - bandersnatch.position.z);
      if (toP.length() > 2) {
        toP.normalize();
        bandersnatch.position.addScaledVector(toP, dt * 6);
        bandersnatch.lookAt(player.x, 0, player.z);
      }
    }

    if (phase === 'victory') {
      victoryT += dt;
      // sink dead jabberwock
      if (jabberwock.visible) {
        jabberwock.rotation.z += dt * 0.4;
        jabberwock.position.y -= dt * 0.5;
        if (jabberwock.position.y < -3) jabberwock.visible = false;
      }
      if (player.z > 5 && victoryT > 3) {
        phase = 'end';
        document.exitPointerLock?.();
        document.getElementById('end-verse').textContent = POEM.victory + '\n\n' + POEM.close;
        document.getElementById('end-screen').classList.remove('hidden');
        showVerse(POEM.close, 12);
      }
    }
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.life -= dt;
    p.userData.vel.y -= 10 * dt;
    p.position.addScaledVector(p.userData.vel, dt);
    if (p.userData.life <= 0) {
      scene.remove(p);
      particles.splice(i, 1);
    }
  }

  // Camera
  let camX = player.x;
  let camY = player.y;
  let camZ = player.z;
  if (shake > 0 && !reducedMotion) {
    camX += (Math.random() - 0.5) * shake;
    camY += (Math.random() - 0.5) * shake;
    camZ += (Math.random() - 0.5) * shake;
    shake *= 0.9;
  }
  camera.position.set(camX, camY, camZ);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  // Sword in view
  const sOff = new THREE.Vector3(0.45, -0.35, -0.7);
  sOff.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
  sword.position.set(camX + sOff.x, camY + sOff.y, camZ + sOff.z);
  sword.rotation.order = 'YXZ';
  sword.rotation.y = player.yaw;
  sword.rotation.x = player.pitch + (strikeAnim > 0 ? -strikeAnim * 2 : 0);
  sword.rotation.z = strikeAnim > 0 ? Math.sin(strikeAnim * 20) * 0.8 : 0;

  slashArc.position.set(camX - Math.sin(player.yaw) * 1.5, camY, camZ - Math.cos(player.yaw) * 1.5);
  slashArc.rotation.y = player.yaw;

  // Brillig sky shift slightly with look up
  scene.fog.density = inWood() ? 0.035 : 0.02;

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Idle title camera
camera.position.set(0, 4, 20);
camera.lookAt(0, 3, 0);
animate();
