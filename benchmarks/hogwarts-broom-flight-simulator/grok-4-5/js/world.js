/**
 * Procedural Hogwarts-style world: castle, stadium, lake, forest, terrain.
 * All geometry is local — no runtime texture fetches.
 */
import * as THREE from "three";
import { createRng } from "./utils.js";

const rng = createRng(42);

function rand(a = 0, b = 1) {
  return a + rng() * (b - a);
}

/** Add a few glowing window planes to a parent. */
function addWindows(parent, materials, positions) {
  const geo = new THREE.PlaneGeometry(0.35, 0.55);
  for (const p of positions) {
    const w = new THREE.Mesh(geo, materials.windowGlow);
    w.position.set(p[0], p[1], p[2]);
    if (p[3] !== undefined) w.rotation.y = p[3];
    parent.add(w);
  }
}

/** Single castle tower: cylinder + conical roof + optional battlements. */
function makeTower(materials, opts) {
  const {
    radius = 2.5,
    height = 18,
    roofHeight = 6,
    x = 0,
    y = 0,
    z = 0,
    dark = false,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius, height, 12),
    dark ? materials.stoneDark : materials.stone
  );
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Slight wider base ring
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.08, radius * 1.12, 1.2, 12),
    materials.stoneWarm
  );
  base.position.y = 0.6;
  base.castShadow = true;
  g.add(base);

  // Battlement ring
  const batt = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.05, radius * 1.05, 1.4, 12),
    materials.stoneDark
  );
  batt.position.y = height - 0.2;
  g.add(batt);

  // Merlons
  const merlonCount = 8;
  for (let i = 0; i < merlonCount; i++) {
    const a = (i / merlonCount) * Math.PI * 2;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.35, 1.1, radius * 0.28),
      materials.stoneDark
    );
    m.position.set(
      Math.cos(a) * radius * 0.95,
      height + 0.6,
      Math.sin(a) * radius * 0.95
    );
    m.lookAt(0, height + 0.6, 0);
    g.add(m);
  }

  // Conical roof
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 1.25, roofHeight, 12),
    dark ? materials.roofDark : materials.roof
  );
  roof.position.y = height + roofHeight * 0.45;
  roof.castShadow = true;
  g.add(roof);

  // Gold tip
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.12, 6, 6),
    materials.gold
  );
  tip.position.y = height + roofHeight * 0.9;
  g.add(tip);

  // Windows around tower
  const winH = [height * 0.25, height * 0.45, height * 0.65];
  for (const h of winH) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const w = new THREE.Mesh(
        new THREE.PlaneGeometry(0.45, 0.7),
        materials.windowGlow
      );
      w.position.set(Math.cos(a) * (radius + 0.02), h, Math.sin(a) * (radius + 0.02));
      w.lookAt(w.position.x * 2, h, w.position.z * 2);
      g.add(w);
    }
  }

  return g;
}

/** Keep / hall block with pitched roof (two roof slabs + ridge). */
function makeHall(materials, w, h, d, roofH) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    materials.stoneWarm
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Gabled roof: two slanted slabs
  const roofLen = d + 0.8;
  const roofWidth = w * 0.58;
  const pitch = Math.atan2(roofH, w / 2);
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(roofWidth, 0.55, roofLen),
      materials.roof
    );
    slab.position.set(side * (w * 0.28), h + roofH * 0.42, 0);
    slab.rotation.z = side * pitch;
    slab.castShadow = true;
    g.add(slab);
  }
  // Ridge beam
  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.35, roofLen + 0.2),
    materials.roofDark
  );
  ridge.position.set(0, h + roofH * 0.85, 0);
  g.add(ridge);

  // Windows along sides
  const cols = Math.max(3, Math.floor(w / 4));
  for (let i = 0; i < cols; i++) {
    const x = -w / 2 + 2 + (i * (w - 4)) / Math.max(1, cols - 1);
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(0.6, 1.1),
        materials.windowGlow
      );
      win.position.set(x, h * 0.45, side * (d / 2 + 0.02));
      if (side < 0) win.rotation.y = Math.PI;
      g.add(win);
    }
  }

  // Front tall windows
  for (let i = 0; i < 3; i++) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 1.8),
      materials.windowGlow
    );
    win.position.set(-3 + i * 3, h * 0.4, d / 2 + 0.02);
    g.add(win);
  }

  return g;
}

