import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SPEEDS = [0.25, 1, 5, 25, 100, 500, 2000, 10000];
const EPOCH = new Date('2000-01-01T12:00:00Z');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const bodies = [
  {
    name: 'Sun', color: '#f0a23a', radius: 3.2, period: 0, a: 0, e: 0, i: 0, node: 0, peri: 0, m0: 0,
    description: 'The central star contains almost all the mass in the solar system.', focusDistance: 19, texture: 'sun'
  },
  {
    name: 'Mercury', color: '#aaa49a', radius: 0.48, period: 87.969, a: 0.3871, e: 0.2056, i: 7.005, node: 48.331, peri: 29.125, m0: 174.796,
    description: 'The innermost planet follows the most eccentric orbit shown here.', focusDistance: 5, texture: 'rock'
  },
  {
    name: 'Venus', color: '#d7ae69', radius: 0.72, period: 224.701, a: 0.7233, e: 0.0068, i: 3.395, node: 76.680, peri: 54.884, m0: 50.115,
    description: 'A cloud-covered world with an orbit that is nearly circular.', focusDistance: 6, texture: 'cloud'
  },
  {
    name: 'Earth', color: '#4f88b7', radius: 0.76, period: 365.256, a: 1.0000, e: 0.0167, i: 0.000, node: -11.261, peri: 114.208, m0: 357.517,
    description: 'Our ocean world completes one orbit every 365.26 Earth days.', focusDistance: 6, texture: 'earth'
  },
  {
    name: 'Mars', color: '#b65d3d', radius: 0.59, period: 686.980, a: 1.5237, e: 0.0934, i: 1.850, node: 49.558, peri: 286.502, m0: 19.373,
    description: 'Iron-rich terrain gives the fourth planet its rust-red color.', focusDistance: 5.5, texture: 'rock'
  },
  {
    name: 'Jupiter', color: '#c59c76', radius: 1.72, period: 4332.589, a: 5.2028, e: 0.0489, i: 1.303, node: 100.464, peri: 273.867, m0: 20.020,
    description: 'The largest planet moves through one orbit in almost twelve years.', focusDistance: 10, texture: 'bands'
  },
  {
    name: 'Saturn', color: '#d4bb7f', radius: 1.48, period: 10759.22, a: 9.5388, e: 0.0565, i: 2.489, node: 113.665, peri: 339.392, m0: 317.020,
    description: 'A low-density gas giant encircled by a broad system of icy rings.', focusDistance: 11, texture: 'bands', rings: true
  },
  {
    name: 'Uranus', color: '#83c5ca', radius: 1.06, period: 30688.5, a: 19.1914, e: 0.0472, i: 0.773, node: 74.006, peri: 96.999, m0: 142.239,
    description: 'An ice giant rotating on its side far beyond Saturn.', focusDistance: 8, texture: 'ice'
  },
  {
    name: 'Neptune', color: '#4267b9', radius: 1.03, period: 60182, a: 30.0611, e: 0.0086, i: 1.770, node: 131.784, peri: 273.187, m0: 256.228,
    description: 'The outermost major planet takes about 165 years to orbit the Sun.', focusDistance: 8, texture: 'ice'
  }
];

const el = {
  viewport: document.querySelector('#viewport'),
  labels: document.querySelector('#labels'),
  simDate: document.querySelector('#sim-date'),
  fps: document.querySelector('#fps'),
  bodyList: document.querySelector('#body-list'),
  selectedName: document.querySelector('#selected-name'),
  selectedDescription: document.querySelector('#selected-description'),
  selectedPeriod: document.querySelector('#selected-period'),
  selectedDistance: document.querySelector('#selected-distance'),
  selectedInclination: document.querySelector('#selected-inclination'),
  selectedSwatch: document.querySelector('#selected-swatch'),
  focusSelected: document.querySelector('#focus-selected'),
  playToggle: document.querySelector('#play-toggle'),
  speedRange: document.querySelector('#speed-range'),
  speedOutput: document.querySelector('#speed-output'),
  resetButton: document.querySelector('#reset-button'),
  helpButton: document.querySelector('#help-button'),
  helpClose: document.querySelector('#help-close'),
  helpDialog: document.querySelector('#help-dialog'),
  loading: document.querySelector('#loading'),
  errorState: document.querySelector('#error-state'),
  announcement: document.querySelector('#announcement')
};

