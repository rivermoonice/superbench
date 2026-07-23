/* =========================================================
   Yingzao Fashi Assembly — Opus 4.8 Benchmark
   Five-bay Tang timber hall (佛堂 / Foguang-style), built
   from the ground up following the 1103 Song dynasty text.
   Assembly order: 立柱 → 安枋 → 架梁 → 斗拱 → 屋面
   ========================================================= */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/* ─── DOM refs ─── */
const canvas       = document.getElementById("scene");
const loadingEl    = document.getElementById("loading");
const playBtn      = document.getElementById("playButton");
const pauseBtn     = document.getElementById("pauseButton");
const stepBtn      = document.getElementById("stepButton");
const resetBtn     = document.getElementById("resetButton");
const ageRange     = document.getElementById("ageRange");
const ageValue     = document.getElementById("ageValue");
const xrayBtn      = document.getElementById("xrayButton");
const xrayState    = document.getElementById("xrayState");
const stageList    = document.getElementById("stageList");
const stageNum     = document.getElementById("stageNumber");
const stageNarr    = document.getElementById("stageDescription");
const stageCh      = document.getElementById("stageChinese");
const progressFill = document.getElementById("progressFill");
const progressVal  = document.getElementById("progressValue");
const progressTrack = document.getElementById("progressTrack");
const memberCountEl = document.getElementById("memberCount");
const tooltip      = document.getElementById("componentTooltip");
const tooltipStage = document.getElementById("tooltipStage");
const tooltipCN    = document.getElementById("tooltipChinese");
const tooltipPY    = document.getElementById("tooltipPinyin");
const tooltipEN    = document.getElementById("tooltipEnglish");
const tooltipDesc  = document.getElementById("tooltipDescription");
const componentList = document.getElementById("componentList");
const statusText   = document.getElementById("statusText");

/* ─── Stage data ─── */
const STAGES = [
  { cn: "立柱", en: "Erect columns and establish the bay grid.", s: 1 },
  { cn: "安枋", en: "Place tie-beams to lock the frame.",      s: 2 },
  { cn: "架梁", en: "Install main beams and purlins.",         s: 3 },
  { cn: "斗拱", en: "Assemble and place dougong bracket sets.", s: 4 },
  { cn: "屋面", en: "Lay the rafters, then close the hall beneath sweeping tile planes.", s: 5 },
];

/* ─── Component catalog (lexicon) ─── */
const INFO = {
  column:  { cn: "柱",     py: "zhù",     en: "Columns",     desc: "Vertical timber posts on stone plinths carry every roof load down into the platform." },
  fang:    { cn: "枋",     py: "fāng",    en: "Tie-beams",   desc: "Horizontal architraves linking column tops lock the bay grid into one rigid frame." },
  beam:    { cn: "梁",     py: "liáng",   en: "Beams",       desc: "Deep beams span each bay and carry purlins and the whole roof above." },
  purlin:  { cn: "檩",     py: "lǐn",     en: "Purlins",     desc: "Longitudinal purlins ride beam tops and set the roof's gentle concave curve." },
  rafter:  { cn: "椽",     py: "chuán",   en: "Rafters",     desc: "Close-set rafters run from ridge to eave, projecting the deep protective overhang." },
  dougong: { cn: "斗拱",   py: "dǒugǒng", en: "Bracket sets",desc: "Interlocking blocks and arms cantilever the great eaves outward — no nails anywhere." },
  roof:    { cn: "屋面",   py: "wūmián",  en: "Roof planes", desc: "Layered grey tile planes shed monsoon rain far clear of the timber frame." },
  wall:    { cn: "壁板",   py: "bìbǎn",   en: "Walls",       desc: "Plaster infill and lattice doors close the hall — they carry no structural load." },
};

/* ─── Architecture constants (五開間殿 · 5-bay main hall) ─── */
const BAY_X   = [-7.8, -3.9, 0, 3.9, 7.8];
const ROW_Z   = [-3.6, 3.6];
const PLAT_Y  = 0.95;
const COL_H   = 5.6;
const COL_TOP = PLAT_Y + COL_H;
const EAVE_Z  = 7.2;
const EAVE_X  = 11.6;
const RIDGE_Y = 10.4;
const RIDGE_X = 0;
const EAVE_Y  = 6.75;
const FANG_Y1 = 6.25;
const FANG_Y2 = 8.3;

