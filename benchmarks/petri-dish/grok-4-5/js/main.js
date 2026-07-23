(() => {
  'use strict';

  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d', { alpha: false });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, dpr = 1;
  let cx = 0, cy = 0, radius = 0;

  // Agents
  let prey = [];
  let predators = [];
  let food = [];

  // Sim state
  let paused = false;
  let speed = reducedMotion ? 0.5 : 1;
  let trailCanvas, trailCtx;
  let dishTexture;

  // Chart history — 60s of sim time, samples
  const HISTORY_SEC = 60;
  const chartSamples = []; // {t, prey, pred}
  let simTime = 0;
  let lastChartSample = 0;
  let chartDrawAcc = 0;

  // DOM
  const fpsEl = document.getElementById('fps');
  const countEl = document.getElementById('agent-count');
  const cntPrey = document.getElementById('cnt-prey');
  const cntPred = document.getElementById('cnt-pred');
  const speedVal = document.getElementById('speed-val');
  const btnPause = document.getElementById('btn-pause');

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const rect = canvas.parentElement.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cx = W * 0.5;
    cy = H * 0.5;
    radius = Math.min(W, H) * 0.42;

    // trail layer
    trailCanvas = document.createElement('canvas');
    trailCanvas.width = canvas.width;
    trailCanvas.height = canvas.height;
    trailCtx = trailCanvas.getContext('2d');
    trailCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    buildDishTexture();
  }

  function buildDishTexture() {
    dishTexture = document.createElement('canvas');
    const s = Math.ceil(radius * 2 * dpr);
    dishTexture.width = s;
    dishTexture.height = s;
    const t = dishTexture.getContext('2d');
    t.scale(dpr, dpr);
    const R = radius;
    // base
    const g = t.createRadialGradient(R, R, R * 0.1, R, R, R);
    g.addColorStop(0, '#1a2228');
    g.addColorStop(0.7, '#141a20');
    g.addColorStop(1, '#0e1218');
    t.fillStyle = g;
    t.beginPath();
    t.arc(R, R, R, 0, Math.PI * 2);
    t.fill();
    // faint agar grain
    t.globalAlpha = 0.04;
    for (let i = 0; i < 1200; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * R * 0.98;
      const x = R + Math.cos(a) * r;
      const y = R + Math.sin(a) * r;
      t.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#88a090';
      t.fillRect(x, y, 1.2, 1.2);
    }
    t.globalAlpha = 1;
    // subtle rings
    t.strokeStyle = 'rgba(100,120,110,0.06)';
    t.lineWidth = 1;
    for (let r = R * 0.25; r < R; r += R * 0.18) {
      t.beginPath();
      t.arc(R, R, r, 0, Math.PI * 2);
      t.stroke();
    }
  }

  function randInDish(margin = 20) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * (radius - margin);
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  }

  function bounce(agent) {
    const dx = agent.x - cx;
    const dy = agent.y - cy;
    const d = Math.hypot(dx, dy);
    const maxR = radius - agent.r - 2;
    if (d > maxR) {
      // push in and reflect velocity
      const nx = dx / d;
      const ny = dy / d;
      agent.x = cx + nx * maxR;
      agent.y = cy + ny * maxR;
      const dot = agent.vx * nx + agent.vy * ny;
      agent.vx -= 2 * dot * nx;
      agent.vy -= 2 * dot * ny;
    }
  }

  function makePrey(x, y) {
    return {
      x, y,
      vx: (Math.random() - 0.5) * 60,
      vy: (Math.random() - 0.5) * 60,
      r: 3.5,
      energy: 40 + Math.random() * 20,
      age: 0
    };
  }

  function makePred(x, y) {
    return {
      x, y,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
      r: 7,
      energy: 60 + Math.random() * 20,
      age: 0
    };
  }

  function makeFood() {
    // spawn at edge
    const a = Math.random() * Math.PI * 2;
    const r = radius * 0.85 + Math.random() * radius * 0.1;
    return {
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      r: 1.8,
      life: 20 + Math.random() * 15
    };
  }

  function reset() {
    prey = [];
    predators = [];
    food = [];
    chartSamples.length = 0;
    simTime = 0;
    lastChartSample = 0;
    const p0 = randInDish(40);
    for (let i = 0; i < 30; i++) {
      const o = randInDish(40);
      prey.push(makePrey(p0.x + (Math.random() - 0.5) * 40, p0.y + (Math.random() - 0.5) * 40));
      bounce(prey[prey.length - 1]);
    }
    const d0 = randInDish(50);
    for (let i = 0; i < 5; i++) {
      predators.push(makePred(d0.x + (Math.random() - 0.5) * 30, d0.y + (Math.random() - 0.5) * 30));
      bounce(predators[predators.length - 1]);
    }
    for (let i = 0; i < 40; i++) food.push(makeFood());
    updateCounts();
  }

  function updateCounts() {
    cntPrey.textContent = `(${prey.length})`;
    cntPred.textContent = `(${predators.length})`;
    countEl.textContent = `Prey: ${prey.length} · Predators: ${predators.length}`;
  }

  function nearest(list, x, y, maxDist) {
    let best = null, bestD = maxDist * maxDist;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const dx = a.x - x, dy = a.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  function step(dt) {
    const sdt = dt * speed;
    simTime += sdt;

    // spawn food
    if (food.length < 80 && Math.random() < 0.4 * sdt * 10) {
      food.push(makeFood());
    }

    // food decay
    for (let i = food.length - 1; i >= 0; i--) {
      food[i].life -= sdt;
      if (food[i].life <= 0) food.splice(i, 1);
    }

    // Prey
    for (let i = prey.length - 1; i >= 0; i--) {
      const p = prey[i];
      p.age += sdt;
      p.energy -= 3 * sdt;

      // seek food
      const f = nearest(food, p.x, p.y, 80);
      if (f) {
        const dx = f.x - p.x, dy = f.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d) * 80 * sdt;
        p.vy += (dy / d) * 80 * sdt;
        if (d < p.r + f.r + 2) {
          p.energy += 25;
          const idx = food.indexOf(f);
          if (idx >= 0) food.splice(idx, 1);
        }
      } else {
        // random drift + mild flock
        p.vx += (Math.random() - 0.5) * 40 * sdt;
        p.vy += (Math.random() - 0.5) * 40 * sdt;
        // align with nearby prey
        let ax = 0, ay = 0, n = 0;
        for (let j = 0; j < prey.length; j++) {
          if (j === i) continue;
          const o = prey[j];
          const dx = o.x - p.x, dy = o.y - p.y;
          if (dx * dx + dy * dy < 900) {
            ax += o.vx;
            ay += o.vy;
            n++;
          }
        }
        if (n) {
          p.vx += (ax / n - p.vx) * 0.5 * sdt;
          p.vy += (ay / n - p.vy) * 0.5 * sdt;
        }
      }

      // flee predators
      const pred = nearest(predators, p.x, p.y, 60);
      if (pred) {
        const dx = p.x - pred.x, dy = p.y - pred.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d) * 120 * sdt;
        p.vy += (dy / d) * 120 * sdt;
      }

      // speed clamp
      const sp = Math.hypot(p.vx, p.vy);
      const maxSp = 90;
      if (sp > maxSp) {
        p.vx = (p.vx / sp) * maxSp;
        p.vy = (p.vy / sp) * maxSp;
      }

      p.x += p.vx * sdt;
      p.y += p.vy * sdt;
      bounce(p);

      // reproduce
      if (p.energy > 70 && prey.length < 250) {
        p.energy -= 35;
        const child = makePrey(p.x + (Math.random() - 0.5) * 8, p.y + (Math.random() - 0.5) * 8);
        child.energy = 30;
        prey.push(child);
      }

      if (p.energy <= 0) {
        prey.splice(i, 1);
      }
    }

    // Predators
    for (let i = predators.length - 1; i >= 0; i--) {
      const pr = predators[i];
      pr.age += sdt;
      pr.energy -= 5 * sdt;

      const target = nearest(prey, pr.x, pr.y, 150);
      if (target) {
        const dx = target.x - pr.x, dy = target.y - pr.y;
        const d = Math.hypot(dx, dy) || 1;
        pr.vx += (dx / d) * 70 * sdt;
        pr.vy += (dy / d) * 70 * sdt;
        if (d < pr.r + target.r) {
          pr.energy += 40;
          const idx = prey.indexOf(target);
          if (idx >= 0) prey.splice(idx, 1);
        }
      } else {
        pr.vx += (Math.random() - 0.5) * 20 * sdt;
        pr.vy += (Math.random() - 0.5) * 20 * sdt;
      }

      const sp = Math.hypot(pr.vx, pr.vy);
      const maxSp = 55;
      if (sp > maxSp) {
        pr.vx = (pr.vx / sp) * maxSp;
        pr.vy = (pr.vy / sp) * maxSp;
      }

      pr.x += pr.vx * sdt;
      pr.y += pr.vy * sdt;
      bounce(pr);

      if (pr.energy > 100 && predators.length < 80) {
        pr.energy -= 50;
        const child = makePred(pr.x + (Math.random() - 0.5) * 10, pr.y + (Math.random() - 0.5) * 10);
        child.energy = 40;
        predators.push(child);
      }

      if (pr.energy <= 0) {
        predators.splice(i, 1);
      }
    }

    // Chart sample every ~0.25s sim time
    if (simTime - lastChartSample >= 0.25) {
      lastChartSample = simTime;
      chartSamples.push({ t: simTime, prey: prey.length, pred: predators.length });
      // keep 60s
      const cutoff = simTime - HISTORY_SEC;
      while (chartSamples.length && chartSamples[0].t < cutoff) chartSamples.shift();
    }

    updateCounts();
  }

  function draw() {
    // background
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0a0c10';
    ctx.fillRect(0, 0, W, H);

    // dish texture
    if (dishTexture) {
      ctx.drawImage(dishTexture, cx - radius, cy - radius, radius * 2, radius * 2);
    }

    // dish border
    ctx.strokeStyle = 'rgba(160, 170, 180, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160, 170, 180, 0.12)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
    ctx.stroke();

    // clip to dish for agents
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 1, 0, Math.PI * 2);
    ctx.clip();

    // trails (fade)
    if (trailCtx) {
      trailCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      trailCtx.fillStyle = 'rgba(10, 14, 18, 0.12)';
      trailCtx.fillRect(0, 0, W, H);
      // clear outside dish each time — redraw clip
      trailCtx.save();
      trailCtx.beginPath();
      trailCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      trailCtx.clip();

      for (const p of prey) {
        trailCtx.fillStyle = 'rgba(80, 168, 96, 0.25)';
        trailCtx.beginPath();
        trailCtx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
        trailCtx.fill();
      }
      for (const pr of predators) {
        trailCtx.fillStyle = 'rgba(192, 80, 64, 0.2)';
        trailCtx.beginPath();
        trailCtx.arc(pr.x, pr.y, pr.r * 0.6, 0, Math.PI * 2);
        trailCtx.fill();
      }
      trailCtx.restore();

      ctx.globalAlpha = 0.55;
      ctx.drawImage(trailCanvas, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // food
    ctx.fillStyle = 'rgba(220, 220, 230, 0.45)';
    for (const f of food) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // prey
    for (const p of prey) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = '#50a860';
      ctx.fill();
    }

    // predators
    for (const pr of predators) {
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.fillStyle = '#c85840';
      ctx.fill();
      // soft rim
      ctx.strokeStyle = 'rgba(232, 160, 80, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();

    // Chart top-right of canvas area
    drawChart();
  }

  function drawChart() {
    const cw = Math.min(220, W * 0.28);
    const ch = 90;
    const x0 = W - cw - 14;
    const y0 = 48;

    ctx.fillStyle = 'rgba(8, 10, 14, 0.85)';
    ctx.strokeStyle = 'rgba(60, 70, 80, 0.6)';
    ctx.lineWidth = 1;
    roundRect(ctx, x0, y0, cw, ch, 6);
    ctx.fill();
    ctx.stroke();

    if (chartSamples.length < 2) return;

    const t0 = chartSamples[0].t;
    const t1 = Math.max(chartSamples[chartSamples.length - 1].t, t0 + 1);
    let maxPrey = 1, maxPred = 1;
    for (const s of chartSamples) {
      if (s.prey > maxPrey) maxPrey = s.prey;
      if (s.pred > maxPred) maxPred = s.pred;
    }
    // smooth pad
    maxPrey *= 1.1;
    maxPred *= 1.1;

    const pad = 8;
    const plotW = cw - pad * 2;
    const plotH = ch - pad * 2;

    function xAt(t) {
      return x0 + pad + ((t - t0) / (t1 - t0)) * plotW;
    }
    function yPrey(v) {
      return y0 + pad + plotH - (v / maxPrey) * plotH;
    }
    function yPred(v) {
      return y0 + pad + plotH - (v / maxPred) * plotH;
    }

    // prey line (green) — smooth path
    ctx.beginPath();
    ctx.strokeStyle = '#40e060';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    for (let i = 0; i < chartSamples.length; i++) {
      const s = chartSamples[i];
      const x = xAt(s.t);
      const y = yPrey(s.prey);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // predator line (red)
    ctx.beginPath();
    ctx.strokeStyle = '#ff6040';
    ctx.lineWidth = 2;
    for (let i = 0; i < chartSamples.length; i++) {
      const s = chartSamples[i];
      const x = xAt(s.t);
      const y = yPred(s.pred);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // labels
    ctx.fillStyle = 'rgba(180,190,200,0.5)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('60s', x0 + pad, y0 + ch - 4);
    ctx.fillStyle = '#40e060';
    ctx.fillText('prey', x0 + pad, y0 + 12);
    ctx.fillStyle = '#ff6040';
    ctx.fillText('pred', x0 + cw - pad - 24, y0 + 12);
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // Controls
  document.getElementById('btn-prey').addEventListener('click', () => {
    const p = randInDish(30);
    for (let i = 0; i < 10; i++) {
      prey.push(makePrey(p.x + (Math.random() - 0.5) * 30, p.y + (Math.random() - 0.5) * 30));
      bounce(prey[prey.length - 1]);
    }
    updateCounts();
  });

  document.getElementById('btn-pred').addEventListener('click', () => {
    const p = randInDish(40);
    for (let i = 0; i < 3; i++) {
      predators.push(makePred(p.x + (Math.random() - 0.5) * 20, p.y + (Math.random() - 0.5) * 20));
      bounce(predators[predators.length - 1]);
    }
    updateCounts();
  });

  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.textContent = paused ? 'Resume' : 'Pause';
  });

  document.getElementById('btn-reset').addEventListener('click', reset);

  const speedInput = document.getElementById('speed');
  if (reducedMotion) {
    speedInput.value = '0.5';
    speed = 0.5;
  }
  speedInput.addEventListener('input', () => {
    speed = parseFloat(speedInput.value);
    speedVal.textContent = speed.toFixed(2) + '×';
  });
  speedVal.textContent = speed.toFixed(2) + '×';

  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      btnPause.click();
    }
    if (e.code === 'KeyR') reset();
  });

  // Loop
  let frames = 0, fps = 0, lastFps = performance.now();
  let last = performance.now();
  let acc = 0;
  const FIXED = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frames++;
    if (now - lastFps >= 1000) {
      fps = frames;
      frames = 0;
      lastFps = now;
      fpsEl.textContent = `FPS: ${fps}`;
    }

    if (!paused) {
      acc += dt;
      // fixed steps for stability
      let steps = 0;
      while (acc >= FIXED && steps < 5) {
        step(FIXED);
        acc -= FIXED;
        steps++;
      }
    }

    // reduced motion: chart less frequent is already ok via sample rate; full draw each frame still for agents
    if (reducedMotion) {
      chartDrawAcc += dt;
      if (chartDrawAcc < 0.5 && paused) {
        // still draw
      }
    }

    draw();
  }

  window.addEventListener('resize', resize);
  resize();
  reset();
  requestAnimationFrame(frame);
})();