function buildCastle(materials) {
  const castle = new THREE.Group();
  castle.name = "Castle";
  // Center castle near origin, elevated on plateau
  const baseY = 8;

  // Main keep plateau
  const plateau = new THREE.Mesh(
    new THREE.BoxGeometry(72, 6, 55),
    materials.stoneDark
  );
  plateau.position.set(0, baseY - 1, -5);
  plateau.castShadow = true;
  plateau.receiveShadow = true;
  castle.add(plateau);

  // Outer curtain walls
  const wallMat = materials.stone;
  const walls = [
    { w: 70, h: 10, d: 2.5, x: 0, z: 20 },
    { w: 70, h: 10, d: 2.5, x: 0, z: -30 },
    { w: 2.5, h: 10, d: 52, x: -35, z: -5 },
    { w: 2.5, h: 10, d: 52, x: 35, z: -5 },
  ];
  for (const w of walls) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w.w, w.h, w.d),
      wallMat
    );
    mesh.position.set(w.x, baseY + w.h / 2, w.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    castle.add(mesh);
  }

  // Gatehouse
  const gate = new THREE.Mesh(
    new THREE.BoxGeometry(14, 14, 8),
    materials.stoneWarm
  );
  gate.position.set(0, baseY + 7, 22);
  gate.castShadow = true;
  castle.add(gate);

  const arch = new THREE.Mesh(
    new THREE.BoxGeometry(6, 7, 8.2),
    materials.stoneDark
  );
  arch.position.set(0, baseY + 3.5, 22);
  // use as dark recess — scale so it looks like opening
  castle.add(arch);

  // Main great hall
  const hall = makeHall(materials, 28, 14, 18, 8);
  hall.position.set(0, baseY, -2);
  castle.add(hall);

  // Side wings
  const wingL = makeHall(materials, 14, 10, 22, 5);
  wingL.position.set(-22, baseY, -4);
  castle.add(wingL);

  const wingR = makeHall(materials, 14, 10, 22, 5);
  wingR.position.set(22, baseY, -4);
  castle.add(wingR);

  // Courtyard floor
  const court = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.4, 18),
    materials.stoneWarm
  );
  court.position.set(0, baseY + 0.2, 10);
  court.receiveShadow = true;
  castle.add(court);

  // Tallest towers (visual centerpiece)
  castle.add(
    makeTower(materials, {
      radius: 3.2,
      height: 42,
      roofHeight: 12,
      x: -18,
      y: baseY,
      z: -18,
    })
  );
  castle.add(
    makeTower(materials, {
      radius: 3.5,
      height: 48,
      roofHeight: 14,
      x: 16,
      y: baseY,
      z: -20,
      dark: true,
    })
  );
  castle.add(
    makeTower(materials, {
      radius: 2.6,
      height: 32,
      roofHeight: 9,
      x: -28,
      y: baseY,
      z: 12,
    })
  );
  castle.add(
    makeTower(materials, {
      radius: 2.6,
      height: 30,
      roofHeight: 9,
      x: 28,
      y: baseY,
      z: 12,
    })
  );
  castle.add(
    makeTower(materials, {
      radius: 2.2,
      height: 26,
      roofHeight: 7,
      x: -12,
      y: baseY,
      z: 18,
    })
  );
  castle.add(
    makeTower(materials, {
      radius: 2.2,
      height: 28,
      roofHeight: 8,
      x: 12,
      y: baseY,
      z: 18,
    })
  );
  // Corner sentries on walls
  castle.add(
    makeTower(materials, {
      radius: 1.8,
      height: 18,
      roofHeight: 5,
      x: -34,
      y: baseY,
      z: 20,
    })
  );
  castle.add(
    makeTower(materials, {
      radius: 1.8,
      height: 18,
      roofHeight: 5,
      x: 34,
      y: baseY,
      z: 20,
    })
  );

  // Connecting sky-bridge between tall towers
  const skyBridge = new THREE.Mesh(
    new THREE.BoxGeometry(30, 1.2, 2.2),
    materials.stone
  );
  skyBridge.position.set(-1, baseY + 28, -19);
  skyBridge.castShadow = true;
  castle.add(skyBridge);

  // Bridge railings
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.8, 0.25),
      materials.stoneDark
    );
    rail.position.set(-1, baseY + 28.9, -19 + side * 1.1);
    castle.add(rail);
  }

  // Courtyard walkway arches
  for (let i = 0; i < 5; i++) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.6, 6, 8),
      materials.stone
    );
    col.position.set(-8 + i * 4, baseY + 3, 8);
    col.castShadow = true;
    castle.add(col);
  }
  const walk = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.6, 3),
    materials.stoneWarm
  );
  walk.position.set(0, baseY + 6.2, 8);
  castle.add(walk);

  return castle;
}