const PURLIN_Y = [0, 0.24, 0.52, 0.76, 1].map(t => EAVE_Y + (RIDGE_Y - EAVE_Y) * Math.pow(t, 0.72));

/* ─── WebGL Renderer ─── */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
} catch {
  document.getElementById("webglFallback").removeAttribute("hidden");
  loadingEl.classList.add("is-hidden");
  throw new Error("no-webgl");
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping       = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled  = true;
renderer.shadowMap.type     = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x0b0e0d);

/* ─── Scene ─── */
const scene = new THREE.Scene();
scene.fog   = new THREE.Fog(0x0b0e0d, 52, 140);

/* ─── Camera ─── */
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(36, 28, 54);
camera.lookAt(0, 5, 0);

/* ─── Orbit Controls ─── */
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 5, 0);
controls.enablePan    = false;
controls.minDistance  = 18;
controls.maxDistance  = 120;
controls.minPolarAngle = 0.18;
controls.maxPolarAngle = Math.PI * 0.54;
controls.enableDamping  = true;
controls.dampingFactor  = 0.07;

/* ─── Lights (museum ambient) ─── */
const hemi = new THREE.HemisphereLight(0x8c846e, 0x1c1612, 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffd090, 2.1);
sun.position.set(-22, 38, 28);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left   = -22;
sun.shadow.camera.right  =  22;
sun.shadow.camera.top    =  22;
sun.shadow.camera.bottom = -22;
sun.shadow.camera.far    =  140;
sun.shadow.bias          = -0.0005;
scene.add(sun);

const fill = new THREE.DirectionalLight(0x7090b8, 0.85);
fill.position.set(18, 22, -32);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xf0dcc0, 0.45);
rim.position.set(0, 12, -18);
scene.add(rim);

/* ─── Procedural Wood Texture ─── */
function makeWoodTex(seed) {
  seed = (seed === undefined) ? 13 : seed;
  const size = 256;
  const cv   = document.createElement("canvas");
  cv.width = cv.height = size;
  const g = cv.getContext("2d");

  let r = seed;
  const rng = function() {
    r = (r * 1664525 + 1013904223) >>> 0;
    return r / 0x100000000;
  };

  g.fillStyle = "#8a5030";
  g.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3 + rng() * 3) {
    const alpha = 0.06 + rng() * 0.14;
    g.strokeStyle = "rgba(30,16,7," + alpha + ")";
    g.lineWidth = 0.6 + rng();
    g.beginPath();
    g.moveTo(0, y + Math.sin(y * 0.07) * 4);
    g.bezierCurveTo(rng() * size, y + 40, rng() * size, y + 100, rng() * 6 - 3, size + 4);
    g.stroke();
  }

  for (let i = 0; i < 120; i++) {
    if (rng() > 0.55) continue;
    g.strokeStyle = "rgba(210,160,110," + (0.04 + rng() * 0.08) + ")";
    g.lineWidth = 0.5 + rng();
    g.beginPath();
    const x = rng() * size;
    g.ellipse(x, rng() * size, rng() * 14, rng() * 3, rng() * Math.PI, 0, Math.PI * 2);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

const woodTex = makeWoodTex(13);

/* ─── Materials ─── */
const matWood = new THREE.MeshStandardMaterial({
  map: woodTex,
  color: new THREE.Color(0.72, 0.45, 0.27),
  roughness: 0.72,
  metalness: 0.0,
});
const matRed = new THREE.MeshStandardMaterial({
  color: new THREE.Color(0.62, 0.22, 0.17),
  roughness: 0.68,
});
const matTile = new THREE.MeshStandardMaterial({
  color: new THREE.Color(0.24, 0.27, 0.30),
  roughness: 0.88,
  metalness: 0.02,
});
const matStone = new THREE.MeshStandardMaterial({
  color: new THREE.Color(0.40, 0.38, 0.34),
  roughness: 0.96,
});
const matPlaster = new THREE.MeshStandardMaterial({
  color: new THREE.Color(0.78, 0.70, 0.58),
  roughness: 0.88,
  transparent: true,
  opacity: 0.92,
});
const matJoint = new THREE.MeshBasicMaterial({ color: 0xf5d890 });

/* ─── X-ray config ─── */
const XRAY_OPAQUE = ["column", "fang", "beam", "purlin", "rafter", "dougong"];
const XRAY_TRANS  = ["roof", "wall"];
let   xrayActive  = false;

/* ─── Assembly state ─── */
const assembly = {
  playing:  false,
  progress: 5,
  stage:    5,
  age:      18,
};

const parts = [];

function makePart(geo, mat, key, stage, finalPos, startOff, rotZ) {
  const mesh = new THREE.Mesh(geo, mat.clone());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = {
    key:    key,
    info:   INFO[key],
    stage:  stage,
    finalPos:  finalPos.clone(),
    startPos:  finalPos.clone().add(startOff || new THREE.Vector3(0, -24, 0)),
    rotZ: rotZ || 0,
  };
  mesh.position.copy(mesh.userData.startPos);
  if (rotZ) mesh.rotation.z = rotZ;
  scene.add(mesh);
  parts.push(mesh);
  return mesh;
}

/* ─── Platform / 基座 ─── */
function buildPlatform() {
  const base = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, 18), matStone);
  base.position.set(0, 0.28, 0);
  base.receiveShadow = true;
  scene.add(base);

  const top = new THREE.Mesh(new THREE.BoxGeometry(27.4, 0.4, 17.4), matStone);
  top.position.set(0, PLAT_Y - 0.2, 0);
  top.receiveShadow = true;
  scene.add(top);

  const edgeGeo = new THREE.BoxGeometry(27.6, 0.14, 0.18);
  for (const z of [-8.7, 8.7]) {
    const e = new THREE.Mesh(edgeGeo, matStone);
    e.position.set(0, PLAT_Y + 0.07, z);
    scene.add(e);
  }
  const edgeGeoZ = new THREE.BoxGeometry(0.18, 0.14, 17.6);
  for (const x of [-13.7, 13.7]) {
    const e = new THREE.Mesh(edgeGeoZ, matStone);
    e.position.set(x, PLAT_Y + 0.07, 0);
    scene.add(e);
  }

  const grid = new THREE.GridHelper(26, 13, 0x5a5244, 0x3a342c);
  grid.position.set(0, PLAT_Y + 0.01, 0);
  scene.add(grid);
}