let scene;
let camera;
let renderer;
let controls;
let clock;
let starField;
let milkyWay;
let sunMaterial;
let simDays = 0;
let speedIndex = 3;
let isPlaying = !reducedMotion;
let selectedIndex = 3;
let following = false;
let focusBlend = 0;
let focusDistance = bodies[selectedIndex].focusDistance;
let lastSelectedPosition = new THREE.Vector3();
let lastDateUpdate = 0;
let fpsFrames = 0;
let fpsTime = 0;
let pointerDown = null;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const selectable = [];
const temporaryPosition = new THREE.Vector3();
const projectedPosition = new THREE.Vector3();

function seededRandom(seed = 12491) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function gaussian(random) {
  const u = Math.max(0.000001, random());
  const v = Math.max(0.000001, random());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}

function displaySemiMajorAxis(au) {
  return 8 + 15 * Math.sqrt(au);
}

function solveEccentricAnomaly(meanAnomaly, eccentricity) {
  let eccentricAnomaly = meanAnomaly;
  for (let iteration = 0; iteration < 6; iteration += 1) {
    eccentricAnomaly -= (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) /
      (1 - eccentricity * Math.cos(eccentricAnomaly));
  }
  return eccentricAnomaly;
}

function orbitalPosition(body, elapsedDays, target) {
  if (!body.period) return target.set(0, 0, 0);

  const mean = ((body.m0 * DEG + TAU * elapsedDays / body.period) % TAU + TAU) % TAU;
  const eccentricAnomaly = solveEccentricAnomaly(mean, body.e);
  const trueAnomaly = 2 * Math.atan2(
    Math.sqrt(1 + body.e) * Math.sin(eccentricAnomaly / 2),
    Math.sqrt(1 - body.e) * Math.cos(eccentricAnomaly / 2)
  );
  const radius = displaySemiMajorAxis(body.a) * (1 - body.e * Math.cos(eccentricAnomaly));
  const node = body.node * DEG;
  const inclination = body.i * DEG;
  const angle = body.peri * DEG + trueAnomaly;
  const cosNode = Math.cos(node);
  const sinNode = Math.sin(node);
  const cosAngle = Math.cos(angle);
  const sinAngle = Math.sin(angle);
  const cosInclination = Math.cos(inclination);

  return target.set(
    radius * (cosNode * cosAngle - sinNode * sinAngle * cosInclination),
    radius * sinAngle * Math.sin(inclination),
    radius * (sinNode * cosAngle + cosNode * sinAngle * cosInclination)
  );
}

