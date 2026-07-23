(function() {
  'use strict';

  const canvas = document.getElementById('city');
  const ctx = canvas.getContext('2d');
  const buildingCountEl = document.getElementById('building-count');
  const populationEl = document.getElementById('population');
  const renderTimeEl = document.getElementById('render-time');
  const fpsEl = document.getElementById('fps');
  const earthquakeBadge = document.getElementById('earthquake-badge');

  const btnRegenerate = document.getElementById('btn-regenerate');
  const btnDayNight = document.getElementById('btn-daynight');
  const btnEarthquake = document.getElementById('btn-earthquake');
  const btnTraffic = document.getElementById('btn-traffic');

  let width, height;
  let buildings = [];
  let vehicles = [];
  let isNight = false;
  let hasTraffic = false;
  let isEarthquake = false;
  let earthquakeTime = 0;

  let camera = { x: 0, y: 0, zoom: 1 };
  let isDragging = false;
  let lastMouse = { x: 0, y: 0 };

  let lastFrameTime = 0;
  let frameCount = 0;
  let lastFpsUpdate = 0;
  let currentFps = 0;
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const GRID_SIZE = 60;
  const BUILDING_COLORS_DAY = ['#4a5568', '#718096', '#a0aec0', '#2d3748', '#553c9a', '#744210'];
  const WINDOW_COLOR_DAY = '#ffd166';
  const WINDOW_COLOR_NIGHT = '#fbbf24';

  function resize() {
    width = window.innerWidth - 180;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    generateCity();
  }

  function generateCity() {
    const startTime = performance.now();
    buildings = [];

    const gridW = Math.ceil(width / GRID_SIZE) + 2;
    const gridH = Math.ceil(height / GRID_SIZE) + 2;

    const landmarkX = Math.floor(gridW * 0.5);
    const landmarkY = Math.floor(gridH * 0.5);

    for (let gx = 1; gx < gridW - 1; gx++) {
      for (let gy = 1; gy < gridH - 1; gy++) {
        const isRoadX = gx % 4 === 0;
        const isRoadY = gy % 4 === 0;

        if (isRoadX || isRoadY) continue;

        const isLandmark = Math.abs(gx - landmarkX) <= 1 && Math.abs(gy - landmarkY) <= 1;

        const dist = Math.hypot(gx - landmarkX, gy - landmarkY);
        const maxHeight = isLandmark ? 120 : Math.max(30, 100 - dist * 3);

        const building = {
          x: gx * GRID_SIZE,
          y: gy * GRID_SIZE,
          w: GRID_SIZE * 0.7,
          d: GRID_SIZE * 0.7,
          h: 30 + Math.random() * maxHeight,
          color: BUILDING_COLORS_DAY[Math.floor(Math.random() * BUILDING_COLORS_DAY.length)],
          windows: generateWindows(),
          isLandmark
        };

        buildings.push(building);
      }
    }

    vehicles = [];

    const endTime = performance.now();
    buildingCountEl.textContent = buildings.length;
    populationEl.textContent = Math.floor(buildings.length * 42);
    renderTimeEl.textContent = Math.round(endTime - startTime);

    render();
  }

  function generateWindows() {
    const windows = [];
    const rows = 4 + Math.floor(Math.random() * 8);
    const cols = 2 + Math.floor(Math.random() * 3);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() > 0.3) {
          windows.push({ r, c, lit: Math.random() > 0.5 });
        }
      }
    }
    return windows;
  }

  function shadeColor(color, percent) {
    const num = parseInt(color.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, Math.min(255, (num >> 16) + amt));
    const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt));
    const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
    return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
  }

  function drawIso(x, y, w, d, h, color) {
    const isoX = (x - y) * 0.866;
    const isoY = (x + y) * 0.5;

    ctx.fillStyle = color;

    ctx.beginPath();
    ctx.moveTo(isoX, isoY - h);
    ctx.lineTo(isoX + w * 0.866, isoY + w * 0.5 - h);
    ctx.lineTo(isoX + (w + d) * 0.866, isoY + (w - d) * 0.5 - h);
    ctx.lineTo(isoX + d * 0.866, isoY + d * 0.5 - h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeColor(color, -20);
    ctx.beginPath();
    ctx.moveTo(isoX, isoY - h);
    ctx.lineTo(isoX + d * 0.866, isoY + d * 0.5 - h);
    ctx.lineTo(isoX + d * 0.866, isoY + d * 0.5);
    ctx.lineTo(isoX, isoY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeColor(color, -40);
    ctx.beginPath();
    ctx.moveTo(isoX + d * 0.866, isoY + d * 0.5 - h);
    ctx.lineTo(isoX + (w + d) * 0.866, isoY + (w - d) * 0.5 - h);
    ctx.lineTo(isoX + (w + d) * 0.866, isoY + (w - d) * 0.5);
    ctx.lineTo(isoX + d * 0.866, isoY + d * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  function drawWindows(building, offsetX, offsetY) {
    const winColor = isNight ? WINDOW_COLOR_NIGHT : WINDOW_COLOR_DAY;

    building.windows.forEach(win => {
      const wx = offsetX + win.c * 6 + 2;
      const wy = offsetY - building.h + win.r * 8 + 5;

      if (isNight && win.lit) {
        ctx.fillStyle = winColor;
        ctx.shadowColor = winColor;
        ctx.shadowBlur = 3;
      } else if (!isNight) {
        ctx.fillStyle = winColor;
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = '#222';
        ctx.shadowBlur = 0;
      }

      ctx.fillRect(wx, wy, 4, 5);
    });
    ctx.shadowBlur = 0;
  }

  function drawRoof(building, isoX, isoY) {
    if (building.isLandmark) {
      ctx.fillStyle = '#ffd700';
      ctx.beginPath();
      ctx.moveTo(isoX + building.w * 0.5, isoY - building.h - 20);
      ctx.lineTo(isoX + building.w * 0.6, isoY - building.h - 5);
      ctx.lineTo(isoX + building.w * 0.4, isoY - building.h - 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawStreets() {
    const streetColor = isNight ? '#1a1a2e' : '#2d3748';
    ctx.fillStyle = streetColor;
    ctx.fillRect(0, 0, width, height);

    const gridW = Math.ceil(width / GRID_SIZE);
    const gridH = Math.ceil(height / GRID_SIZE);

    ctx.strokeStyle = isNight ? '#333' : '#4a5568';
    ctx.lineWidth = GRID_SIZE * 0.7;

    for (let gx = 0; gx <= gridW; gx++) {
      if (gx % 4 === 0) {
        const x = gx * GRID_SIZE;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
    }

    for (let gy = 0; gy <= gridH; gy++) {
      if (gy % 4 === 0) {
        const y = gy * GRID_SIZE;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    }

    if (isNight) {
      const plazaX = Math.floor(gridW * 0.5) * GRID_SIZE + GRID_SIZE / 2;
      const plazaY = Math.floor(gridH * 0.5) * GRID_SIZE + GRID_SIZE / 2;

      const gradient = ctx.createRadialGradient(plazaX, plazaY, 0, plazaX, plazaY, 80);
      gradient.addColorStop(0, 'rgba(255, 209, 102, 0.3)');
      gradient.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(plazaX, plazaY, 80, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBuildings() {
    buildings.sort((a, b) => (a.x + a.y) - (b.x + b.y));

    buildings.forEach(building => {
      const isoX = (building.x - camera.x) * camera.zoom + width / 2 - (building.y - camera.y) * camera.zoom * 0.5;
      const isoY = (building.x - camera.x) * camera.zoom * 0.5 + (building.y - camera.y) * camera.zoom * 0.5 + height / 2;

      if (isoX < -200 || isoX > width + 200 || isoY < -200 || isoY > height + 200) return;

      const color = isNight ? shadeColor(building.color, -30) : building.color;
      drawIso(isoX, isoY, building.w * camera.zoom, building.d * camera.zoom, building.h * camera.zoom, color);
      drawWindows(building, isoX, isoY);
      drawRoof(building, isoX, isoY);
    });
  }

  function drawSky() {
    if (isNight) {
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#0a0a1a');
      gradient.addColorStop(0.5, '#1a1a3a');
      gradient.addColorStop(1, '#2d1b4e');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#fff';
      for (let i = 0; i < 80; i++) {
        const sx = (i * 137) % width;
        const sy = (i * 89) % (height * 0.5);
        const size = ((i * 17) % 3) * 0.5 + 0.5;
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#87ceeb');
      gradient.addColorStop(0.4, '#ffd89b');
      gradient.addColorStop(1, '#f4a261');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function updateVehicles(dt) {
    if (!hasTraffic) return;

    if (vehicles.length < 15 && Math.random() < 0.05) {
      const startTop = Math.random() < 0.5;
      const gridW = Math.ceil(width / GRID_SIZE);
      const gridH = Math.ceil(height / GRID_SIZE);

      let x, y, dir;
      if (startTop) {
        const roadIdx = Math.floor(Math.random() * gridW / 4) * 4 + 2;
        x = roadIdx * GRID_SIZE;
        y = 0;
        dir = 1;
      } else {
        const roadIdx = Math.floor(Math.random() * gridH / 4) * 4 + 2;
        x = 0;
        y = roadIdx * GRID_SIZE;
        dir = 2;
      }

      vehicles.push({
        x, y,
        speed: 50 + Math.random() * 80,
        color: ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6'][Math.floor(Math.random() * 5)],
        dir
      });
    }

    vehicles = vehicles.filter(v => {
      if (v.dir === 1) {
        v.y += v.speed * dt;
        return v.y < height;
      } else {
        v.x += v.speed * dt;
        return v.x < width;
      }
    });
  }

  function drawVehicles() {
    vehicles.forEach(v => {
      ctx.fillStyle = v.color;
      if (v.dir === 1) {
        ctx.fillRect(v.x - 4, v.y - 8, 8, 16);
        ctx.fillStyle = '#fff';
        ctx.fillRect(v.x - 3, v.y - 6, 6, 4);
      } else {
        ctx.fillRect(v.x - 8, v.y - 4, 16, 8);
        ctx.fillStyle = '#fff';
        ctx.fillRect(v.x - 6, v.y - 3, 4, 6);
      }
    });
  }

  function render() {
    ctx.save();

    if (isEarthquake && !reducedMotion) {
      const shakeX = (Math.random() - 0.5) * 15;
      const shakeY = (Math.random() - 0.5) * 15;
      ctx.translate(shakeX, shakeY);
    }

    drawSky();
    drawStreets();
    drawBuildings();

    if (hasTraffic) {
      drawVehicles();
    }

    if (isNight) {
      ctx.fillStyle = 'rgba(0, 0, 50, 0.2)';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  function animate(timestamp) {
    requestAnimationFrame(animate);

    const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = timestamp;

    frameCount++;
    const now = performance.now();
    if (now - lastFpsUpdate > 1000) {
      currentFps = Math.round(frameCount * 1000 / (now - lastFpsUpdate));
      fpsEl.textContent = `FPS: ${currentFps}`;
      frameCount = 0;
      lastFpsUpdate = now;
    }

    if (isEarthquake) {
      earthquakeTime += dt;
      if (earthquakeTime > 3) {
        isEarthquake = false;
        earthquakeTime = 0;
        earthquakeBadge.classList.add('hidden');
      }
    }

    updateVehicles(dt);
    render();
  }

  function setupControls() {
    btnRegenerate.addEventListener('click', () => {
      generateCity();
    });

    btnDayNight.addEventListener('click', () => {
      isNight = !isNight;
      buildings.forEach(b => {
        b.windows.forEach(w => {
          if (isNight) w.lit = Math.random() > 0.3;
        });
      });
    });

    btnEarthquake.addEventListener('click', () => {
      isEarthquake = true;
      earthquakeTime = 0;
      earthquakeBadge.classList.remove('hidden');
    });

    btnTraffic.addEventListener('click', () => {
      hasTraffic = !hasTraffic;
      if (!hasTraffic) vehicles = [];
    });

    canvas.addEventListener('mousedown', e => {
      isDragging = true;
      lastMouse = { x: e.clientX, y: e.clientY };
    });

    canvas.addEventListener('mousemove', e => {
      if (!isDragging) return;
      camera.x += (e.clientX - lastMouse.x) / camera.zoom;
      camera.y += (e.clientY - lastMouse.y) / camera.zoom;
      lastMouse = { x: e.clientX, y: e.clientY };
    });

    canvas.addEventListener('mouseup', () => isDragging = false);
    canvas.addEventListener('mouseleave', () => isDragging = false);

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      camera.zoom = Math.max(0.5, Math.min(3, camera.zoom * zoomFactor));
    });

    window.addEventListener('resize', resize);
  }

  resize();
  setupControls();
  lastFrameTime = performance.now();
  animate(lastFrameTime);
})();