/* ─── Columns / 柱 ─── */
function buildColumns() {
  const colGeo = new THREE.CylinderGeometry(0.55, 0.62, COL_H, 22);
  for (const x of BAY_X) {
    for (const z of ROW_Z) {
      makePart(
        colGeo, matWood, "column", 1,
        new THREE.Vector3(x, PLAT_Y + COL_H * 0.5, z),
        new THREE.Vector3(x > 0 ? 28 : -28, 0, z > 0 ? 22 : -22)
      );
    }
  }
  const plinthGeo = new THREE.BoxGeometry(1.5, 0.38, 1.5);
  for (const x of BAY_X) {
    for (const z of ROW_Z) {
      const p = new THREE.Mesh(plinthGeo, matStone);
      p.position.set(x, PLAT_Y - 0.19, z);
      p.receiveShadow = true;
      scene.add(p);
    }
  }
}

/* ─── Tie-beams / 枋 ─── */
function buildFang() {
  for (const z of ROW_Z) {
    for (const fy of [FANG_Y1, FANG_Y2]) {
      makePart(
        new THREE.BoxGeometry(EAVE_X * 2 + 0.5, 0.72, 0.72), matRed, "fang", 2,
        new THREE.Vector3(0, fy, z),
        new THREE.Vector3(z > 0 ? 0 : -80, 0, 0)
      );
    }
  }
  for (const bx of [-3.9, 3.9]) {
    makePart(
      new THREE.BoxGeometry(0.72, 0.72, EAVE_Z * 2 + 0.5), matRed, "fang", 2,
      new THREE.Vector3(bx, FANG_Y1, 0),
      new THREE.Vector3(0, 0, -80)
    );
  }
}