function makePlanetTexture(body, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);
  const base = new THREE.Color(body.color);
  const random = seededRandom(700 + index * 97);

  for (let y = 0; y < canvas.height; y += 1) {
    const latitude = (y / canvas.height - 0.5) * Math.PI;
    for (let x = 0; x < canvas.width; x += 1) {
      const longitude = x / canvas.width * TAU;
      const noise = (random() - 0.5) * 0.12;
      let factor = 0.86 + noise;

      if (body.texture === 'bands') {
        factor += Math.sin(latitude * 24 + Math.sin(longitude * 2) * 0.8) * 0.13;
        factor += Math.sin(latitude * 8) * 0.05;
      } else if (body.texture === 'earth') {
        const landSignal = Math.sin(longitude * 2.1 + Math.sin(latitude * 4)) +
          Math.cos(longitude * 4.4 - latitude * 3.2) * 0.55 + Math.sin(longitude * 7 + latitude * 5) * 0.23;
        if (landSignal > 0.58 && Math.abs(latitude) < 1.25) {
          base.setRGB(0.24, 0.43, 0.27);
          factor = 0.88 + noise;
        } else {
          base.set(body.color);
          factor = 0.76 + Math.cos(latitude) * 0.18 + noise;
        }
        if (Math.abs(latitude) > 1.18) { base.setRGB(0.84, 0.88, 0.87); factor = 1; }
      } else if (body.texture === 'cloud') {
        factor += Math.sin(longitude * 5 + latitude * 9) * 0.06 + Math.cos(latitude * 17) * 0.04;
      } else if (body.texture === 'rock') {
        factor += Math.sin(longitude * 9 + latitude * 7) * 0.07 + Math.cos(longitude * 17 - latitude * 11) * 0.04;
      } else if (body.texture === 'ice') {
        factor += Math.cos(latitude * 9) * 0.035;
      }

      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = Math.min(255, base.r * 255 * factor);
      image.data[offset + 1] = Math.min(255, base.g * 255 * factor);
      image.data[offset + 2] = Math.min(255, base.b * 255 * factor);
      image.data[offset + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeCoronaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(128, 128, 9, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255, 227, 145, 0.92)');
  gradient.addColorStop(0.12, 'rgba(244, 151, 52, 0.52)');
  gradient.addColorStop(0.42, 'rgba(220, 93, 32, 0.13)');
  gradient.addColorStop(1, 'rgba(220, 80, 24, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSun() {
  const group = new THREE.Group();
  sunMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vPosition;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 p = normalize(vPosition) * 8.0;
        float cells = noise(p + vec3(uTime * 0.055, 0.0, uTime * 0.025));
        cells += noise(p * 2.25 - vec3(0.0, uTime * 0.085, 0.0)) * 0.45;
        float rim = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 2.2);
        vec3 deep = vec3(0.92, 0.20, 0.045);
        vec3 bright = vec3(1.0, 0.79, 0.24);
        vec3 color = mix(deep, bright, smoothstep(0.18, 1.15, cells));
        color += rim * vec3(0.42, 0.08, 0.01);
        gl_FragColor = vec4(color, 1.0);
      }
    `
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(bodies[0].radius, 64, 40), sunMaterial);
  group.add(sphere);

  const corona = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeCoronaTexture(),
    color: 0xffb049,
    transparent: true,
    opacity: 0.67,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  corona.scale.setScalar(15.5);
  group.add(corona);
  group.userData.selectIndex = 0;
  sphere.userData.selectIndex = 0;
  bodies[0].object = group;
  selectable.push(group);
  scene.add(group);
}

function createOrbit(body) {
  const points = [];
  for (let step = 0; step < 256; step += 1) {
    orbitalPosition({ ...body, m0: 0 }, body.period * step / 256, temporaryPosition);
    points.push(temporaryPosition.clone());
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({
    color: 0x71818b,
    transparent: true,
    opacity: body.name === 'Earth' ? 0.28 : 0.16,
    depthWrite: false
  }));
  scene.add(line);
}

function createPlanets() {
  bodies.slice(1).forEach((body, arrayIndex) => {
    const index = arrayIndex + 1;
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      map: makePlanetTexture(body, index),
      roughness: body.texture === 'ice' ? 0.66 : 0.82,
      metalness: 0.0
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(body.radius, 36, 24), material);
    sphere.rotation.z = (body.name === 'Uranus' ? 82 : body.i * 0.12) * DEG;
    sphere.userData.selectIndex = index;
    group.userData.selectIndex = index;
    group.add(sphere);

    if (body.name === 'Earth') {
      const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(body.radius * 1.035, 32, 20),
        new THREE.MeshBasicMaterial({ color: 0x7db8df, transparent: true, opacity: 0.12, side: THREE.BackSide })
      );
      group.add(atmosphere);
    }

    if (body.rings) {
      const ringColors = [0xd8c28e, 0xa9956d, 0xe0cea1];
      ringColors.forEach((color, ringIndex) => {
        const inner = body.radius * (1.35 + ringIndex * 0.34);
        const outer = inner + body.radius * (ringIndex === 1 ? 0.28 : 0.19);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(inner, outer, 96),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.44 - ringIndex * 0.08, side: THREE.DoubleSide, depthWrite: false })
        );
        ring.rotation.x = Math.PI / 2;
        ring.rotation.z = 26.7 * DEG;
        ring.userData.selectIndex = index;
        group.add(ring);
      });
    }

    body.object = group;
    selectable.push(group);
    scene.add(group);
    createOrbit(body);
  });
}

function createStars() {
  const random = seededRandom(90210);
  const starCount = window.innerWidth < 760 ? 2600 : 5200;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const warm = new THREE.Color(0xf2d7b6);
  const cool = new THREE.Color(0xb8d0e7);
  const white = new THREE.Color(0xe8eef2);

  for (let index = 0; index < starCount; index += 1) {
    const radius = 210 + random() * 560;
    const theta = random() * TAU;
    const z = random() * 2 - 1;
    const planar = Math.sqrt(1 - z * z);
    positions[index * 3] = radius * planar * Math.cos(theta);
    positions[index * 3 + 1] = radius * z;
    positions[index * 3 + 2] = radius * planar * Math.sin(theta);
    const tone = random() < 0.14 ? (random() < 0.5 ? warm : cool) : white;
    const brightness = 0.48 + random() * 0.52;
    colors[index * 3] = tone.r * brightness;
    colors[index * 3 + 1] = tone.g * brightness;
    colors[index * 3 + 2] = tone.b * brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  starField = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.72,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.86,
    vertexColors: true,
    depthWrite: false
  }));
  scene.add(starField);

  const bandCount = window.innerWidth < 760 ? 900 : 1900;
  const bandPositions = new Float32Array(bandCount * 3);
  for (let index = 0; index < bandCount; index += 1) {
    const angle = random() * TAU;
    const radius = 260 + random() * 430;
    bandPositions[index * 3] = Math.cos(angle) * radius;
    bandPositions[index * 3 + 1] = gaussian(random) * 18;
    bandPositions[index * 3 + 2] = Math.sin(angle) * radius;
  }
  const bandGeometry = new THREE.BufferGeometry();
  bandGeometry.setAttribute('position', new THREE.BufferAttribute(bandPositions, 3));
  milkyWay = new THREE.Points(bandGeometry, new THREE.PointsMaterial({
    color: 0x91a4b2,
    size: 0.58,
    transparent: true,
    opacity: 0.2,
    depthWrite: false
  }));
  milkyWay.rotation.x = 58 * DEG;
  milkyWay.rotation.z = 18 * DEG;
  scene.add(milkyWay);
}

function buildInterface() {
  bodies.forEach((body, index) => {
    const button = document.createElement('button');
    button.className = 'body-button';
    button.type = 'button';
    button.dataset.index = String(index);
    button.setAttribute('aria-label', `Focus ${body.name}, keyboard shortcut ${index + 1}`);
    button.innerHTML = `<span class="body-dot" style="background:${body.color}" aria-hidden="true"></span><span>${body.name}</span><span class="body-key" aria-hidden="true">${index + 1}</span>`;
    button.addEventListener('click', () => selectBody(index, true));
    el.bodyList.append(button);

    const label = document.createElement('span');
    label.className = 'space-label';
    label.textContent = body.name;
    el.labels.append(label);
    body.label = label;
  });
  updateSelectedPanel();
  updatePlaybackInterface();
  updateSpeedInterface();
}

function updateSelectedPanel() {
  const body = bodies[selectedIndex];
  el.selectedName.textContent = body.name;
  el.selectedDescription.textContent = body.description;
  el.selectedPeriod.textContent = body.period ? `${body.period < 1000 ? body.period.toFixed(2) : Math.round(body.period).toLocaleString('en-US')} d` : 'Center';
  el.selectedDistance.textContent = body.a ? `${body.a.toFixed(3)} AU` : '0 AU';
  el.selectedInclination.textContent = `${body.i.toFixed(2)}°`;
  el.selectedSwatch.style.background = body.color;
  el.focusSelected.textContent = `Follow ${body.name}`;
  el.bodyList.querySelectorAll('.body-button').forEach((button, index) => {
    button.setAttribute('aria-current', index === selectedIndex ? 'true' : 'false');
  });
  bodies.forEach((item, index) => item.label.classList.toggle('is-selected', index === selectedIndex));
}

function updatePlaybackInterface() {
  el.playToggle.textContent = isPlaying ? 'Pause' : 'Play';
  el.playToggle.setAttribute('aria-pressed', isPlaying ? 'false' : 'true');
}

function updateSpeedInterface() {
  const speed = SPEEDS[speedIndex];
  el.speedRange.value = String(speedIndex);
  el.speedOutput.textContent = `${speed.toLocaleString('en-US')} ${speed === 1 ? 'day' : 'days'} / sec`;
}

function selectBody(index, moveCamera) {
  selectedIndex = index;
  const body = bodies[index];
  updateSelectedPanel();
  orbitalPosition(body, simDays, lastSelectedPosition);

  if (moveCamera) {
    following = true;
    focusBlend = reducedMotion ? 1 : 0;
    focusDistance = body.focusDistance;
    if (reducedMotion) placeCameraAtFocus(body);
  }
  el.announcement.textContent = `${body.name} selected. ${body.description}`;
}

function placeCameraAtFocus(body) {
  const position = orbitalPosition(body, simDays, temporaryPosition);
  const direction = camera.position.clone().sub(controls.target).normalize();
  if (direction.lengthSq() < 0.1) direction.set(0.55, 0.35, 1).normalize();
  camera.position.copy(position).addScaledVector(direction, focusDistance);
  controls.target.copy(position);
  controls.update();
  lastSelectedPosition.copy(position);
}

function togglePlayback() {
  isPlaying = !isPlaying;
  updatePlaybackInterface();
  el.announcement.textContent = isPlaying ? `Simulation playing at ${SPEEDS[speedIndex]} days per second.` : 'Simulation paused.';
}

function setSpeed(nextIndex) {
  speedIndex = THREE.MathUtils.clamp(nextIndex, 0, SPEEDS.length - 1);
  updateSpeedInterface();
  el.announcement.textContent = `Time rate ${SPEEDS[speedIndex]} days per second.`;
}

function resetEpoch() {
  simDays = 0;
  updateDate(true);
  bodies.forEach((body) => body.object.position.copy(orbitalPosition(body, simDays, temporaryPosition)));
  if (following) placeCameraAtFocus(bodies[selectedIndex]);
  el.announcement.textContent = 'Simulation reset to 1 January 2000.';
}

function updateDate(force = false) {
  const now = performance.now();
  if (!force && now - lastDateUpdate < 160) return;
  lastDateUpdate = now;
  const date = new Date(EPOCH.getTime() + simDays * 86400000);
  if (Number.isNaN(date.getTime())) {
    el.simDate.textContent = `${Math.round(2000 + simDays / 365.2425).toLocaleString('en-US')} CE`;
    el.simDate.removeAttribute('datetime');
    return;
  }
  const year = date.getUTCFullYear();
  const display = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
  el.simDate.textContent = year > 9999 ? `${Math.round(year).toLocaleString('en-US')} CE` : display;
  el.simDate.dateTime = date.toISOString().slice(0, 10);
}

function updateBodies(delta) {
  bodies.forEach((body, index) => {
    body.object.position.copy(orbitalPosition(body, simDays, temporaryPosition));
    if (index > 0) body.object.children[0].rotation.y += delta * (0.06 + index * 0.013);
  });
}

function updateCamera() {
  if (!following) return;
  const body = bodies[selectedIndex];
  const current = body.object.position;

  if (focusBlend < 1) {
    focusBlend = Math.min(1, focusBlend + 0.045);
    const eased = 1 - Math.pow(1 - focusBlend, 3);
    const direction = camera.position.clone().sub(controls.target).normalize();
    if (direction.lengthSq() < 0.1) direction.set(0.55, 0.35, 1).normalize();
    const desiredCamera = current.clone().addScaledVector(direction, focusDistance);
    camera.position.lerp(desiredCamera, 0.055 + eased * 0.06);
    controls.target.lerp(current, 0.07 + eased * 0.08);
  } else {
    const movement = current.clone().sub(lastSelectedPosition);
    camera.position.add(movement);
    controls.target.add(movement);
  }
  lastSelectedPosition.copy(current);
}

function updateLabels() {
  const width = el.viewport.clientWidth;
  const height = el.viewport.clientHeight;
  bodies.forEach((body) => {
    projectedPosition.copy(body.object.position).project(camera);
    const visible = projectedPosition.z > -1 && projectedPosition.z < 1 && Math.abs(projectedPosition.x) < 1.06 && Math.abs(projectedPosition.y) < 1.06;
    body.label.hidden = !visible;
    if (!visible) return;
    const x = (projectedPosition.x * 0.5 + 0.5) * width;
    const y = (-projectedPosition.y * 0.5 + 0.5) * height - body.radius * 1.4;
    body.label.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -115%)`;
  });
}

