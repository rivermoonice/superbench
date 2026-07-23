// Universe Simulator — Three.js Solar System Benchmark
(function () {
  'use strict';

  // ─── Renderer & Scene ────────────────────────────────────────────────────────
  const canvas = document.getElementById('world');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010204);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.01, 10000);
  camera.position.set(0, 80, 280);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // ─── Controls ────────────────────────────────────────────────────────────────
  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 3;
  controls.maxDistance = 1800;
  controls.enablePan = false;
  controls.zoomSpeed = 0.8;

  // ─── Raycaster ───────────────────────────────────────────────────────────────
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  // ─── State ──────────────────────────────────────────────────────────────────
  const clock = new THREE.Clock();
  let timeWarp = 1.0;
  let selectedBody = null;
  let cameraTarget = new THREE.Vector3();
  let cameraLerp = 0.04;

  // ─── Planet Data ─────────────────────────────────────────────────────────────
  const PLANET_DATA = {
    sun: {
      name: 'Sun', distance: 0, period: '—', radius: 12, color: 0xffee55,
      emissive: 0xffaa00, emissiveIntensity: 2.0, roughness: 0.8,
      fact: 'The Sun contains 99.86% of the mass in our solar system and is about 4.6 billion years old.'
    },
    mercury: {
      name: 'Mercury', distance: 28, period: '88 days', radius: 0.9, color: 0x9a9a9a,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.9,
      orbitSpeed: 4.74, fact: 'Mercury is the smallest planet and closest to the Sun, with temperatures ranging from −180°C to 430°C.'
    },
    venus: {
      name: 'Venus', distance: 44, period: '225 days', radius: 1.6, color: 0xe8cda0,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.7,
      orbitSpeed: 3.50, hasAtmosphere: true, atmColor: 0xd4a870, atmOpacity: 0.35,
      fact: 'Venus rotates backwards compared to other planets and has surface pressures 90 times that of Earth.'
    },
    earth: {
      name: 'Earth', distance: 62, period: '365 days', radius: 1.7, color: 0x2266aa,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.6,
      orbitSpeed: 2.98, hasAtmosphere: true, atmColor: 0x4488cc, atmOpacity: 0.25,
      hasMoon: true, fact: 'Earth is the only planet known to have liquid water on its surface and supports life.'
    },
    mars: {
      name: 'Mars', distance: 84, period: '687 days', radius: 1.2, color: 0xc1440e,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.85,
      orbitSpeed: 2.41, hasAtmosphere: true, atmColor: 0xcc6644, atmOpacity: 0.15,
      fact: 'Mars has the largest volcano (Olympus Mons) and canyon (Valles Marineris) in the solar system.'
    },
    jupiter: {
      name: 'Jupiter', distance: 145, period: '12 years', radius: 5.8, color: 0xc8a06a,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.7,
      orbitSpeed: 1.31, fact: 'Jupiter is the largest planet with a mass 2.5 times all other planets combined.'
    },
    saturn: {
      name: 'Saturn', distance: 195, period: '29 years', radius: 4.8, color: 0xe8d5a0,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.6,
      orbitSpeed: 0.97, hasRings: true,
      fact: 'Saturn\'s rings are made of billions of ice particles, some as small as grains of sand.'
    },
    uranus: {
      name: 'Uranus', distance: 245, period: '84 years', radius: 3.0, color: 0x7de8e8,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.5,
      orbitSpeed: 0.68, tilt: Math.PI / 6,
      fact: 'Uranus rotates on its side with an axial tilt of 98°, possibly due to an ancient collision.'
    },
    neptune: {
      name: 'Neptune', distance: 290, period: '165 years', radius: 2.8, color: 0x3355cc,
      emissive: 0x000000, emissiveIntensity: 0, roughness: 0.5,
      orbitSpeed: 0.54, fact: 'Neptune has the strongest sustained winds of any planet, reaching 2,100 km/h.'
    }
  };

  const planetMeshes = {};
  const planetPivotGroups = {};

  // ─── Lighting ───────────────────────────────────────────────────────────────
  const ambientLight = new THREE.AmbientLight(0x111122, 0.4);
  scene.add(ambientLight);

  // Sun point light
  const sunLight = new THREE.PointLight(0xfff5e0, 2.8, 1200, 1.2);
  sunLight.position.set(0, 0, 0);
  sunLight.castShadow = false;
  scene.add(sunLight);

  // ─── Starfield ───────────────────────────────────────────────────────────────
  function createStarfield() {
    const count = 12000;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 3000 + Math.random() * 2000;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      sizes[i] = 0.3 + Math.random() * 2.5;

      // Slightly varied star colors (white to light blue/yellow)
      const colorVar = Math.random();
      if (colorVar < 0.7) {
        colors[i * 3] = 0.9 + Math.random() * 0.1;
        colors[i * 3 + 1] = 0.9 + Math.random() * 0.1;
        colors[i * 3 + 2] = 0.95 + Math.random() * 0.05;
      } else if (colorVar < 0.85) {
        colors[i * 3] = 0.8; colors[i * 3 + 1] = 0.85; colors[i * 3 + 2] = 1.0;
      } else {
        colors[i * 3] = 1.0; colors[i * 3 + 1] = 0.95; colors[i * 3 + 2] = 0.7;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 1.2,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false
    });

    scene.add(new THREE.Points(geo, mat));
  }

  // ─── Nebula Background ───────────────────────────────────────────────────────
  function createNebula() {
    const nebulaCount = 600;
    const positions = new Float32Array(nebulaCount * 3);
    const sizes = new Float32Array(nebulaCount);

    for (let i = 0; i < nebulaCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 1500 + Math.random() * 2000;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
      sizes[i] = 8 + Math.random() * 20;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.PointsMaterial({
      size: 12,
      sizeAttenuation: true,
      color: 0x2244aa,
      transparent: true,
      opacity: 0.12,
      depthWrite: false
    });

    scene.add(new THREE.Points(geo, mat));
  }

  // ─── Space Dust ─────────────────────────────────────────────────────────────
  function createSpaceDust() {
    const count = 2000;
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 800;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 400;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 800;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.15,
      color: 0x8899bb,
      transparent: true,
      opacity: 0.25,
      depthWrite: false
    });

    scene.add(new THREE.Points(geo, mat));
  }

  // ─── Sun ─────────────────────────────────────────────────────────────────────
  function createSun() {
    const data = PLANET_DATA.sun;

    // Main sun sphere
    const geo = new THREE.SphereGeometry(data.radius, 32, 32);
    const mat = new THREE.MeshStandardMaterial({
      color: data.color,
      emissive: data.emissive,
      emissiveIntensity: data.emissiveIntensity,
      roughness: data.roughness,
      metalness: 0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'sun';
    scene.add(mesh);
    planetMeshes.sun = mesh;

    // Sun glow (corona) — outer halo
    const glowGeo = new THREE.SphereGeometry(data.radius * 1.35, 32, 32);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffcc44,
      transparent: true,
      opacity: 0.08,
      side: THREE.BackSide,
      depthWrite: false
    });
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    scene.add(glowMesh);

    const glowGeo2 = new THREE.SphereGeometry(data.radius * 1.7, 32, 32);
    const glowMat2 = new THREE.MeshBasicMaterial({
      color: 0xff8800,
      transparent: true,
      opacity: 0.04,
      side: THREE.BackSide,
      depthWrite: false
    });
    const glowMesh2 = new THREE.Mesh(glowGeo2, glowMat2);
    scene.add(glowMesh2);

    return mesh;
  }

  // ─── Planet ─────────────────────────────────────────────────────────────────
  function createPlanet(key, data) {
    const pivot = new THREE.Group();
    scene.add(pivot);
    planetPivotGroups[key] = pivot;

    // Orbit line
    const orbitPoints = [];
    const segments = 128;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      orbitPoints.push(new THREE.Vector3(Math.cos(a) * data.distance, 0, Math.sin(a) * data.distance));
    }
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPoints);
    const orbitMat = new THREE.LineBasicMaterial({ color: 0x1a2a44, transparent: true, opacity: 0.35 });
    const orbitLine = new THREE.Line(orbitGeo, orbitMat);
    orbitLine.name = key + '_orbit';
    scene.add(orbitLine);

    // Planet group (positioned at orbital distance, rotates with orbit)
    const group = new THREE.Group();
    if (data.tilt) group.rotation.z = data.tilt;
    pivot.add(group);

    const geo = new THREE.SphereGeometry(data.radius, 24, 24);
    const mat = new THREE.MeshStandardMaterial({
      color: data.color,
      emissive: data.emissive,
      emissiveIntensity: data.emissiveIntensity,
      roughness: data.roughness,
      metalness: 0.05
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { key: key, data: data };
    group.add(mesh);
    planetMeshes[key] = mesh;

    // Atmosphere glow
    if (data.hasAtmosphere) {
      const atmGeo = new THREE.SphereGeometry(data.radius * 1.18, 24, 24);
      const atmMat = new THREE.MeshBasicMaterial({
        color: data.atmColor,
        transparent: true,
        opacity: data.atmOpacity,
        side: THREE.BackSide,
        depthWrite: false
      });
      group.add(new THREE.Mesh(atmGeo, atmMat));
    }

    // Saturn's rings
    if (data.hasRings) {
      const innerR = data.radius * 1.35;
      const outerR = data.radius * 2.55;

      // Outer ring band
      const ringGeo = new THREE.RingGeometry(innerR, outerR, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xd4b870,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2.1;
      group.add(ring);

      // Inner ring band (darker)
      const ringGeo2 = new THREE.RingGeometry(innerR, innerR + (outerR - innerR) * 0.5, 64);
      const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0xb89848,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
        depthWrite: false
      });
      const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
      ring2.rotation.x = Math.PI / 2.1;
      group.add(ring2);

      // Ring gap
      const ringGeo3 = new THREE.RingGeometry(innerR + (outerR - innerR) * 0.47, innerR + (outerR - innerR) * 0.53, 64);
      const ringMat3 = new THREE.MeshBasicMaterial({
        color: 0x1a1a2e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthWrite: false
      });
      const ring3 = new THREE.Mesh(ringGeo3, ringMat3);
      ring3.rotation.x = Math.PI / 2.1;
      group.add(ring3);
    }

    // Earth's Moon
    if (data.hasMoon) {
      const moonGroup = new THREE.Group();
      mesh.add(moonGroup);

      const moonGeo = new THREE.SphereGeometry(0.45, 16, 16);
      const moonMat = new THREE.MeshStandardMaterial({
        color: 0xcccccc,
        roughness: 0.9,
        metalness: 0
      });
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonMesh.position.set(data.radius * 2.8, 0, 0);
      moonMesh.userData = { isMoon: true, orbitGroup: moonGroup, orbitRadius: data.radius * 2.8 };
      moonGroup.add(moonMesh);
      planetMeshes.moon = moonMesh;
    }

    // Label sprite
    const labelSprite = createLabel(data.name, data.radius);
    labelSprite.position.set(0, data.radius * 1.8, 0);
    group.add(labelSprite);
    mesh.userData.label = labelSprite;

    return mesh;
  }

  // ─── Label Sprite ─────────────────────────────────────────────────────────────
  function createLabel(text, planetRadius) {
    const canvasEl = document.createElement('canvas');
    canvasEl.width = 512;
    canvasEl.height = 96;
    const ctx = canvasEl.getContext('2d');
    ctx.clearRect(0, 0, 512, 96);

    ctx.fillStyle = 'rgba(180, 210, 240, 0.85)';
    ctx.font = 'bold 28px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.toUpperCase(), 256, 48);

    const texture = new THREE.CanvasTexture(canvasEl);
    texture.needsUpdate = true;

    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0.85,
      depthTest: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(planetRadius * 6, planetRadius * 1.1, 1);
    return sprite;
  }

  // ─── Build Solar System ──────────────────────────────────────────────────────
  createStarfield();
  createNebula();
  createSpaceDust();
  createSun();

  Object.entries(PLANET_DATA).forEach(function ([key, data]) {
    if (key !== 'sun') createPlanet(key, data);
  });

  // ─── HUD Updates ─────────────────────────────────────────────────────────────
  function updateHUD(body) {
    document.getElementById('planet-name').textContent = body.name;
    document.getElementById('stat-distance').textContent = body.distance === 0 ? '0 km (center)' : body.distance.toLocaleString() + ' km';
    document.getElementById('stat-period').textContent = body.period;
    document.getElementById('stat-fact').textContent = body.fact;
  }

  function hideLabels(exceptKey) {
    Object.entries(planetMeshes).forEach(function ([key, mesh]) {
      const label = mesh.userData.label;
      if (label) {
        label.material.opacity = (key === exceptKey) ? 1.0 : 0.15;
      }
    });
  }

  // Initialize with sun info
  updateHUD(PLANET_DATA.sun);
  hideLabels(null);

  // ─── Click to Focus ─────────────────────────────────────────────────────────
  canvas.addEventListener('click', function (e) {
    if (document.getElementById('start-screen').classList.contains('hidden') === false) return;

    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    const allMeshes = Object.values(planetMeshes).filter(function (m) { return m; });
    const intersects = raycaster.intersectObjects(allMeshes, true);

    if (intersects.length > 0) {
      let target = intersects[0].object;
      // Walk up to find the planet mesh
      while (target && target.userData && !target.userData.key) {
        target = target.parent;
      }
      if (target && target.userData && target.userData.key) {
        selectedBody = target.userData.key;
        updateHUD(target.userData.data);
        hideLabels(selectedBody);
      }
    } else {
      selectedBody = null;
      hideLabels(null);
    }
  });

  // ─── Time Warp Slider ───────────────────────────────────────────────────────
  var timeSlider = document.getElementById('time-warp');
  var timeDisplay = document.getElementById('time-display');
  timeSlider.addEventListener('input', function () {
    timeWarp = parseFloat(this.value);
    timeDisplay.textContent = timeWarp.toFixed(1) + '\u00d7';
  });

  // ─── Animation Loop ──────────────────────────────────────────────────────────
  function animate() {
    requestAnimationFrame(animate);

    var delta = Math.min(clock.getDelta(), 0.05);
    var elapsed = clock.elapsedTime * timeWarp;

    // Rotate sun
    if (planetMeshes.sun) {
      planetMeshes.sun.rotation.y += delta * 0.12 * timeWarp;
    }

    // Orbit and rotate planets
    Object.entries(PLANET_DATA).forEach(function ([key, data]) {
      if (key === 'sun') return;
      var pivot = planetPivotGroups[key];
      var mesh = planetMeshes[key];
      if (!pivot || !mesh) return;

      // Orbit around sun
      pivot.rotation.y = elapsed * data.orbitSpeed * 0.01;

      // Self rotation
      mesh.rotation.y += delta * 0.8 * timeWarp;
    });

    // Moon orbit
    if (planetMeshes.moon && planetMeshes.earth) {
      var moonMesh = planetMeshes.moon;
      var earthData = PLANET_DATA.earth;
      moonMesh.parent.rotation.y += delta * 1.2 * timeWarp;
      moonMesh.position.x = Math.cos(clock.elapsedTime * 0.5 * timeWarp) * earthData.radius * 2.8;
      moonMesh.position.z = Math.sin(clock.elapsedTime * 0.5 * timeWarp) * earthData.radius * 2.8;
    }

    // Camera lerp to selected body
    if (selectedBody && planetMeshes[selectedBody]) {
      var worldPos = new THREE.Vector3();
      planetMeshes[selectedBody].getWorldPosition(worldPos);
      cameraTarget.lerp(worldPos, cameraLerp);
      controls.target.copy(cameraTarget);
    } else {
      cameraTarget.lerp(new THREE.Vector3(0, 0, 0), cameraLerp * 0.3);
      controls.target.copy(cameraTarget);
    }

    controls.update();
    renderer.render(scene, camera);
  }

  // ─── Start / UI ──────────────────────────────────────────────────────────────
  document.getElementById('enter-button').addEventListener('click', function () {
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('hud').classList.add('active');
  });

  window.addEventListener('resize', function () {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  animate();
}());