/* ─── Main beams / 梁 + Purlins / 檩 ─── */
function buildBeams() {
  for (const bx of BAY_X) {
    makePart(
      new THREE.BoxGeometry(1.05, 1.35, EAVE_Z * 2 - 0.6), matWood, "beam", 3,
      new THREE.Vector3(bx, COL_TOP + 0.65, 0),
      new THREE.Vector3(0, -30, 0)
    );
  }

  const purlinXs = [-7.8, -3.9, 0, 3.9, 7.8];
  for (let pi = 0; pi < 5; pi++) {
    const px = purlinXs[pi];
    const py = PURLIN_Y[pi];
    makePart(
      new THREE.BoxGeometry(0.6, 0.6, EAVE_Z * 2 + 1.2), matWood, "purlin", 3,
      new THREE.Vector3(px, py, 0),
      new THREE.Vector3(0, -30, 0)
    );
  }

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, EAVE_Z * 2 - 0.4), matWood);
  ridge.position.set(RIDGE_X, RIDGE_Y, 0);
  ridge.castShadow = true;
  scene.add(ridge);
}

/* ─── Dougong / 斗拱 ─── */
function buildDougong() {
  function makeSet(x, z) {
    const group = new THREE.Group();

    for (let tier = 0; tier < 3; tier++) {
      const y  = tier * 0.82;
      const hw = 2.4 - tier * 0.42;

      const armFB = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.58, 0.68), matRed.clone());
      armFB.position.set(0, y, 0);
      armFB.castShadow = true;
      group.add(armFB);

      const armLR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, hw * 2), matWood.clone());
      armLR.position.set(0, y, 0);
      armLR.castShadow = true;
      group.add(armLR);

      const block = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.62), matRed.clone());
      block.position.set(0, y, 0);
      group.add(block);
    }

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 1.8), matRed.clone());
    cap.position.y = -0.27;
    group.add(cap);

    const mesh = new THREE.Group();
    mesh.add(group);
    mesh.userData = {
      key:     "dougong",
      info:    INFO.dougong,
      stage:   4,
      finalPos:  new THREE.Vector3(x, COL_TOP + 0.55, z),
      startPos:  new THREE.Vector3(x, COL_TOP + 0.55, z + 48),
      rotZ:     0,
    };
    mesh.position.copy(mesh.userData.startPos);
    scene.add(mesh);
    parts.push(mesh);
    return mesh;
  }

  for (const x of BAY_X) {
    for (const z of ROW_Z) {
      makeSet(x, z);
    }
  }
}

/* ─── Rafters / 椽 ─── */
function buildRafters() {
  const numR = 22;
  for (let ri = 0; ri < numR; ri++) {
    const t  = ri / (numR - 1);
    const rx = -11.6 + t * 23.2;
    const ry = EAVE_Y + (RIDGE_Y - EAVE_Y) * Math.pow(t, 0.72) + 0.38;
    makePart(
      new THREE.BoxGeometry(0.28, 0.38, EAVE_Z * 2 + 0.6), matWood, "rafter", 5,
      new THREE.Vector3(rx, ry, 0),
      new THREE.Vector3(0, 30, 0)
    );
  }
}

/* ─── Roof planes / 屋面 ─── */
function buildRoof() {
  const halfLen = EAVE_Z * 1.18;
  const width   = EAVE_X * 2.18;

  const nMesh = makePart(
    new THREE.BoxGeometry(width, 0.55, halfLen), matTile, "roof", 5,
    new THREE.Vector3(0, EAVE_Y + 0.55 * 0.5, -halfLen * 0.38),
    new THREE.Vector3(0, -32, -80)
  );
  nMesh.userData.rotZ = Math.atan2(RIDGE_Y - EAVE_Y, EAVE_X);

  const sMesh = makePart(
    new THREE.BoxGeometry(width, 0.55, halfLen), matTile, "roof", 5,
    new THREE.Vector3(0, EAVE_Y + 0.55 * 0.5, halfLen * 0.38),
    new THREE.Vector3(0, -32, 80)
  );
  sMesh.userData.rotZ = -Math.atan2(RIDGE_Y - EAVE_Y, EAVE_X);

  for (const ez of [-halfLen, halfLen]) {
    makePart(
      new THREE.BoxGeometry(width, 0.55, 0.38), matTile, "roof", 5,
      new THREE.Vector3(0, EAVE_Y + 0.28, ez),
      new THREE.Vector3(0, -32, ez > 0 ? 80 : -80)
    );
  }

  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, halfLen * 2.06), matTile);
  ridgeCap.position.set(0, RIDGE_Y + 0.32, 0);
  ridgeCap.castShadow = true;
  scene.add(ridgeCap);

  for (const ex of [-EAVE_X, EAVE_X]) {
    makePart(
      new THREE.BoxGeometry(1.8, 0.55, 0.55), matTile, "roof", 5,
      new THREE.Vector3(ex * 1.14, EAVE_Y + 0.28, 0),
      new THREE.Vector3(ex > 0 ? 40 : -40, 30, 0)
    );
  }
}