function updateFps(delta) {
  fpsFrames += 1;
  fpsTime += delta;
  if (fpsTime >= 0.55) {
    el.fps.textContent = String(Math.round(fpsFrames / fpsTime));
    fpsFrames = 0;
    fpsTime = 0;
  }
}

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  if (isPlaying) simDays += delta * SPEEDS[speedIndex];
  updateBodies(delta);
  updateCamera();
  controls.update(delta);
  updateLabels();
  updateDate();
  updateFps(delta);
  if (sunMaterial && !reducedMotion) sunMaterial.uniforms.uTime.value += delta;
  if (!reducedMotion) {
    starField.rotation.y += delta * 0.00018;
    milkyWay.rotation.y -= delta * 0.00008;
  }
  renderer.render(scene, camera);
}

function onResize() {
  const width = el.viewport.clientWidth;
  const height = el.viewport.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 760 ? 1.35 : 1.75));
  renderer.setSize(width, height, false);
}

function onPointerDown(event) {
  pointerDown = { x: event.clientX, y: event.clientY };
}

function onPointerUp(event) {
  if (!pointerDown || Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y) > 5) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(selectable, true)[0];
  if (!hit) return;
  let object = hit.object;
  while (object && object.userData.selectIndex === undefined) object = object.parent;
  if (object) selectBody(object.userData.selectIndex, true);
}

