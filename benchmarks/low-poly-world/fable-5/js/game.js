(function() {
  'use strict';

  const canvas = document.getElementById('canvas');
  const minimapCanvas = document.getElementById('minimap');
  const minimapCtx = minimapCanvas.getContext('2d');
  const fpsEl = document.getElementById('fps');
  const compassEl = document.getElementById('compass');
  const inventoryEl = document.getElementById('inventory');
  const controlsHint = document.getElementById('controls-hint');
  const craftMenu = document.getElementById('craft-menu');
  const recipesDiv = document.getElementById('recipes');
  const closeCraftBtn = document.getElementById('close-craft');
  const notification = document.getElementById('notification');

  const ISLAND_RADIUS = 40;
  const EYE_HEIGHT = 1.7;
  const ACCENT_COLOR = '#e76f51';

  let scene, camera, renderer;
  let player = { x: 0, z: 15, yaw: 0, pitch: 0, vx: 0, vz: 0, flying: false };
  let keys = {};
  let trees = [];
  let workbench;
  let terrain;
  let lastFrameTime = 0;
  let frameCount = 0;
  let lastFpsUpdate = 0;
  let currentFps = 0;
  let inventory = { wood: 0, stone: 0 };
  let waterMesh;
  let cameraBob = 0;
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const RECIPES = [
    { name: 'Wooden Fence', wood: 2, stone: 0 },
    { name: 'Stone Bench', wood: 0, stone: 3 },
    { name: 'Campfire', wood: 3, stone: 1 }
  ];

  function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    scene.fog = new THREE.Fog(0x2d1b69, 30, 80);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.set(0, 3, 15);

    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    createSky();
    createLighting();
    createTerrain();
    createWater();
    createTrees();
    createWorkbench();
    createPath();
    setupControls();
    setupCrafting();

    setTimeout(function() { controlsHint.classList.add('fade'); }, 5000);

    lastFrameTime = performance.now();
    requestAnimationFrame(animate);
  }

  function createSky() {
    var skyGeo = new THREE.SphereGeometry(150, 32, 32);
    var skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x2d1b69) },
        bottomColor: { value: new THREE.Color(0xf4a261) },
        offset: { value: 20 },
        exponent: { value: 0.4 }
      },
      vertexShader: [
        'varying vec3 vWorldPosition;',
        'void main() {',
        '  vec4 worldPosition = modelMatrix * vec4(position, 1.0);',
        '  vWorldPosition = worldPosition.xyz;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 bottomColor;',
        'uniform float offset;',
        'uniform float exponent;',
        'varying vec3 vWorldPosition;',
        'void main() {',
        '  float h = normalize(vWorldPosition + offset).y;',
        '  gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);',
        '}'
      ].join('\n'),
      side: THREE.BackSide
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));
  }

  function createLighting() {
    var ambient = new THREE.AmbientLight(0x6b8cae, 0.5);
    scene.add(ambient);

    var sun = new THREE.DirectionalLight(0xffd166, 1.2);
    sun.position.set(-30, 20, -20);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 100;
    sun.shadow.camera.left = -60;
    sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    scene.add(sun);
  }

  function getTerrainHeight(x, z) {
    var dist = Math.sqrt(x * x + z * z);
    if (dist > ISLAND_RADIUS) return -2;

    var t = dist / ISLAND_RADIUS;
    var height = Math.cos(t * Math.PI * 0.5) * 5;
    height += Math.sin(x * 0.3) * Math.cos(z * 0.3) * 1.5;
    height += Math.sin(x * 0.7 + 1) * Math.cos(z * 0.5 + 2) * 0.8;
    height += Math.sin(x * 1.5 + z * 1.2) * 0.3;

    if (t > 0.75) height *= 1 - (t - 0.75) / 0.25;

    return height;
  }

  function createTerrain() {
    var size = 100;
    var segments = 48;
    var geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    geometry.rotateX(-Math.PI / 2);

    var positions = geometry.attributes.position.array;
    var colors = new Float32Array(positions.length);

    var grassGreen = new THREE.Color(0x4a7c59);
    var dirtBrown = new THREE.Color(0x8b6d4a);
    var sandColor = new THREE.Color(0xc4a35a);

    for (var i = 0; i < positions.length; i += 3) {
      var x = positions[i];
      var z = positions[i + 2];
      var dist = Math.sqrt(x * x + z * z);

      var height = 0;
      if (dist < ISLAND_RADIUS) {
        var t = dist / ISLAND_RADIUS;
        height = Math.cos(t * Math.PI * 0.5) * 5;
        height += Math.sin(x * 0.3) * Math.cos(z * 0.3) * 1.5;
        height += Math.sin(x * 0.7 + 1) * Math.cos(z * 0.5 + 2) * 0.8;
        if (t > 0.75) height *= 1 - (t - 0.75) / 0.25;
      }

      positions[i + 1] = height;

      var color = grassGreen.clone();
      if (height < 0.5) color = sandColor.clone();
      else if (height > 3) color = dirtBrown.clone();

      colors[i] = color.r;
      colors[i + 1] = color.g;
      colors[i + 2] = color.b;
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    var material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true
    });

    terrain = new THREE.Mesh(geometry, material);
    terrain.receiveShadow = true;
    scene.add(terrain);
  }

  function createWater() {
    var waterGeo = new THREE.PlaneGeometry(200, 200, 32, 32);
    waterGeo.rotateX(-Math.PI / 2);

    var waterMat = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        deepColor: { value: new THREE.Color(0x1a5276) },
        shallowColor: { value: new THREE.Color(0x5dade2) }
      },
      vertexShader: [
        'uniform float time;',
        'varying vec2 vUv;',
        'varying float vElevation;',
        'void main() {',
        '  vUv = uv;',
        '  vec3 pos = position;',
        '  float wave1 = sin(pos.x * 0.5 + time) * 0.15;',
        '  float wave2 = sin(pos.y * 0.3 + time * 1.2) * 0.1;',
        '  pos.z = wave1 + wave2;',
        '  vElevation = pos.z;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 deepColor;',
        'uniform vec3 shallowColor;',
        'varying vec2 vUv;',
        'varying float vElevation;',
        'void main() {',
        '  vec3 color = mix(deepColor, shallowColor, vElevation + 0.25);',
        '  gl_FragColor = vec4(color, 0.85);',
        '}'
      ].join('\n'),
      transparent: true,
      side: THREE.DoubleSide
    });

    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -0.5;
    scene.add(waterMesh);
  }

  function createTree(x, z) {
    var height = getTerrainHeight(x, z);
    if (height < 0.5) return null;

    var group = new THREE.Group();
    group.position.set(x, height, z);

    var trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2, 6);
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x5d4037, flatShading: true });
    var trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1;
    trunk.castShadow = true;
    group.add(trunk);

    for (var i = 0; i < 3; i++) {
      var foliageGeo = new THREE.ConeGeometry(1.6 - i * 0.3, 2 - i * 0.2, 6);
      var foliageMat = new THREE.MeshLambertMaterial({
        color: new THREE.Color().setHSL(0.3, 0.5, 0.2 + i * 0.05),
        flatShading: true
      });
      var foliage = new THREE.Mesh(foliageGeo, foliageMat);
      foliage.position.y = 2.5 + i * 1;
      foliage.castShadow = true;
      group.add(foliage);
    }

    group.userData = { isTree: true, harvested: false };
    return group;
  }

  function createTrees() {
    for (var i = 0; i < 35; i++) {
      var angle = Math.random() * Math.PI * 2;
      var dist = 8 + Math.random() * (ISLAND_RADIUS - 10);
      var x = Math.cos(angle) * dist;
      var z = Math.sin(angle) * dist;

      var valid = true;
      for (var j = 0; j < trees.length; j++) {
        var dx = trees[j].position.x - x;
        var dz = trees[j].position.z - z;
        if (Math.sqrt(dx * dx + dz * dz) < 4) {
          valid = false;
          break;
        }
      }

      if (valid) {
        var tree = createTree(x, z);
        if (tree) {
          trees.push(tree);
          scene.add(tree);
        }
      }
    }
  }

  function createWorkbench() {
    var pos = getTerrainHeight(5, 8);
    var group = new THREE.Group();
    group.position.set(5, pos, 8);

    var topGeo = new THREE.BoxGeometry(2, 0.2, 1.2);
    var topMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63, flatShading: true });
    var top = new THREE.Mesh(topGeo, topMat);
    top.position.y = 0.8;
    top.castShadow = true;
    group.add(top);

    var legGeo = new THREE.BoxGeometry(0.2, 0.8, 0.2);
    var legMat = new THREE.MeshLambertMaterial({ color: 0x5d4037, flatShading: true });
    var legPositions = [[-0.8, 0.4, -0.4], [0.8, 0.4, -0.4], [-0.8, 0.4, 0.4], [0.8, 0.4, 0.4]];
    legPositions.forEach(function(p) {
      var leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(p[0], p[1], p[2]);
      leg.castShadow = true;
      group.add(leg);
    });

    group.userData = { isWorkbench: true };
    workbench = group;
    scene.add(group);
  }

  function createPath() {
    var points = [];
    for (var i = 0; i <= 15; i++) {
      var t = i / 15;
      var x = Math.sin(t * Math.PI * 1.5) * 8 + t * 10 - 5;
      var z = 20 - t * 30;
      var y = getTerrainHeight(x, z) + 0.1;
      points.push(new THREE.Vector3(x, y, z));
    }

    var pathGeo = new THREE.BufferGeometry().setFromPoints(points);
    var pathMat = new THREE.LineBasicMaterial({ color: 0x9e9e9e });
    var path = new THREE.Line(pathGeo, pathMat);
    scene.add(path);
  }

  function setupControls() {
    document.addEventListener('keydown', function(e) {
      keys[e.code] = true;
      if (e.code === 'KeyE') harvest();
      if (e.code === 'KeyC') toggleCraft();
      if (e.code === 'KeyF') toggleFly();
    });

    document.addEventListener('keyup', function(e) {
      keys[e.code] = false;
    });

    var isDragging = false;
    var lastX = 0, lastY = 0;

    canvas.addEventListener('mousedown', function(e) {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    document.addEventListener('mousemove', function(e) {
      if (!isDragging) return;
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      player.yaw -= dx * 0.003;
      player.pitch -= dy * 0.003;
      player.pitch = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, player.pitch));
      lastX = e.clientX;
      lastY = e.clientY;
    });

    document.addEventListener('mouseup', function() {
      isDragging = false;
    });

    window.addEventListener('resize', function() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function setupCrafting() {
    closeCraftBtn.addEventListener('click', toggleCraft);
    renderRecipes();
  }

  function renderRecipes() {
    recipesDiv.innerHTML = '';
    RECIPES.forEach(function(recipe, i) {
      var div = document.createElement('div');
      div.className = 'recipe';
      var canCraft = inventory.wood >= recipe.wood && inventory.stone >= recipe.stone;
      if (!canCraft) div.classList.add('disabled');

      div.innerHTML = '<div class="recipe-name">' + recipe.name + '</div>' +
        '<div class="recipe-cost">Wood: ' + recipe.wood + ' Stone: ' + recipe.stone + '</div>';

      if (canCraft) {
        div.addEventListener('click', function() { craft(i); });
      }

      recipesDiv.appendChild(div);
    });
  }

  function harvest() {
    var px = camera.position.x;
    var pz = camera.position.z;

    for (var i = 0; i < trees.length; i++) {
      var tree = trees[i];
      if (tree.userData.harvested) continue;
      var dx = tree.position.x - px;
      var dz = tree.position.z - pz;
      var dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < 3) {
        tree.userData.harvested = true;
        tree.visible = false;
        inventory.wood += 3;
        showNotification('Harvested wood! +3');
        updateInventory();
        return;
      }
    }
  }

  function toggleCraft() {
    craftMenu.classList.toggle('hidden');
    if (!craftMenu.classList.contains('hidden')) {
      renderRecipes();
    }
  }

  function craft(recipeIndex) {
    var recipe = RECIPES[recipeIndex];
    if (inventory.wood >= recipe.wood && inventory.stone >= recipe.stone) {
      inventory.wood -= recipe.wood;
      inventory.stone -= recipe.stone;
      updateInventory();
      showNotification('Crafted ' + recipe.name + '!');
      renderRecipes();
    }
  }

  function showNotification(text) {
    notification.textContent = text;
    notification.classList.add('show');
    setTimeout(function() {
      notification.classList.remove('show');
    }, 1500);
  }

  function updateInventory() {
    inventoryEl.textContent = 'Wood: ' + inventory.wood + ' Stone: ' + inventory.stone;
  }

  function toggleFly() {
    player.flying = !player.flying;
    showNotification(player.flying ? 'Fly mode ON' : 'Walk mode');
  }

  function updatePlayer(dt) {
    var speed = 8;
    var friction = 0.85;

    var moveX = 0, moveZ = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      var len = Math.sqrt(moveX * moveX + moveZ * moveZ);
      moveX /= len;
      moveZ /= len;

      var cos = Math.cos(player.yaw);
      var sin = Math.sin(player.yaw);
      var worldX = moveX * cos - moveZ * sin;
      var worldZ = moveX * sin + moveZ * cos;

      player.vx += worldX * speed * dt;
      player.vz += worldZ * speed * dt;
    }

    player.vx *= friction;
    player.vz *= friction;

    var newX = player.x + player.vx * dt;
    var newZ = player.z + player.vz * dt;
    var dist = Math.sqrt(newX * newX + newZ * newZ);

    if (!player.flying && dist < ISLAND_RADIUS - 2) {
      player.x = newX;
      player.z = newZ;
    } else if (player.flying) {
      player.x = newX;
      player.z = newZ;
    }

    var terrainY = getTerrainHeight(player.x, player.z);
    camera.position.y = terrainY + EYE_HEIGHT;

    if (!reducedMotion && !player.flying) {
      var moving = Math.abs(player.vx) > 0.1 || Math.abs(player.vz) > 0.1;
      if (moving) {
        cameraBob += dt * 8;
        camera.position.y += Math.sin(cameraBob) * 0.02;
      }
    }

    var lookDir = new THREE.Vector3(
      -Math.sin(player.yaw) * Math.cos(player.pitch),
      Math.sin(player.pitch),
      -Math.cos(player.yaw) * Math.cos(player.pitch)
    );
    camera.lookAt(camera.position.clone().add(lookDir));

    player.x = Math.max(-ISLAND_RADIUS + 1, Math.min(ISLAND_RADIUS - 1, player.x));
    player.z = Math.max(-ISLAND_RADIUS + 1, Math.min(ISLAND_RADIUS - 1, player.z));
  }

  function updateCompass() {
    var dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    var angle = ((player.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    var idx = Math.round(angle / (Math.PI / 4)) % 8;
    compassEl.textContent = dirs[idx];
  }

  function updateMinimap() {
    var ctx = minimapCtx;
    var w = 120, h = 120;
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(78, 124, 89, 0.6)';
    ctx.beginPath();
    ctx.arc(w/2, h/2, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = ACCENT_COLOR;
    trees.forEach(function(tree) {
      if (!tree.userData.harvested) {
        var tx = w/2 + (tree.position.x / ISLAND_RADIUS) * 50;
        var ty = h/2 + (tree.position.z / ISLAND_RADIUS) * 50;
        ctx.beginPath();
        ctx.arc(tx, ty, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.fillStyle = '#fff';
    var px = w/2 + (player.x / ISLAND_RADIUS) * 50;
    var py = h/2 + (player.z / ISLAND_RADIUS) * 50;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - Math.sin(player.yaw) * 8, py - Math.cos(player.yaw) * 8);
    ctx.stroke();
  }

  function animate(timestamp) {
    requestAnimationFrame(animate);

    var dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = timestamp;

    frameCount++;
    if (timestamp - lastFpsUpdate > 1000) {
      currentFps = Math.round(frameCount * 1000 / (timestamp - lastFpsUpdate));
      fpsEl.textContent = 'FPS: ' + currentFps;
      frameCount = 0;
      lastFpsUpdate = timestamp;
    }

    updatePlayer(dt);
    updateCompass();
    updateMinimap();

    if (waterMesh) {
      waterMesh.material.uniforms.time.value += dt;
    }

    renderer.render(scene, camera);
  }

  if (typeof THREE !== 'undefined') {
    init();
  } else {
    document.body.innerHTML = '<p style="color:white;text-align:center;padding:50px;">Three.js failed to load. Please check your internet connection.</p>';
  }
})();