/* ─── Walls / 壁板 ─── */
function buildWalls() {
  for (const wz of [-5.4, 5.4]) {
    const wall = makePart(
      new THREE.BoxGeometry(24, COL_H * 0.72, 0.22), matPlaster.clone(), "wall", 5,
      new THREE.Vector3(0, PLAT_Y + COL_H * 0.36, wz),
      new THREE.Vector3(0, -20, wz > 0 ? 60 : -60)
    );
    wall.userData.xrayTarget = true;
  }
}

/* ─── Joint markers (mortise-and-tenon) ─── */
function buildJoints() {
  const jointGroup = new THREE.Group();
  const jGeo = new THREE.SphereGeometry(0.32, 10, 6);

  for (const x of BAY_X) {
    for (const z of ROW_Z) {
      for (const jy of [FANG_Y1, FANG_Y2, COL_TOP + 0.65]) {
        const j = new THREE.Mesh(jGeo, matJoint);
        j.position.set(x, jy, z);
        jointGroup.add(j);
      }
    }
  }

  jointGroup.visible = false;
  scene.add(jointGroup);
  return jointGroup;
}

const jointGroup = buildJoints();

/* ─── Ground plane ─── */
function buildGround() {
  const gGeo = new THREE.PlaneGeometry(220, 220, 1, 1);
  const gMat = new THREE.MeshStandardMaterial({ color: 0x1c1a16, roughness: 0.98 });
  const g = new THREE.Mesh(gGeo, gMat);
  g.rotation.x = -Math.PI / 2;
  g.position.y  = 0;
  g.receiveShadow = true;
  scene.add(g);
}

/* ─── Assemble the hall ─── */
buildGround();
buildPlatform();
buildColumns();
buildFang();
buildBeams();
buildDougong();
buildRafters();
buildRoof();
buildWalls();

const memberTotal = parts.length;
memberCountEl.textContent = memberTotal + " members";

/* ─── Animation lerp ─── */
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function updateAssembly() {
  for (let i = 0; i < parts.length; i++) {
    const mesh = parts[i];
    const stageStart = mesh.userData.stage - 1;
    const local = Math.max(0, Math.min(1, (assembly.progress - stageStart) / 0.85));
    const eased = easeInOutCubic(local);
    mesh.position.lerpVectors(mesh.userData.startPos, mesh.userData.finalPos, eased);
    if (mesh.userData.rotZ !== undefined) {
      mesh.rotation.z = mesh.userData.rotZ * eased;
    }
    mesh.visible = local > 0.04;
  }
}

function currentStage() {
  return Math.min(5, Math.max(1, Math.floor(assembly.progress) + 1));
}

/* ─── UI sync ─── */
function syncUI() {
  assembly.stage = currentStage();

  const pct = Math.round(((assembly.progress - 1) / 4) * 100);
  progressFill.style.width = pct + "%";
  progressVal.textContent  = pct + "%";
  progressTrack.setAttribute("aria-valuenow", pct);

  stageNum.textContent = assembly.stage;

  const items = stageList.querySelectorAll("li");
  for (let i = 0; i < items.length; i++) {
    const li = items[i];
    const s  = i + 1;
    li.classList.remove("is-active", "is-complete");
    if (s < assembly.stage) li.classList.add("is-complete");
    if (s === assembly.stage) li.classList.add("is-active");
  }

  const sd = STAGES[assembly.stage - 1];
  stageCh.textContent     = sd.cn;
  stageNarr.textContent   = sd.en;

  statusText.textContent = assembly.progress >= 5 ? "Assembly complete" : "Stage " + assembly.stage + " of 5";

  ageValue.textContent = assembly.age;

  xrayBtn.setAttribute("aria-pressed", String(xrayActive));
  xrayState.textContent = xrayActive ? "On" : "Off";
}

