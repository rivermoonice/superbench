/* Vice City — Open World City Generator */

const canvas = document.getElementById('city');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x11151b);
scene.fog = new THREE.Fog(0x11151b, 60, 200);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 60, 80);
camera.lookAt(0, 0, 0);

const sun = new THREE.DirectionalLight(0xfff3d1, 1.4);
sun.position.set(80, 100, -40);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 250;
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
scene.add(sun);
scene.add(new THREE.AmbientLight(0x8899bb, 0.4));

const gridSize = 12;
const blockPadding = 2;
const citySize = 120;
const buildings = [];
const traffic = [];
let isNight = false;
let quake = 0;
let quakeTimer = 0;
let trafficEnabled = false;
let trafficTime = 0;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function makeBuilding(x, z, w, d) {
  const height = rand(6, 40);
  const geo = new THREE.BoxGeometry(w, height, d);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setHSL(0, 0, rand(0.25, 0.45)),
    roughness: 0.7,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, height / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const windows = [];
  const rows = Math.floor(height / 3);
  const cols = Math.floor(w / 2.4);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      if (Math.random() > 0.55) continue;
      windows.push({
        x: -w / 2 + 0.6 + j * 2.4,
        y: -height / 2 + 1.4 + i * 3,
        z: d / 2 + 0.05,
        lit: isNight && Math.random() > 0.35,
      });
    }
  }
  return { mesh, windows, height, x, z, w, d };
}

function generateCity() {
  const t0 = performance.now();
  while (scene.children.length > 4) scene.remove(scene.children[scene.children.length - 1]);

  const half = citySize / 2;
  const blocks = Math.floor(citySize / (gridSize + blockPadding));

  for (let i = 0; i < blocks; i++) {
    for (let j = 0; j < blocks; j++) {
      if (Math.random() > 0.75) continue;
      const cx = -half + gridSize / 2 + i * (gridSize + blockPadding);
      const cz = -half + gridSize / 2 + j * (gridSize + blockPadding);
      const w = rand(3, gridSize - 1);
      const d = rand(3, gridSize - 1);
      const b = makeBuilding(cx, cz, w, d);
      buildings.push(b);
      scene.add(b.mesh);

      for (const win of b.windows) {
        const geo = new THREE.PlaneGeometry(0.8, 1.1);
        const mat = new THREE.MeshBasicMaterial({ color: isNight && win.lit ? 0xffe5a3 : 0x11151b });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(b.mesh.position.x + win.x, win.y, b.mesh.position.z + win.z);
        m.lookAt(0, win.y, -20);
        scene.add(m);
      }
    }
  }

  // streets
  const streetGeo = new THREE.PlaneGeometry(citySize + 10, citySize + 10);
  const streetMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.95 });
  const street = new THREE.Mesh(streetGeo, streetMat);
  street.rotation.x = -Math.PI / 2;
  street.position.y = 0.05;
  street.receiveShadow = true;
  scene.add(street);

  // landmarks
  const plazaGeo = new THREE.CylinderGeometry(6, 7, 0.6, 8);
  const plaza = new THREE.Mesh(plazaGeo, new THREE.MeshStandardMaterial({ color: 0xd4a056, flatShading: true }));
  plaza.position.set(15, 0.3, 15);
  plaza.receiveShadow = true;
  scene.add(plaza);

  const towerGeo = new THREE.BoxGeometry(7, 55, 7);
  const tower = new THREE.Mesh(towerGeo, new THREE.MeshStandardMaterial({ color: 0x3a3f4a, flatShading: true }));
  tower.position.set(-25, 27.5, -25);
  tower.castShadow = true;
  tower.receiveShadow = true;
  scene.add(tower);

  const parkGeo = new THREE.CircleGeometry(8, 8);
  const park = new THREE.Mesh(parkGeo, new THREE.MeshStandardMaterial({ color: 0x4a7c3f, flatShading: true }));
  park.rotation.x = -Math.PI / 2;
  park.position.set(-10, 0.15, 20);
  park.receiveShadow = true;
  scene.add(park);

  const renderTime = Math.round(performance.now() - t0);
  document.getElementById('stat-buildings').textContent = buildings.length;
  document.getElementById('stat-population').textContent = Math.round(buildings.length * 28);
  document.getElementById('stat-render').textContent = renderTime + 'ms';
}