function buildStadium(materials) {
  const stadium = new THREE.Group();
  stadium.name = "Stadium";
  // Place SE of castle
  const cx = 110;
  const cz = 90;
  stadium.position.set(cx, 0, cz);

  // Pitch
  const pitch = new THREE.Mesh(
    new THREE.CylinderGeometry(38, 38, 0.6, 48),
    materials.grass
  );
  pitch.position.y = 0.3;
  pitch.receiveShadow = true;
  stadium.add(pitch);

  // Inner ring dirt
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(38, 2.5, 8, 48),
    materials.stoneWarm
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  stadium.add(ring);

  // Spectator stands — ring of elevated seating blocks
  const standCount = 16;
  for (let i = 0; i < standCount; i++) {
    const a = (i / standCount) * Math.PI * 2;
    const r = 48;
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(14, 8 + (i % 3) * 2, 10),
      materials.stone
    );
    stand.position.set(Math.cos(a) * r, 4 + (i % 3), Math.sin(a) * r);
    stand.lookAt(0, stand.position.y, 0);
    stand.castShadow = true;
    stand.receiveShadow = true;
    stadium.add(stand);

    // Seating tier
    const seats = new THREE.Mesh(
      new THREE.BoxGeometry(12, 3, 6),
      materials.wood
    );
    seats.position.set(
      Math.cos(a) * (r - 4),
      7 + (i % 3),
      Math.sin(a) * (r - 4)
    );
    seats.lookAt(0, seats.position.y, 0);
    stadium.add(seats);
  }

  // Tall spectator towers
  const towerAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  for (let i = 0; i < towerAngles.length; i++) {
    const a = towerAngles[i];
    const r = 58;
    const t = makeTower(materials, {
      radius: 2.4,
      height: 28 + i * 2,
      roofHeight: 8,
      x: Math.cos(a) * r,
      y: 0,
      z: Math.sin(a) * r,
      dark: i % 2 === 0,
    });
    stadium.add(t);
  }

  // Goal hoops — three per end
  function addHoops(x, zBase) {
    const heights = [6, 10, 14];
    for (let i = 0; i < 3; i++) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.3, heights[i] + 2, 8),
        materials.wood
      );
      pole.position.set(x, (heights[i] + 2) / 2, zBase + (i - 1) * 8);
      pole.castShadow = true;
      stadium.add(pole);

      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(1.6, 0.15, 8, 24),
        materials.hoopGold
      );
      hoop.position.set(x, heights[i] + 1.5, zBase + (i - 1) * 8);
      hoop.rotation.y = Math.PI / 2;
      stadium.add(hoop);
    }
  }
  addHoops(0, -28);
  addHoops(0, 28);

  // Banners on poles around stadium
  const banners = [
    materials.bannerRed,
    materials.bannerGreen,
    materials.bannerBlue,
    materials.bannerYellow,
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const r = 44;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.15, 14, 6),
      materials.woodDark
    );
    pole.position.set(Math.cos(a) * r, 7, Math.sin(a) * r);
    stadium.add(pole);

    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 4.5),
      banners[i % 4]
    );
    banner.position.set(
      Math.cos(a) * r + Math.cos(a + Math.PI / 2) * 1.2,
      9,
      Math.sin(a) * r + Math.sin(a + Math.PI / 2) * 1.2
    );
    banner.lookAt(0, 9, 0);
    stadium.add(banner);
  }

  // Center circle marking
  const center = new THREE.Mesh(
    new THREE.TorusGeometry(6, 0.2, 6, 32),
    materials.gold
  );
  center.rotation.x = Math.PI / 2;
  center.position.y = 0.65;
  stadium.add(center);

  return stadium;
}