/* ─── Age erosion ─── */
function applyAge(val) {
  assembly.age = val;
  const t = val / 100;

  matWood.color.setRGB(
    0.72 - t * 0.36,
    0.45 - t * 0.22,
    0.27 - t * 0.14
  );
  matWood.roughness = 0.58 + t * 0.38;

  matRed.color.setRGB(
    0.62 - t * 0.28,
    0.22 - t * 0.10,
    0.17 - t * 0.09
  );
  matRed.roughness = 0.60 + t * 0.34;

  matTile.color.setRGB(
    0.24 - t * 0.05,
    0.27 - t * 0.06,
    0.30 - t * 0.05
  );
  matTile.roughness = 0.82 + t * 0.15;

  for (let i = 0; i < parts.length; i++) {
    const mesh = parts[i];
    const warp = 1 + Math.sin(mesh.id * 1.7) * t * 0.028;
    mesh.scale.setScalar(warp);
  }

  syncUI();
}

/* ─── X-ray mode ─── */
function toggleXray() {
  xrayActive = !xrayActive;
  jointGroup.visible = xrayActive;
  document.body.classList.toggle("is-xray", xrayActive);

  const transOpacity = xrayActive ? 0.12 : 1.0;

  for (let i = 0; i < parts.length; i++) {
    const mesh = parts[i];
    const isTrans = XRAY_TRANS.indexOf(mesh.userData.key) !== -1;
    if (mesh.isGroup) {
      mesh.traverse(function(child) {
        if (child.isMesh && child.material) {
          if (!child.material.transparent) {
            child.material = child.material.clone();
            child.material.transparent = true;
          }
          child.material.opacity   = isTrans ? transOpacity : 1.0;
          child.material.depthWrite = !xrayActive;
        }
      });
    } else {
      if (!mesh.material.transparent) {
        mesh.material = mesh.material.clone();
        mesh.material.transparent = true;
      }
      mesh.material.opacity    = isTrans ? transOpacity : 1.0;
      mesh.material.depthWrite = !xrayActive;
    }
  }
  syncUI();
}

/* ─── Raycasting / hover ─── */
const raycaster = new THREE.Raycaster();
const pointer   = new THREE.Vector2();
let   hoveredKey = null;

function onMouseMove(e) {
  const rect = canvas.getBoundingClientRect();
  pointer.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
  pointer.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
}

function updateHover() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(parts, true);
  let hit = hits[0] ? hits[0].object : null;
  while (hit && !hit.userData.info) hit = hit.parent;

  const key = (hit && hit.userData.key) ? hit.userData.key : null;

  if (key !== hoveredKey) {
    hoveredKey = key;

    if (key && INFO[key]) {
      const info = hit.userData.info;
      tooltipStage.textContent = "Stage " + hit.userData.stage + " \u00b7 " + hit.userData.key;
      tooltipCN.textContent    = info.cn;
      tooltipPY.textContent    = info.py;
      tooltipEN.textContent    = info.en;
      tooltipDesc.textContent  = info.desc;
      tooltip.classList.add("is-visible");
    } else {
      tooltip.classList.remove("is-visible");
    }

    const compItems = componentList.querySelectorAll("li");
    for (let i = 0; i < compItems.length; i++) {
      compItems[i].classList.toggle("is-active", compItems[i].dataset.component === key);
    }
    componentList.classList.toggle("is-filtering", !!key);

    for (let i = 0; i < parts.length; i++) {
      const mesh = parts[i];
      const isHov = mesh.userData.key === key;
      const target = isHov ? 1.035 : 1.0;
      mesh.scale.setScalar(mesh.scale.x > 1.01 ? mesh.scale.x : target);
    }
  }

  if (key) {
    const ns = new THREE.Vector3(0, 3.2, 0);
    const wp = (hit.userData.finalPos || hit.getWorldPosition(new THREE.Vector3())).clone().add(ns).project(camera);
    const cx = (wp.x  * 0.5 + 0.5) * window.innerWidth;
    const cy = (-wp.y * 0.5 + 0.5) * window.innerHeight;
    const tx = Math.min(window.innerWidth  - 290, Math.max(14, cx + 16));
    const ty = Math.min(window.innerHeight -  80, Math.max(14, cy -  14));
    tooltip.style.left = tx + "px";
    tooltip.style.top  = ty + "px";
  }
}