function bindEvents() {
  el.playToggle.addEventListener('click', togglePlayback);
  el.speedRange.addEventListener('input', () => setSpeed(Number(el.speedRange.value)));
  el.resetButton.addEventListener('click', resetEpoch);
  el.focusSelected.addEventListener('click', () => selectBody(selectedIndex, true));
  el.helpButton.addEventListener('click', () => el.helpDialog.showModal());
  el.helpClose.addEventListener('click', () => el.helpDialog.close());
  el.viewport.addEventListener('pointerdown', onPointerDown);
  el.viewport.addEventListener('pointerup', onPointerUp);
  window.addEventListener('resize', onResize, { passive: true });

  window.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLButtonElement) return;
    if (event.key === 'h' || event.key === 'H') {
      if (el.helpDialog.open) el.helpDialog.close(); else el.helpDialog.showModal();
      return;
    }
    if (el.helpDialog.open) return;
    if (event.code === 'Space') { event.preventDefault(); togglePlayback(); }
    else if (event.key === '[') setSpeed(speedIndex - 1);
    else if (event.key === ']') setSpeed(speedIndex + 1);
    else if (event.key === 'r' || event.key === 'R') resetEpoch();
    else if (/^[1-9]$/.test(event.key)) selectBody(Number(event.key) - 1, true);
  });
}

function init() {
  try {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030509);
    camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 1600);
    camera.position.set(54, 44, 92);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    el.viewport.prepend(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.055;
    controls.minDistance = 4;
    controls.maxDistance = 280;
    controls.screenSpacePanning = false;
    controls.zoomToCursor = true;
    controls.target.set(0, 0, 0);
    controls.update();

    clock = new THREE.Clock();
    scene.add(new THREE.HemisphereLight(0x4f6171, 0x08090c, 0.28));
    const sunlight = new THREE.PointLight(0xffddb0, 1550, 0, 1.7);
    scene.add(sunlight);

    createStars();
    createSun();
    createPlanets();
    buildInterface();
    updateBodies(0);
    updateDate(true);
    bindEvents();
    onResize();
    renderer.setAnimationLoop(animate);

    if (reducedMotion) el.announcement.textContent = 'Reduced motion is enabled. The simulation starts paused.';
    requestAnimationFrame(() => {
      el.loading.hidden = true;
      el.viewport.focus({ preventScroll: true });
    });
  } catch (error) {
    console.error(error);
    el.loading.hidden = true;
    el.errorState.hidden = false;
  }
}

init();