function buildLake(materials) {
  const lake = new THREE.Group();
  lake.name = "Lake";

  // Main lake SW of castle
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(55, 48),
    materials.water
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(-70, 0.4, 55);
  water.receiveShadow = true;
  lake.add(water);

  // Shore ring
  const shore = new THREE.Mesh(
    new THREE.RingGeometry(54, 62, 48),
    materials.grassDark
  );
  shore.rotation.x = -Math.PI / 2;
  shore.position.set(-70, 0.35, 55);
  lake.add(shore);

  // Subtle highlight discs (shimmer stand-ins)
  const shimmers = new THREE.Group();
  shimmers.name = "LakeShimmer";
  for (let i = 0; i < 8; i++) {
    const h = new THREE.Mesh(
      new THREE.CircleGeometry(2 + rand(0, 3), 12),
      materials.moonMist.clone()
    );
    h.rotation.x = -Math.PI / 2;
    h.position.set(-70 + rand(-35, 35), 0.45, 55 + rand(-35, 35));
    h.userData.phase = rand(0, Math.PI * 2);
    shimmers.add(h);
  }
  lake.add(shimmers);

  return lake;
}

function buildBridge(materials) {
  const bridge = new THREE.Group();
  bridge.name = "StoneBridge";

  // Bridge from castle plateau toward lake
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(48, 1.2, 6),
    materials.stone
  );
  deck.position.set(-45, 6, 28);
  deck.rotation.y = 0.35;
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridge.add(deck);

  // Rails
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(48, 1.4, 0.4),
      materials.stoneDark
    );
    rail.position.set(-45, 7.2, 28 + side * 2.8);
    rail.rotation.y = 0.35;
    bridge.add(rail);
  }

  // Arches / pillars under bridge
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const x = -28 - t * 34;
    const z = 18 + t * 20;
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 6 + Math.sin(t * Math.PI) * 2, 2.5),
      materials.stoneDark
    );
    pillar.position.set(x, 3, z);
    pillar.castShadow = true;
    bridge.add(pillar);
  }

  // Secondary elevated path near castle gate
  const path = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.8, 5),
    materials.stoneWarm
  );
  path.position.set(0, 7.5, 32);
  path.receiveShadow = true;
  bridge.add(path);

  return bridge;
}

function makeTree(materials, scale = 1) {
  const g = new THREE.Group();
  const trunkH = 8 * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35 * scale, 0.55 * scale, trunkH, 6),
    materials.woodDark
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  g.add(trunk);

  // Twisted canopy layers
  const layers = 3 + Math.floor(rand(0, 2));
  for (let i = 0; i < layers; i++) {
    const r = (4.5 - i * 0.7) * scale * rand(0.85, 1.15);
    const h = (5 - i * 0.4) * scale;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 7),
      materials.grassDark
    );
    canopy.position.set(
      rand(-0.4, 0.4) * scale,
      trunkH * 0.55 + i * 2.2 * scale,
      rand(-0.4, 0.4) * scale
    );
    canopy.rotation.z = rand(-0.15, 0.15);
    canopy.rotation.x = rand(-0.1, 0.1);
    canopy.castShadow = true;
    g.add(canopy);
  }

  return g;
}