/* ─── Component panel click ─── */
function setupComponentPanel() {
  const items = componentList.querySelectorAll("li");
  for (let i = 0; i < items.length; i++) {
    items[i].addEventListener("click", function() {
      const key = this.dataset.component;
      hoveredKey = key;

      const compItems = componentList.querySelectorAll("li");
      for (let j = 0; j < compItems.length; j++) {
        compItems[j].classList.toggle("is-active", compItems[j].dataset.component === key);
      }
      componentList.classList.add("is-filtering");

      if (key && INFO[key]) {
        const info = INFO[key];
        tooltipStage.textContent = "Stage \u00b7 " + key;
        tooltipCN.textContent    = info.cn;
        tooltipPY.textContent    = info.py;
        tooltipEN.textContent   = info.en;
        tooltipDesc.textContent = info.desc;
        tooltip.classList.add("is-visible");
      }

      for (let k = 0; k < parts.length; k++) {
        const mesh = parts[k];
        const isHov = mesh.userData.key === key;
        mesh.scale.setScalar(isHov ? 1.035 : 1.0);
      }
    });
  }
}

setupComponentPanel();

/* ─── Playback controls ─── */
function play() {
  assembly.playing = true;
  playBtn.classList.add("is-active");
  pauseBtn.classList.remove("is-active");
}

function pause() {
  assembly.playing = false;
  playBtn.classList.remove("is-active");
  pauseBtn.classList.add("is-active");
}

function stepForward() {
  pause();
  assembly.progress = Math.min(5, Math.ceil(assembly.progress));
  if (assembly.progress < 5) assembly.progress += 0.001;
  syncUI();
}

function reset() {
  pause();
  assembly.progress = 5;
  syncUI();
}

function scrubTo(e) {
  const rect = progressTrack.getBoundingClientRect();
  const pct  = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  assembly.progress = 1 + pct * 4;
  pause();
  syncUI();
}

playBtn.addEventListener("click",   play);
pauseBtn.addEventListener("click",  pause);
stepBtn.addEventListener("click",   stepForward);
resetBtn.addEventListener("click",  reset);
ageRange.addEventListener("input",  function() { applyAge(Number(ageRange.value)); });
xrayBtn.addEventListener("click",  toggleXray);

const stageButtons = stageList.querySelectorAll(".stage-item");
for (let i = 0; i < stageButtons.length; i++) {
  stageButtons[i].addEventListener("click", function() {
    const s = parseInt(this.dataset.stage, 10);
    assembly.progress = s;
    pause();
    syncUI();
  });
}

progressTrack.addEventListener("click", scrubTo);
progressTrack.addEventListener("keydown", function(e) {
  if (e.key === "ArrowRight") { assembly.progress = Math.min(5, assembly.progress + 0.2); syncUI(); }
  if (e.key === "ArrowLeft")  { assembly.progress = Math.max(1, assembly.progress - 0.2); syncUI(); }
});

/* keyboard shortcuts */
window.addEventListener("keydown", function(e) {
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space")  { e.preventDefault(); assembly.playing ? pause() : play(); }
  if (e.code === "KeyX")   toggleXray();
  if (e.code === "ArrowRight") { assembly.progress = Math.min(5, assembly.progress + 0.15); syncUI(); }
  if (e.code === "ArrowLeft")  { assembly.progress = Math.max(1, assembly.progress - 0.15); syncUI(); }
  if (e.code === "KeyR")   reset();
});

/* ─── Resize ─── */
window.addEventListener("resize", function() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

canvas.addEventListener("pointermove", function(e) { onMouseMove(e); updateHover(); });
canvas.addEventListener("pointerdown", onMouseMove);

/* ─── Animate ─── */
const clock = new THREE.Clock();
let   frames = 0, fpsAcc = 0;

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (assembly.playing && assembly.progress < 5) {
    assembly.progress = Math.min(5, assembly.progress + dt * 0.38);
    if (assembly.progress >= 5) {
      assembly.progress = 5;
      assembly.playing  = false;
      playBtn.classList.remove("is-active");
    }
    syncUI();
  }
  updateAssembly();

  controls.update();

  frames++;
  fpsAcc += dt;
  if (fpsAcc >= 1) {
    const fpsEl = document.getElementById("fps");
    if (fpsEl) fpsEl.textContent = frames + " fps";
    frames = 0;
    fpsAcc = 0;
  }

  renderer.render(scene, camera);
}

/* ─── Init ─── */
applyAge(Number(ageRange.value));
syncUI();
pauseBtn.classList.add("is-active");
animate();

requestAnimationFrame(function() {
  requestAnimationFrame(function() {
    loadingEl.classList.add("is-hidden");
  });
});
