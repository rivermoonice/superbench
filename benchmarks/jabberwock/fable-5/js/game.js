(function() {
  'use strict';

  var canvas = document.getElementById('game');
  var fpsEl = document.getElementById('fps');
  var titleScreen = document.getElementById('title-screen');
  var poemOverlay = document.getElementById('poem-overlay');
  var victoryScreen = document.getElementById('victory-screen');
  var healthFill = document.getElementById('health-fill');
  var healthText = document.getElementById('health-text');
  var toveCountEl = document.getElementById('tove-count');

  var titlePoem = [
    '<p>\'Twas brillig, and the slithy toves</p>',
    '<p>Did gyre and gimble in the wabe:</p>',
    '<p>All mimsy were the borogoves,</p>',
    '<p>And the mome raths outgrabe.</p>'
  ].join('');

  var jabberwockPoem = [
    '<p>"Beware the Jabberwock, my son!</p>',
    '<p>The jaws that bite, the claws that catch!</p>',
    '<p>Beware the Jubjub bird, and shun</p>',
    '<p>The frumious Bandersnatch!"</p>'
  ].join('');

  var victoryPoem = [
    '<p>"And hast thou slain the Jabberwock?</p>',
    '<p>Come to my arms, my beamish boy!</p>',
    '<p>O frabjous day! Callooh! Callay!"</p>',
    '<p>He chortled in his joy.</p>'
  ].join('');

  var scene, camera, renderer;
  var player, sword, jabberwock;
  var toves = [];
  var gameState = 'title';
  var health = 100;
  var tovesSlain = 0;
  var keys = {};
  var lastFrameTime = 0;
  var frameCount = 0;
  var lastFpsUpdate = 0;
  var currentFps = 0;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a0a2e);
    scene.fog = new THREE.FogExp2(0x1a0a2e, 0.015);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
    camera.position.set(0, 8, 20);

    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    createLighting();
    createWorld();
    createPlayer();
    createToves();
    createJabberwock();

    setupControls();

    document.getElementById('start-btn').addEventListener('click', startGame);
    document.getElementById('restart-btn').addEventListener('click', restartGame);

    lastFrameTime = performance.now();
    requestAnimationFrame(animate);
  }

  function createLighting() {
    var ambient = new THREE.AmbientLight(0x4a3060, 0.6);
    scene.add(ambient);

    var moon = new THREE.DirectionalLight(0xa8dadc, 0.8);
    moon.position.set(-20, 30, -10);
    moon.castShadow = true;
    moon.shadow.mapSize.width = 2048;
    moon.shadow.mapSize.height = 2048;
    moon.shadow.camera.far = 100;
    moon.shadow.camera.left = -50;
    moon.shadow.camera.right = 50;
    moon.shadow.camera.top = 50;
    moon.shadow.camera.bottom = -50;
    scene.add(moon);

    var fireLight = new THREE.PointLight(0xff6b35, 1, 30);
    fireLight.position.set(0, 5, 0);
    scene.add(fireLight);
  }

  function createWorld() {
    var groundGeo = new THREE.PlaneGeometry(200, 200, 50, 50);
    groundGeo.rotateX(-Math.PI / 2);

    var positions = groundGeo.attributes.position.array;
    for (var i = 0; i < positions.length; i += 3) {
      var x = positions[i];
      var z = positions[i + 2];
      positions[i + 1] = Math.sin(x * 0.1) * Math.cos(z * 0.1) * 2;
    }
    groundGeo.computeVertexNormals();

    var groundMat = new THREE.MeshLambertMaterial({
      color: 0x2d1b4e,
      flatShading: true
    });
    var ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    for (var i = 0; i < 8; i++) {
      createTumtumTree(
        Math.cos(i * Math.PI / 4) * 25 + (Math.random() - 0.5) * 10,
        Math.sin(i * Math.PI / 4) * 25 + (Math.random() - 0.5) * 10
      );
    }

    var skyGeo = new THREE.SphereGeometry(150, 32, 32);
    var skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x0a0510) },
        bottomColor: { value: new THREE.Color(0x4a2050) }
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
        'varying vec3 vWorldPosition;',
        'void main() {',
        '  float h = normalize(vWorldPosition).y;',
        '  gl_FragColor = vec4(mix(bottomColor, topColor, max(h, 0.0)), 1.0);',
        '}'
      ].join('\n'),
      side: THREE.BackSide
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));
  }

  function createTumtumTree(x, z) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);

    var trunkGeo = new THREE.CylinderGeometry(0.5, 1, 8, 6);
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x2d1b3d, flatShading: true });
    var trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 4;
    trunk.castShadow = true;
    group.add(trunk);

    for (var i = 0; i < 5; i++) {
      var foliageGeo = new THREE.DodecahedronGeometry(3 - i * 0.4, 0);
      var foliageMat = new THREE.MeshLambertMaterial({
        color: new THREE.Color().setHSL(0.75 + i * 0.02, 0.4, 0.15),
        flatShading: true
      });
      var foliage = new THREE.Mesh(foliageGeo, foliageMat);
      foliage.position.y = 8 + i * 1.5;
      foliage.rotation.y = i * 0.5;
      foliage.castShadow = true;
      group.add(foliage);
    }

    scene.add(group);
  }

  function createPlayer() {
    var group = new THREE.Group();

    var bodyGeo = new THREE.CapsuleGeometry(0.5, 1.5, 4, 8);
    var bodyMat = new THREE.MeshLambertMaterial({ color: 0x8b7355, flatShading: true });
    var body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.5;
    body.castShadow = true;
    group.add(body);

    var headGeo = new THREE.SphereGeometry(0.4, 8, 8);
    var headMat = new THREE.MeshLambertMaterial({ color: 0xdeb887, flatShading: true });
    var head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.8;
    head.castShadow = true;
    group.add(head);

    sword = new THREE.Group();

    var bladeGeo = new THREE.BoxGeometry(0.1, 2, 0.02);
    var bladeMat = new THREE.MeshLambertMaterial({ color: 0xc0c0c0, flatShading: true });
    var blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.y = 1;
    blade.castShadow = true;
    sword.add(blade);

    var guardGeo = new THREE.BoxGeometry(0.5, 0.1, 0.1);
    var guardMat = new THREE.MeshLambertMaterial({ color: 0xffd700, flatShading: true });
    var guard = new THREE.Mesh(guardGeo, guardMat);
    sword.add(guard);

    var handleGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8);
    var handleMat = new THREE.MeshLambertMaterial({ color: 0x4a3728, flatShading: true });
    var handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.y = -0.25;
    sword.add(handle);

    sword.position.set(0.8, 1.5, 0.3);
    sword.rotation.x = -0.3;
    group.add(sword);

    group.position.set(0, 0, 20);
    player = { mesh: group, yaw: 0, attacking: false, attackTime: 0 };
    scene.add(group);
  }

  function createTove() {
    var group = new THREE.Group();

    var bodyGeo = new THREE.CapsuleGeometry(0.3, 0.8, 4, 6);
    var bodyMat = new THREE.MeshLambertMaterial({ color: 0x3d5c5c, flatShading: true });
    var body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.5;
    body.castShadow = true;
    group.add(body);

    var eyeGeo = new THREE.SphereGeometry(0.1, 6, 6);
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0xff6b6b });

    var leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.15, 0.8, 0.2);
    group.add(leftEye);

    var rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.15, 0.8, 0.2);
    group.add(rightEye);

    return {
      mesh: group,
      phase: Math.random() * Math.PI * 2,
      speed: 2 + Math.random() * 2,
      alive: true
    };
  }

  function createToves() {
    for (var i = 0; i < 12; i++) {
      var tove = createTove();
      var angle = Math.random() * Math.PI * 2;
      var dist = 15 + Math.random() * 20;
      tove.mesh.position.set(
        Math.cos(angle) * dist,
        0.5 + Math.random(),
        Math.sin(angle) * dist
      );
      tove.gyring = true;
      tove.gimbling = true;
      toves.push(tove);
      scene.add(tove.mesh);
    }
  }

  function createJabberwock() {
    var group = new THREE.Group();

    var bodyMat = new THREE.MeshLambertMaterial({ color: 0x2d1b3d, flatShading: true });

    var bodyGeo = new THREE.CapsuleGeometry(1.5, 3, 6, 12);
    var body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 2;
    body.rotation.z = Math.PI / 2;
    body.castShadow = true;
    group.add(body);

    var headGeo = new THREE.SphereGeometry(1.2, 8, 8);
    var head = new THREE.Mesh(headGeo, bodyMat);
    head.position.set(2.5, 2.5, 0);
    head.castShadow = true;
    group.add(head);

    var jawGeo = new THREE.BoxGeometry(1.5, 0.4, 1);
    var jaw = new THREE.Mesh(jawGeo, bodyMat);
    jaw.position.set(3.2, 1.8, 0);
    jaw.castShadow = true;
    group.add(jaw);

    for (var i = 0; i < 8; i++) {
      var toothGeo = new THREE.ConeGeometry(0.1, 0.4, 4);
      var toothMat = new THREE.MeshLambertMaterial({ color: 0xfff5e6 });
      var tooth = new THREE.Mesh(toothGeo, toothMat);
      tooth.position.set(3.5 + Math.random() * 0.5, 1.9 + Math.random() * 0.3, -0.3 + i * 0.08);
      tooth.rotation.z = -Math.PI / 2;
      group.add(tooth);
    }

    var eyeGeo = new THREE.SphereGeometry(0.3, 8, 8);
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });

    var leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(2.8, 3, -0.5);
    group.add(leftEye);

    var rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(2.8, 3, 0.5);
    group.add(rightEye);

    var wingGeo = new THREE.PlaneGeometry(3, 2, 4, 2);
    var wingMat = new THREE.MeshLambertMaterial({
      color: 0x1a0a2e,
      side: THREE.DoubleSide,
      flatShading: true
    });

    var leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(0, 3, -2);
    leftWing.rotation.y = -0.3;
    leftWing.rotation.x = -0.2;
    leftWing.castShadow = true;
    group.add(leftWing);

    var rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0, 3, 2);
    rightWing.rotation.y = 0.3;
    rightWing.rotation.x = -0.2;
    rightWing.castShadow = true;
    group.add(rightWing);

    var tailGeo = new THREE.CylinderGeometry(0.3, 0.1, 4, 6);
    var tail = new THREE.Mesh(tailGeo, bodyMat);
    tail.position.set(-3, 1.5, 0);
    tail.rotation.z = Math.PI / 4;
    tail.castShadow = true;
    group.add(tail);

    group.position.set(0, 0, -40);
    jabberwock = {
      mesh: group,
      health: 100,
      attacking: false,
      whiffing: true,
      whiffPhase: 0
    };
    scene.add(group);
  }

  function setupControls() {
    document.addEventListener('keydown', function(e) {
      keys[e.code] = true;
      if (e.code === 'Space' && gameState === 'playing' && !player.attacking) {
        attack();
      }
    });

    document.addEventListener('keyup', function(e) {
      keys[e.code] = false;
    });

    window.addEventListener('resize', function() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function startGame() {
    titleScreen.style.display = 'none';
    gameState = 'playing';

    poemOverlay.innerHTML = titlePoem;
    poemOverlay.classList.remove('hidden');
    setTimeout(function() {
      poemOverlay.classList.add('hidden');
    }, 4000);
  }

  function restartGame() {
    victoryScreen.classList.add('hidden');
    health = 100;
    tovesSlain = 0;
    updateHealthUI();
    jabberwock.health = 100;
    jabberwock.mesh.position.set(0, 0, -40);
    jabberwock.mesh.visible = true;
    player.mesh.position.set(0, 0, 20);

    toves.forEach(function(t) {
      scene.remove(t.mesh);
    });
    toves = [];
    createToves();

    gameState = 'playing';

    poemOverlay.innerHTML = titlePoem;
    poemOverlay.classList.remove('hidden');
    setTimeout(function() {
      poemOverlay.classList.add('hidden');
    }, 4000);
  }

  function attack() {
    player.attacking = true;
    player.attackTime = 0;
  }

  function updateHealthUI() {
    healthFill.style.width = health + '%';
    healthText.textContent = 'HP: ' + health;
    toveCountEl.textContent = tovesSlain;
  }

  function showJabberwockPoem() {
    poemOverlay.innerHTML = jabberwockPoem;
    poemOverlay.classList.remove('hidden');
    setTimeout(function() {
      poemOverlay.classList.add('hidden');
    }, 3000);
  }

  function showVictory() {
    gameState = 'victory';
    poemOverlay.innerHTML = victoryPoem;
    poemOverlay.classList.remove('hidden');
    setTimeout(function() {
      poemOverlay.classList.add('hidden');
      victoryScreen.classList.remove('hidden');
    }, 5000);
  }

  function updatePlayer(dt) {
    if (gameState !== 'playing') return;

    var speed = 12;
    var moveX = 0, moveZ = 0;

    if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      var len = Math.sqrt(moveX * moveX + moveZ * moveZ);
      moveX /= len;
      moveZ /= len;

      player.yaw = Math.atan2(moveX, -moveZ);
      player.mesh.rotation.y = player.yaw;

      player.mesh.position.x += moveX * speed * dt;
      player.mesh.position.z += moveZ * speed * dt;

      player.mesh.position.x = Math.max(-60, Math.min(60, player.mesh.position.x));
      player.mesh.position.z = Math.max(-60, Math.min(60, player.mesh.position.z));
    }

    if (player.attacking) {
      player.attackTime += dt;
      var swingAngle = Math.sin(player.attackTime * 15) * 1.5;
      sword.rotation.z = swingAngle;

      if (player.attackTime > 0.4) {
        player.attacking = false;
        sword.rotation.z = 0;
      }

      toves.forEach(function(tove) {
        if (!tove.alive) return;
        var dist = player.mesh.position.distanceTo(tove.mesh.position);
        if (dist < 3) {
          tove.alive = false;
          scene.remove(tove.mesh);
          tovesSlain++;
          updateHealthUI();
        }
      });

      if (jabberwock && jabberwock.health > 0) {
        var dist = player.mesh.position.distanceTo(jabberwock.mesh.position);
        if (dist < 5) {
          jabberwock.health -= 30;
          if (jabberwock.health <= 0) {
            scene.remove(jabberwock.mesh);
            jabberwock = null;
            tovesSlain++;
            updateHealthUI();
            showVictory();
          }
        }
      }
    }

    sword.rotation.y = player.yaw + Math.PI / 4;
  }

  function updateToves(dt) {
    if (gameState !== 'playing') return;

    toves.forEach(function(tove) {
      if (!tove.alive) return;

      tove.phase += dt * tove.speed;

      if (tove.gyring) {
        var gx = Math.cos(tove.phase) * 0.1;
        tove.mesh.position.x += gx;
      }

      if (tove.gimbling) {
        var gy = Math.sin(tove.phase * 1.5) * 0.05;
        tove.mesh.position.y += gy;
      }

      tove.mesh.rotation.y += dt * 2;

      var distToPlayer = tove.mesh.position.distanceTo(player.mesh.position);
      if (distToPlayer < 2) {
        health -= 20 * dt;
        updateHealthUI();
        if (health <= 0) {
          health = 0;
          updateHealthUI();
          gameState = 'gameover';
        }
      }
    });
  }

  function updateJabberwock(dt) {
    if (!jabberwock || gameState !== 'playing') return;

    var distToPlayer = jabberwock.mesh.position.distanceTo(player.mesh.position);

    if (jabberwock.whiffing) {
      jabberwock.whiffPhase += dt * 3;
      jabberwock.mesh.position.y = Math.sin(jabberwock.whiffPhase) * 2;
      jabberwock.mesh.rotation.z = Math.sin(jabberwock.whiffPhase * 0.5) * 0.2;

      if (distToPlayer < 50) {
        jabberwock.whiffing = false;
        jabberwock.attacking = true;
        showJabberwockPoem();
      }
    }

    if (jabberwock.attacking) {
      var dir = new THREE.Vector3()
        .subVectors(player.mesh.position, jabberwock.mesh.position)
        .normalize();

      jabberwock.mesh.position.x += dir.x * 8 * dt;
      jabberwock.mesh.position.z += dir.z * 8 * dt;
      jabberwock.mesh.lookAt(player.mesh.position);

      if (distToPlayer < 4) {
        health -= 20 * dt;
        updateHealthUI();
        if (health <= 0) {
          health = 0;
          updateHealthUI();
          gameState = 'gameover';
        }
      }

      if (distToPlayer > 30) {
        jabberwock.attacking = false;
        jabberwock.whiffing = true;
        jabberwock.whiffPhase = 0;
      }
    }
  }

  function updateCamera() {
    if (!player) return;

    var targetX = player.mesh.position.x;
    var targetZ = player.mesh.position.z + 25;
    var targetY = 12;

    camera.position.x += (targetX - camera.position.x) * 0.05;
    camera.position.y += (targetY - camera.position.y) * 0.05;
    camera.position.z += (targetZ - camera.position.z) * 0.05;

    camera.lookAt(player.mesh.position);
  }

  function animate(timestamp) {
    requestAnimationFrame(animate);

    var dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = timestamp;

    if (gameState === 'playing') {
      updatePlayer(dt);
      updateToves(dt);
      updateJabberwock(dt);
      updateCamera();
    }

    frameCount++;
    if (timestamp - lastFpsUpdate > 1000) {
      currentFps = Math.round(frameCount * 1000 / (timestamp - lastFpsUpdate));
      fpsEl.textContent = 'FPS: ' + currentFps;
      frameCount = 0;
      lastFpsUpdate = timestamp;
    }

    renderer.render(scene, camera);
  }

  if (typeof THREE !== 'undefined') {
    init();
  } else {
    document.body.innerHTML = '<p style="color:#f4a261;text-align:center;padding:50px;font-size:24px;">Three.js failed to load. Please check your internet connection.</p>';
  }
})();