function buildForest(materials, reducedMotion) {
  const forest = new THREE.Group();
  forest.name = "ForbiddenForest";

  // Dense forest NW / W of castle
  const treeCount = reducedMotion ? 80 : 160;
  for (let i = 0; i < treeCount; i++) {
    const x = -90 + rand(-50, 40);
    const z = -40 + rand(-80, 30);
    // Clear a corridor for flight path through forest (roughly along x=-100..-60, z=-60..-20)
    // Leave gaps: skip trees too close to flight corridor centerline
    const corridorDist = Math.abs(z + 50) + Math.abs(x + 100) * 0.3;
    if (corridorDist < 8 && rand() > 0.25) continue;

    const scale = rand(0.7, 1.6);
    const tree = makeTree(materials, scale);
    tree.position.set(x, 0, z);
    tree.rotation.y = rand(0, Math.PI * 2);
    forest.add(tree);
  }

  // Extra dense wall of trees deeper in forest
  for (let i = 0; i < (reducedMotion ? 40 : 70); i++) {
    const x = -140 + rand(0, 40);
    const z = -100 + rand(0, 90);
    const tree = makeTree(materials, rand(1.0, 2.0));
    tree.position.set(x, 0, z);
    forest.add(tree);
  }

  // Glowing eyes / magical sparks
  const eyes = new THREE.Group();
  eyes.name = "ForestEyes";
  const eyeCount = reducedMotion ? 8 : 22;
  for (let i = 0; i < eyeCount; i++) {
    const pair = new THREE.Group();
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), materials.eyeGlow);
    const e2 = e1.clone();
    e1.position.x = -0.2;
    e2.position.x = 0.2;
    pair.add(e1, e2);
    pair.position.set(-100 + rand(-50, 30), 1.5 + rand(0, 4), -50 + rand(-60, 40));
    pair.userData.phase = rand(0, Math.PI * 2);
    eyes.add(pair);
  }
  forest.add(eyes);

  // Floating sparks
  const sparks = new THREE.Group();
  sparks.name = "ForestSparks";
  const sparkCount = reducedMotion ? 15 : 45;
  for (let i = 0; i < sparkCount; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.08 + rand(0, 0.08), 5, 4),
      materials.spark.clone()
    );
    s.material.opacity = 0.3 + rand(0, 0.5);
    s.position.set(-100 + rand(-45, 35), 2 + rand(0, 12), -50 + rand(-55, 35));
    s.userData = {
      phase: rand(0, Math.PI * 2),
      speed: rand(0.3, 1.2),
      baseY: s.position.y,
    };
    sparks.add(s);
  }
  forest.add(sparks);

  // Ground fog patches
  for (let i = 0; i < (reducedMotion ? 4 : 10); i++) {
    const fog = new THREE.Mesh(
      new THREE.CircleGeometry(12 + rand(0, 10), 16),
      materials.moonMist
    );
    fog.rotation.x = -Math.PI / 2;
    fog.position.set(-100 + rand(-40, 30), 0.8 + rand(0, 1.5), -50 + rand(-50, 30));
    forest.add(fog);
  }

  // Moonlight shafts (tall translucent cones)
  if (!reducedMotion) {
    for (let i = 0; i < 5; i++) {
      const shaft = new THREE.Mesh(
        new THREE.ConeGeometry(3 + rand(0, 2), 28, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x8899bb,
          transparent: true,
          opacity: 0.04,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      shaft.position.set(-95 + rand(-30, 25), 14, -45 + rand(-30, 25));
      shaft.rotation.z = rand(-0.15, 0.15);
      shaft.rotation.x = rand(-0.1, 0.1);
      forest.add(shaft);
    }
  }

  return forest;
}

function buildTerrain(materials) {
  const terrain = new THREE.Group();
  terrain.name = "Terrain";

  // Large ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500, 40, 40),
    materials.grass
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;

  // Gentle hills via vertex displacement
  const pos = ground.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // local plane coords before rotation
    let h = 0;
    h += Math.sin(x * 0.02) * Math.cos(y * 0.015) * 4;
    h += Math.sin(x * 0.05 + 2) * Math.sin(y * 0.04) * 2;
    // Flatten castle plateau area
    const dCastle = Math.hypot(x, y + 5);
    if (dCastle < 50) h *= smoothFlatten(dCastle, 35, 50);
    // Flatten stadium
    const dStad = Math.hypot(x - 110, y - 90);
    if (dStad < 70) h *= smoothFlatten(dStad, 50, 70);
    // Flatten lake
    const dLake = Math.hypot(x + 70, y - 55);
    if (dLake < 58) h = Math.min(h, -0.2);
    // Raise hills around edges
    const edge = Math.max(Math.abs(x), Math.abs(y));
    if (edge > 160) h += (edge - 160) * 0.08;
    pos.setZ(i, h);
  }
  ground.geometry.computeVertexNormals();
  terrain.add(ground);

  // Misty hills far backdrop (simple mounds)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 200 + rand(0, 40);
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(25 + rand(0, 20), 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      materials.grassDark
    );
    mound.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    mound.scale.y = 0.4 + rand(0, 0.3);
    mound.receiveShadow = true;
    terrain.add(mound);
  }

  // Cliffs near lake
  for (let i = 0; i < 6; i++) {
    const cliff = new THREE.Mesh(
      new THREE.BoxGeometry(8 + rand(0, 6), 5 + rand(0, 4), 6 + rand(0, 4)),
      materials.stoneDark
    );
    cliff.position.set(-40 + rand(-20, 10), 2, 40 + rand(0, 25));
    cliff.rotation.y = rand(0, 1);
    cliff.castShadow = true;
    terrain.add(cliff);
  }

  return terrain;
}