function spawnTraffic() {
  for (const obj of traffic) scene.remove(obj.mesh);
  traffic.length = 0;
  if (!trafficEnabled) return;

  for (let i = 0; i < 40; i++) {
    const geo = new THREE.BoxGeometry(1.8, 0.8, 0.9);
    const color = new THREE.Color().setHSL(Math.random(), 0.6, 0.5);
    const mat = new THREE.MeshStandardMaterial({ color, flatShading: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    scene.add(mesh);
    traffic.push({
      mesh,
      x: rand(-55, 55),
      z: rand(-55, 55),
      vx: Math.random() > 0.5 ? rand(4, 10) : rand(-10, -4),
      vz: Math.random() > 0.5 ? rand(4, 10) : rand(-10, -4),
    });
  }
}

function updateTraffic(dt) {
  if (!trafficEnabled) return;
  for (const car of traffic) {
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    if (Math.abs(car.x) > 58) car.vx *= -1;
    if (Math.abs(car.z) > 58) car.vz *= -1;
    car.mesh.position.set(car.x, 0.6, car.z);
    car.mesh.rotation.y = Math.atan2(car.vx, car.vz);
  }
}

function setNight(night) {
  isNight = night;
  if (isNight) {
    scene.background = new THREE.Color(0x080b12);
    scene.fog = new THREE.Fog(0x080b12, 50, 180);
    sun.intensity = 0.2;
    sun.color = new THREE.Color(0x8899cc);
  } else {
    scene.background = new THREE.Color(0x11151b);
    scene.fog = new THREE.Fog(0x11151b, 60, 200);
    sun.intensity = 1.4;
    sun.color = new THREE.Color(0xfff3d1);
  }
}

function applyQuake(dt) {
  if (quakeTimer > 0) {
    quakeTimer -= dt;
    const amp = Math.max(0, quakeTimer / 3) * 0.6;
    camera.position.x += (Math.random() - 0.5) * amp;
    camera.position.y += (Math.random() - 0.5) * amp * 0.5;
    camera.position.z += (Math.random() - 0.5) * amp;
    camera.lookAt(0, 0, 0);
    for (const b of buildings) {
      b.mesh.rotation.z = (Math.random() - 0.5) * amp * 0.15;
      b.mesh.rotation.x = (Math.random() - 0.5) * amp * 0.1;
    }
  } else {
    camera.position.set(0, 60, 80);
    camera.lookAt(0, 0, 0);
    for (const b of buildings) {
      b.mesh.rotation.set(0, 0, 0);
    }
  }
}

let last = performance.now();
let frames = 0;
let fpsTime = 0;
let currentFps = 0;

function update(dt) {
  frames++;
  fpsTime += dt;
  if (fpsTime >= 1) {
    currentFps = Math.round(frames / fpsTime);
    frames = 0;
    fpsTime = 0;
    document.getElementById('fps').textContent = 'FPS ' + currentFps;
  }

  updateTraffic(dt);
  applyQuake(dt);
  renderer.render(scene, camera);
}

function loop() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt);
  requestAnimationFrame(loop);
}

document.getElementById('btn-regen').addEventListener('click', () => {
  buildings.length = 0;
  generateCity();
  if (trafficEnabled) spawnTraffic();
});

document.getElementById('btn-daynight').addEventListener('click', () => {
  setNight(!isNight);
  generateCity();
  if (trafficEnabled) spawnTraffic();
});

document.getElementById('btn-quake').addEventListener('click', () => {
  quakeTimer = 3;
  const badge = document.getElementById('quake-badge');
  badge.classList.remove('hidden');
  setTimeout(() => badge.classList.add('hidden'), 3000);
});

document.getElementById('btn-traffic').addEventListener('click', () => {
  trafficEnabled = !trafficEnabled;
  spawnTraffic();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

generateCity();
loop();
