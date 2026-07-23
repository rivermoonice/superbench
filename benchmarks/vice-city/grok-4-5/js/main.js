(() => {
  'use strict';

  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0;
  function resize() {
    W = canvas.width = innerWidth * devicePixelRatio;
    H = canvas.height = innerHeight * devicePixelRatio;
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Camera
  let camX = 0, camY = 0, zoom = 1;
  let dragging = false, lx = 0, ly = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lx = e.clientX;
    ly = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    camX += (e.clientX - lx) / zoom;
    camY += (e.clientY - ly) / zoom;
    lx = e.clientX;
    ly = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const f = e.deltaY > 0 ? 0.92 : 1.08;
    zoom = Math.max(0.35, Math.min(2.5, zoom * f));
  }, { passive: false });

  // Seeded RNG
  function mulberry32(a) {
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // City data
  let seed = (Math.random() * 1e9) | 0;
  let buildings = [];
  let streets = []; // horizontal and vertical road segments
  let cars = [];
  let landmarks = [];
  let night = false;
  let trafficOn = false;
  let quakeT = 0;
  let genTime = 0;
  let stagger = []; // for build animation
  let staggerStart = 0;

  const GRID = 18;
  const CELL = 48;
  const ROAD = 14;

  const ZONES = ['residential', 'commercial', 'industrial', 'mixed'];
  const ZONE_COLORS_DAY = {
    residential: ['#c4a882', '#b89870', '#d0b090', '#a88868'],
    commercial: ['#8898a8', '#708090', '#98a8b8', '#607080'],
    industrial: ['#8a8070', '#706858', '#9a9080', '#605848'],
    mixed: ['#a09098', '#887880', '#b0a0a8', '#706068']
  };
  const ZONE_COLORS_NIGHT = {
    residential: ['#3a3040', '#2a2030', '#403848', '#322838'],
    commercial: ['#283848', '#1a2838', '#304050', '#203040'],
    industrial: ['#302828', '#201818', '#383030', '#282020'],
    mixed: ['#302838', '#201828', '#383040', '#282030']
  };

  function generate(newSeed) {
    const t0 = performance.now();
    seed = newSeed ?? ((Math.random() * 1e9) | 0);
    const rnd = mulberry32(seed);
    buildings = [];
    streets = [];
    cars = [];
    landmarks = [];

    // Zoning map
    const zoneMap = [];
    for (let gy = 0; gy < GRID; gy++) {
      zoneMap[gy] = [];
      for (let gx = 0; gx < GRID; gx++) {
        const cx = gx / GRID - 0.5;
        const cy = gy / GRID - 0.5;
        const d = Math.hypot(cx, cy);
        let z;
        if (d < 0.15) z = 'commercial';
        else if (cx > 0.2 && cy > 0.1) z = 'industrial';
        else if (cx < -0.15) z = 'residential';
        else z = rnd() > 0.5 ? 'mixed' : 'residential';
        // occasional override
        if (rnd() < 0.08) z = ZONES[(rnd() * 4) | 0];
        zoneMap[gy][gx] = z;
      }
    }

    // Street grid — irregular blocks
    const hRoads = new Set([0, GRID]);
    const vRoads = new Set([0, GRID]);
    for (let i = 2; i < GRID; i += 2 + ((rnd() * 2) | 0)) {
      hRoads.add(i);
      vRoads.add(i);
    }
    // ensure some mid roads
    hRoads.add((GRID / 2) | 0);
    vRoads.add((GRID / 2) | 0);

    // Plaza landmark (clear block)
    const plazaGx = 4 + ((rnd() * (GRID - 8)) | 0);
    const plazaGy = 4 + ((rnd() * (GRID - 8)) | 0);
    landmarks.push({
      type: 'plaza',
      gx: plazaGx,
      gy: plazaGy,
      x: plazaGx * CELL,
      y: plazaGy * CELL,
      w: CELL * 2 - ROAD,
      h: CELL * 2 - ROAD
    });

    // Tower landmark
    const towerGx = 2 + ((rnd() * (GRID - 4)) | 0);
    const towerGy = 2 + ((rnd() * (GRID - 4)) | 0);
    landmarks.push({
      type: 'tower',
      gx: towerGx,
      gy: towerGy
    });

    // Park
    const parkGx = 1 + ((rnd() * (GRID - 3)) | 0);
    const parkGy = 1 + ((rnd() * (GRID - 3)) | 0);
    landmarks.push({
      type: 'park',
      gx: parkGx,
      gy: parkGy,
      x: parkGx * CELL + ROAD / 2,
      y: parkGy * CELL + ROAD / 2,
      w: CELL - ROAD,
      h: CELL - ROAD
    });

    function isLandmarkCell(gx, gy) {
      for (const L of landmarks) {
        if (L.type === 'plaza' && gx >= L.gx && gx < L.gx + 2 && gy >= L.gy && gy < L.gy + 2) return true;
        if (L.type === 'park' && gx === L.gx && gy === L.gy) return true;
      }
      return false;
    }

    // Buildings per cell
    for (let gy = 0; gy < GRID; gy++) {
      for (let gx = 0; gx < GRID; gx++) {
        if (isLandmarkCell(gx, gy)) continue;
        const zone = zoneMap[gy][gx];
        const baseX = gx * CELL + ROAD / 2;
        const baseY = gy * CELL + ROAD / 2;
        const cellW = CELL - ROAD;
        const cellH = CELL - ROAD;

        // subdivide into 1-4 buildings
        const cols = rnd() > 0.55 ? 2 : 1;
        const rows = rnd() > 0.6 ? 2 : 1;
        const gap = 3;
        const bw = (cellW - gap * (cols - 1)) / cols;
        const bh = (cellH - gap * (rows - 1)) / rows;

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (rnd() < 0.08) continue; // empty lot
            let floors;
            if (zone === 'commercial') floors = 4 + ((rnd() * 14) | 0);
            else if (zone === 'industrial') floors = 2 + ((rnd() * 5) | 0);
            else if (zone === 'mixed') floors = 3 + ((rnd() * 8) | 0);
            else floors = 2 + ((rnd() * 5) | 0);

            // tower cell boost
            if (gx === towerGx && gy === towerGy) floors = 18 + ((rnd() * 10) | 0);

            const colors = ZONE_COLORS_DAY[zone];
            const color = colors[(rnd() * colors.length) | 0];
            const nightColors = ZONE_COLORS_NIGHT[zone];
            const nightColor = nightColors[(rnd() * nightColors.length) | 0];

            const roof = rnd() < 0.3 ? 'peak' : rnd() < 0.5 ? 'flat' : 'antenna';
            const winCols = Math.max(2, (bw / 7) | 0);
            const winRows = Math.max(1, floors - 1);
            const windows = [];
            for (let wy = 0; wy < winRows; wy++) {
              for (let wx = 0; wx < winCols; wx++) {
                if (rnd() < 0.15) continue;
                windows.push({
                  wx, wy,
                  lit: rnd() < (zone === 'commercial' ? 0.55 : 0.35)
                });
              }
            }

            buildings.push({
              x: baseX + c * (bw + gap) + rnd() * 1.5,
              y: baseY + r * (bh + gap) + rnd() * 1.5,
              w: bw - 2,
              d: bh - 2, // depth in iso
              floors,
              h: floors * 7,
              zone,
              color,
              nightColor,
              roof,
              windows,
              winCols,
              winRows,
              row: gy,
              units: floors * (zone === 'residential' ? 2 : zone === 'commercial' ? 4 : 1)
            });
          }
        }
      }
    }

    // Street network for cars
    for (const gy of hRoads) {
      streets.push({
        axis: 'h',
        y: gy * CELL,
        x0: 0,
        x1: GRID * CELL
      });
    }
    for (const gx of vRoads) {
      streets.push({
        axis: 'v',
        x: gx * CELL,
        y0: 0,
        y1: GRID * CELL
      });
    }

    // sort buildings for painter's algorithm (iso: x+y)
    buildings.sort((a, b) => (a.x + a.y) - (b.x + b.y));

    genTime = performance.now() - t0;
    stagger = buildings.map((_, i) => i);
    staggerStart = performance.now();

    // Center camera
    const worldW = GRID * CELL;
    camX = innerWidth / 2 / zoom - isoX(worldW / 2, worldW / 2);
    camY = innerHeight / 2 / zoom - isoY(worldW / 2, worldW / 2) + 80;

    updateStats();
    if (trafficOn) spawnCars();
  }

  function isoX(x, y) {
    return (x - y) * 0.7071;
  }
  function isoY(x, y, z = 0) {
    return (x + y) * 0.3536 - z;
  }

  function spawnCars() {
    cars = [];
    const rnd = mulberry32(seed + 99);
    const n = Math.min(40, streets.length * 2);
    for (let i = 0; i < n; i++) {
      const s = streets[(rnd() * streets.length) | 0];
      const colors = ['#e04040', '#4080e0', '#e0c040', '#40c080', '#c040e0', '#e08040'];
      if (s.axis === 'h') {
        cars.push({
          axis: 'h',
          x: s.x0 + rnd() * (s.x1 - s.x0),
          y: s.y + 4,
          speed: 20 + rnd() * 35,
          dir: rnd() > 0.5 ? 1 : -1,
          color: colors[(rnd() * colors.length) | 0],
          len: 10 + rnd() * 6,
          wait: 0
        });
      } else {
        cars.push({
          axis: 'v',
          x: s.x + 4,
          y: s.y0 + rnd() * (s.y1 - s.y0),
          speed: 20 + rnd() * 35,
          dir: rnd() > 0.5 ? 1 : -1,
          color: colors[(rnd() * colors.length) | 0],
          len: 10 + rnd() * 6,
          wait: 0
        });
      }
    }
  }

  function updateStats() {
    document.getElementById('stat-buildings').textContent = String(buildings.length);
    const pop = buildings.reduce((s, b) => s + b.units, 0);
    document.getElementById('stat-pop').textContent = pop.toLocaleString();
    document.getElementById('stat-render').textContent = `${genTime.toFixed(1)} ms`;
  }

  // Drawing
  function drawSky(w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (night) {
      g.addColorStop(0, '#050818');
      g.addColorStop(0.5, '#0a1530');
      g.addColorStop(1, '#1a2040');
    } else {
      g.addColorStop(0, '#4a80c0');
      g.addColorStop(0.45, '#88b8e0');
      g.addColorStop(0.75, '#f0c890');
      g.addColorStop(1, '#f8a860');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    if (night) {
      // moon
      ctx.fillStyle = '#e8e0c8';
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.15, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a1530';
      ctx.beginPath();
      ctx.arc(w * 0.78 + 10, h * 0.14, 22, 0, Math.PI * 2);
      ctx.fill();
      // stars
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 60; i++) {
        const sx = ((i * 97) % w);
        const sy = ((i * 53) % (h * 0.45));
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
      // horizon glow
      const hg = ctx.createLinearGradient(0, h * 0.55, 0, h);
      hg.addColorStop(0, 'rgba(40,30,60,0)');
      hg.addColorStop(1, 'rgba(80,50,20,0.35)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
    } else {
      // sun
      ctx.fillStyle = '#ffe8a0';
      ctx.beginPath();
      ctx.arc(w * 0.15, h * 0.22, 36, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function visibleBuilding(b, t) {
    if (reducedMotion) return true;
    const rowDelay = b.row * 50;
    return t - staggerStart >= rowDelay;
  }

  function drawBuilding(b) {
    const h = b.h;
    const x = b.x, y = b.y, w = b.w, d = b.d;
    // isometric box: top diamond + left + right faces
    const p = [
      [isoX(x, y), isoY(x, y, 0)], // front bottom-ish
    ];
    // corners of base
    const b0 = { x: isoX(x, y), y: isoY(x, y, 0) };
    const b1 = { x: isoX(x + w, y), y: isoY(x + w, y, 0) };
    const b2 = { x: isoX(x + w, y + d), y: isoY(x + w, y + d, 0) };
    const b3 = { x: isoX(x, y + d), y: isoY(x, y + d, 0) };
    const t0 = { x: isoX(x, y), y: isoY(x, y, h) };
    const t1 = { x: isoX(x + w, y), y: isoY(x + w, y, h) };
    const t2 = { x: isoX(x + w, y + d), y: isoY(x + w, y + d, h) };
    const t3 = { x: isoX(x, y + d), y: isoY(x, y + d, h) };

    const base = night ? b.nightColor : b.color;
    // shadow (day)
    if (!night) {
      ctx.fillStyle = 'rgba(40,30,20,0.25)';
      const sx = 12, sy = 6;
      ctx.beginPath();
      ctx.moveTo(b0.x + sx, b0.y + sy);
      ctx.lineTo(b1.x + sx, b1.y + sy);
      ctx.lineTo(b2.x + sx, b2.y + sy);
      ctx.lineTo(b3.x + sx, b3.y + sy);
      ctx.closePath();
      ctx.fill();
    }

    // left face (darker)
    ctx.fillStyle = shade(base, night ? 0.7 : 0.75);
    ctx.beginPath();
    ctx.moveTo(b0.x, b0.y);
    ctx.lineTo(t0.x, t0.y);
    ctx.lineTo(t3.x, t3.y);
    ctx.lineTo(b3.x, b3.y);
    ctx.closePath();
    ctx.fill();

    // right face
    ctx.fillStyle = shade(base, night ? 0.55 : 0.6);
    ctx.beginPath();
    ctx.moveTo(b0.x, b0.y);
    ctx.lineTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.closePath();
    ctx.fill();

    // top
    ctx.fillStyle = shade(base, night ? 0.9 : 1.1);
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t3.x, t3.y);
    ctx.closePath();
    ctx.fill();

    // roof detail
    if (b.roof === 'peak') {
      const peak = { x: isoX(x + w / 2, y + d / 2), y: isoY(x + w / 2, y + d / 2, h + 10) };
      ctx.fillStyle = shade(base, 0.85);
      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.lineTo(peak.x, peak.y);
      ctx.closePath();
      ctx.fill();
    } else if (b.roof === 'antenna') {
      ctx.strokeStyle = night ? '#666' : '#555';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(t2.x - 4, t2.y);
      ctx.lineTo(t2.x - 4, t2.y - 12);
      ctx.stroke();
    }

    // windows on right face
    const floorH = h / b.floors;
    for (const win of b.windows) {
      const fy = (win.wy + 1) * floorH;
      const fx = (win.wx + 0.5) / b.winCols * w;
      const wx0 = isoX(x + fx, y);
      const wy0 = isoY(x + fx, y, fy);
      const ww = 3, wh = 3;
      if (night && win.lit) {
        ctx.fillStyle = win.wx % 3 === 0 ? '#f0c040' : '#e8e0a0';
      } else if (night) {
        ctx.fillStyle = 'rgba(20,30,50,0.6)';
      } else {
        ctx.fillStyle = 'rgba(40,60,90,0.45)';
      }
      ctx.fillRect(wx0 - ww / 2, wy0 - wh, ww, wh);
    }
  }

  function shade(hex, m) {
    const n = parseInt(hex.slice(1), 16);
    let r = ((n >> 16) & 255) * m;
    let g = ((n >> 8) & 255) * m;
    let b = (n & 255) * m;
    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }

  function drawGround() {
    const world = GRID * CELL;
    // ground plane
    ctx.fillStyle = night ? '#1a2030' : '#5a6a4a';
    const c0 = { x: isoX(0, 0), y: isoY(0, 0) };
    const c1 = { x: isoX(world, 0), y: isoY(world, 0) };
    const c2 = { x: isoX(world, world), y: isoY(world, world) };
    const c3 = { x: isoX(0, world), y: isoY(0, world) };
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y);
    ctx.lineTo(c1.x, c1.y);
    ctx.lineTo(c2.x, c2.y);
    ctx.lineTo(c3.x, c3.y);
    ctx.closePath();
    ctx.fill();

    // streets
    ctx.strokeStyle = night ? '#2a3040' : '#4a4a50';
    ctx.lineWidth = ROAD * 0.7;
    ctx.lineCap = 'butt';
    for (const s of streets) {
      ctx.beginPath();
      if (s.axis === 'h') {
        ctx.moveTo(isoX(s.x0, s.y), isoY(s.x0, s.y));
        ctx.lineTo(isoX(s.x1, s.y), isoY(s.x1, s.y));
      } else {
        ctx.moveTo(isoX(s.x, s.y0), isoY(s.x, s.y0));
        ctx.lineTo(isoX(s.x, s.y1), isoY(s.x, s.y1));
      }
      ctx.stroke();
    }

    // street lights at night
    if (night) {
      for (const s of streets) {
        if (s.axis === 'h') {
          for (let x = 0; x < GRID * CELL; x += CELL) {
            const px = isoX(x, s.y);
            const py = isoY(x, s.y, 8);
            ctx.fillStyle = 'rgba(255,200,100,0.15)';
            ctx.beginPath();
            ctx.arc(px, py + 10, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f0c060';
            ctx.fillRect(px - 1, py - 2, 2, 6);
          }
        }
      }
    }

    // landmarks
    for (const L of landmarks) {
      if (L.type === 'plaza') {
        ctx.fillStyle = night ? '#2a2838' : '#c8c0b0';
        const p0 = { x: isoX(L.x, L.y), y: isoY(L.x, L.y) };
        const p1 = { x: isoX(L.x + L.w, L.y), y: isoY(L.x + L.w, L.y) };
        const p2 = { x: isoX(L.x + L.w, L.y + L.h), y: isoY(L.x + L.w, L.y + L.h) };
        const p3 = { x: isoX(L.x, L.y + L.h), y: isoY(L.x, L.y + L.h) };
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();
        // fountain
        ctx.fillStyle = night ? '#4060a0' : '#60a0c0';
        const fx = isoX(L.x + L.w / 2, L.y + L.h / 2);
        const fy = isoY(L.x + L.w / 2, L.y + L.h / 2, 4);
        ctx.beginPath();
        ctx.arc(fx, fy, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (L.type === 'park') {
        ctx.fillStyle = night ? '#1a3020' : '#4a8a48';
        const p0 = { x: isoX(L.x, L.y), y: isoY(L.x, L.y) };
        const p1 = { x: isoX(L.x + L.w, L.y), y: isoY(L.x + L.w, L.y) };
        const p2 = { x: isoX(L.x + L.w, L.y + L.h), y: isoY(L.x + L.w, L.y + L.h) };
        const p3 = { x: isoX(L.x, L.y + L.h), y: isoY(L.x, L.y + L.h) };
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();
        // trees
        for (let i = 0; i < 5; i++) {
          const tx = L.x + 8 + (i % 3) * 12;
          const ty = L.y + 8 + ((i / 3) | 0) * 14;
          const px = isoX(tx, ty);
          const py = isoY(tx, ty, 6);
          ctx.fillStyle = night ? '#1a4028' : '#2a6a30';
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawCar(car) {
    const px = isoX(car.x, car.y);
    const py = isoY(car.x, car.y, 2);
    ctx.fillStyle = car.color;
    if (car.axis === 'h') {
      ctx.fillRect(px - car.len / 2, py - 2, car.len, 4);
    } else {
      ctx.fillRect(px - 2, py - car.len / 2, 4, car.len * 0.5);
    }
    if (night) {
      ctx.fillStyle = '#ffe080';
      ctx.fillRect(px + (car.dir > 0 ? car.len / 2 - 1 : -car.len / 2), py - 1, 2, 2);
    }
  }

  function updateCars(dt) {
    if (!trafficOn || reducedMotion) return;
    const world = GRID * CELL;
    for (const car of cars) {
      if (car.wait > 0) {
        car.wait -= dt;
        continue;
      }
      // simple intersection stop
      if (Math.random() < 0.002) {
        car.wait = 0.4 + Math.random() * 0.8;
        continue;
      }
      if (car.axis === 'h') {
        car.x += car.speed * car.dir * dt;
        if (car.x > world) car.x = 0;
        if (car.x < 0) car.x = world;
      } else {
        car.y += car.speed * car.dir * dt;
        if (car.y > world) car.y = 0;
        if (car.y < 0) car.y = world;
      }
    }
  }

  // Controls
  document.getElementById('btn-regen').addEventListener('click', () => generate());
  document.getElementById('btn-daynight').addEventListener('click', () => {
    night = !night;
    document.getElementById('btn-daynight').classList.toggle('active', night);
  });
  document.getElementById('btn-quake').addEventListener('click', () => {
    if (reducedMotion) return;
    quakeT = 3;
    const badge = document.getElementById('earthquake-badge');
    badge.classList.remove('hidden');
    setTimeout(() => badge.classList.add('hidden'), 3000);
  });
  document.getElementById('btn-traffic').addEventListener('click', () => {
    trafficOn = !trafficOn;
    document.getElementById('btn-traffic').classList.toggle('active', trafficOn);
    if (trafficOn) spawnCars();
    else cars = [];
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyR') generate();
    if (e.code === 'KeyN') {
      night = !night;
      document.getElementById('btn-daynight').classList.toggle('active', night);
    }
    if (e.code === 'KeyE') document.getElementById('btn-quake').click();
    if (e.code === 'KeyT') document.getElementById('btn-traffic').click();
  });

  // Loop
  let frames = 0, fps = 0, lastFps = performance.now();
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frames++;
    if (now - lastFps >= 1000) {
      fps = frames;
      frames = 0;
      lastFps = now;
      document.getElementById('fps').textContent = `FPS: ${fps}`;
    }

    updateCars(dt);
    if (quakeT > 0) quakeT -= dt;

    const w = innerWidth, h = innerHeight;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    drawSky(w, h);

    ctx.save();
    let shakeX = 0, shakeY = 0;
    if (quakeT > 0 && !reducedMotion) {
      shakeX = Math.sin(now * 0.05) * 8 * (quakeT / 3);
      shakeY = Math.cos(now * 0.07) * 6 * (quakeT / 3);
    }
    ctx.translate(w / 2 + shakeX, h / 2 + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(camX - w / 2 / zoom, camY - h / 2 / zoom);

    drawGround();

    const sway = (quakeT > 0 && !reducedMotion) ? Math.sin(now * 0.04) * 3 * (quakeT / 3) : 0;
    for (const b of buildings) {
      if (!visibleBuilding(b, now)) continue;
      ctx.save();
      if (sway) ctx.translate(sway * (b.h / 80), 0);
      drawBuilding(b);
      ctx.restore();
    }

    if (trafficOn && !reducedMotion) {
      for (const car of cars) drawCar(car);
    }

    ctx.restore();
  }

  generate();
  requestAnimationFrame(frame);
})();