function smoothFlatten(d, inner, outer) {
  if (d < inner) return 0.05;
  if (d > outer) return 1;
  const t = (d - inner) / (outer - inner);
  return 0.05 + t * t * 0.95;
}

function buildSky(reducedMotion) {
  const sky = new THREE.Group();
  sky.name = "Sky";

  // Bright moonlit sky dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(400, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0x1a2a48,
      side: THREE.BackSide,
      fog: false,
    })
  );
  sky.add(dome);

  // Stars
  const starCount = reducedMotion ? 200 : 600;
  const starGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(rng() * 0.85); // upper hemisphere bias
    const r = 350;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 20;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: 0xcce0ff,
      size: 1.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
    })
  );
  sky.add(stars);

  // Moon
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(12, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xe8e4d0, fog: false })
  );
  moon.position.set(120, 140, -180);
  sky.add(moon);

  // Soft moon glow
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(28, 12, 12),
    new THREE.MeshBasicMaterial({
      color: 0xc8d8f0,
      transparent: true,
      opacity: 0.22,
      fog: false,
      depthWrite: false,
    })
  );
  glow.position.copy(moon.position);
  sky.add(glow);

  return { sky, stars, moon };
}

/**
 * Build the full world and return scene-ready groups + animatable refs.
 */
export function buildWorld(scene, materials, reducedMotion) {
  const terrain = buildTerrain(materials);
  const castle = buildCastle(materials);
  const stadium = buildStadium(materials);
  const lake = buildLake(materials);
  const bridge = buildBridge(materials);
  const forest = buildForest(materials, reducedMotion);
  const { sky, stars, moon } = buildSky(reducedMotion);

  scene.add(terrain);
  scene.add(castle);
  scene.add(stadium);
  scene.add(lake);
  scene.add(bridge);
  scene.add(forest);
  scene.add(sky);

  // Bright moonlit night — readable forms, still atmospheric
  const hemi = new THREE.HemisphereLight(0xc8d8f8, 0x3a4a38, 0.85);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0x8899bb, 0.7);
  scene.add(ambient);

  const moonLight = new THREE.DirectionalLight(0xe8f0ff, 1.65);
  moonLight.position.set(120, 160, -180);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.near = 10;
  moonLight.shadow.camera.far = 400;
  moonLight.shadow.camera.left = -150;
  moonLight.shadow.camera.right = 150;
  moonLight.shadow.camera.top = 150;
  moonLight.shadow.camera.bottom = -150;
  moonLight.shadow.bias = -0.0003;
  // Lighter shadows so dark sides of towers stay readable
  moonLight.shadow.radius = 3;
  scene.add(moonLight);

  // Soft fill opposite moon
  const fill = new THREE.DirectionalLight(0xaabbdd, 0.55);
  fill.position.set(-80, 40, 60);
  scene.add(fill);

  // Extra top fill so roofs and paths read from chase cam
  const topFill = new THREE.DirectionalLight(0xfff5e6, 0.35);
  topFill.position.set(0, 200, 40);
  scene.add(topFill);

  // Warm lights near castle windows
  const castleWarm = new THREE.PointLight(0xffcc88, 2.4, 120, 1.6);
  castleWarm.position.set(0, 22, 5);
  scene.add(castleWarm);

  const castleWarm2 = new THREE.PointLight(0xffbb77, 1.6, 90, 1.8);
  castleWarm2.position.set(-18, 35, -18);
  scene.add(castleWarm2);

  const gateLight = new THREE.PointLight(0xffdd99, 1.8, 60, 1.6);
  gateLight.position.set(0, 16, 28);
  scene.add(gateLight);

  // Stadium pitch lights
  const stadLight = new THREE.PointLight(0xfff0d0, 2.2, 140, 1.5);
  stadLight.position.set(110, 35, 90);
  scene.add(stadLight);

  const stadRim = new THREE.PointLight(0xddeeff, 1.2, 100, 1.8);
  stadRim.position.set(110, 40, 50);
  scene.add(stadRim);

  // Lake / bridge area fill
  const lakeLight = new THREE.PointLight(0xaaccff, 1.1, 100, 1.8);
  lakeLight.position.set(-70, 25, 55);
  scene.add(lakeLight);

  // Soft forest edge light (not pitch black)
  const forestLight = new THREE.PointLight(0x6688aa, 0.9, 90, 1.8);
  forestLight.position.set(-90, 20, -40);
  scene.add(forestLight);

  // Fog — lighter, less dense so distance stays readable
  scene.fog = new THREE.FogExp2(0x1c2a40, reducedMotion ? 0.0022 : 0.0028);
  scene.background = new THREE.Color(0x1a2a48);

  return {
    terrain,
    castle,
    stadium,
    lake,
    bridge,
    forest,
    sky,
    stars,
    moon,
    moonLight,
    castleWarm,
    update(time, reduced) {
      // Subtle star twinkle
      if (!reduced && stars.material) {
        stars.material.opacity = 0.7 + Math.sin(time * 0.5) * 0.15;
      }

      // Forest eyes blink
      const eyes = forest.getObjectByName("ForestEyes");
      if (eyes) {
        eyes.children.forEach((pair, i) => {
          const blink = Math.sin(time * 1.5 + pair.userData.phase) > 0.92 ? 0.15 : 1;
          pair.scale.setScalar(reduced ? 1 : blink);
          pair.children.forEach((c) => {
            if (c.material) c.material.opacity = 0.5 + 0.4 * Math.sin(time + i);
          });
        });
      }

      // Sparks float
      const sparks = forest.getObjectByName("ForestSparks");
      if (sparks && !reduced) {
        sparks.children.forEach((s) => {
          const u = s.userData;
          s.position.y = u.baseY + Math.sin(time * u.speed + u.phase) * 1.2;
          s.position.x += Math.sin(time * 0.3 + u.phase) * 0.01;
        });
      }

      // Castle warm pulse
      if (castleWarm) {
        castleWarm.intensity = 2.2 + Math.sin(time * 0.8) * (reduced ? 0.1 : 0.35);
      }

      // Lake shimmer
      const shimmer = lake.getObjectByName("LakeShimmer");
      if (shimmer && !reduced) {
        shimmer.children.forEach((h, i) => {
          if (h.material) {
            h.material.opacity =
              0.04 + 0.05 * (0.5 + 0.5 * Math.sin(time * 1.2 + h.userData.phase));
          }
          h.scale.setScalar(0.9 + 0.15 * Math.sin(time * 0.7 + i));
        });
      }
    },
  };
}
