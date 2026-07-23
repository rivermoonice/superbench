(function() {
  'use strict';

  const canvas = document.getElementById('dish');
  const dishCtx = canvas.getContext('2d');
  const chartCanvas = document.getElementById('chart');
  const chartCtx = chartCanvas.getContext('2d');

  const fpsEl = document.getElementById('fps');
  const agentCountEl = document.getElementById('agent-count');
  const preyCountEl = document.getElementById('prey-count');
  const predatorCountEl = document.getElementById('predator-count');
  const speedValueEl = document.getElementById('speed-value');

  const btnPrey = document.getElementById('btn-prey');
  const btnPredator = document.getElementById('btn-predator');
  const btnPause = document.getElementById('btn-pause');
  const btnReset = document.getElementById('btn-reset');
  const speedSlider = document.getElementById('speed-slider');

  const DISH_SIZE = 600;
  const DISH_RADIUS = DISH_SIZE / 2;
  const PREY_COLOR = '#2ecc71';
  const PREDATOR_COLOR = '#e74c3c';
  const FOOD_COLOR = 'rgba(255, 255, 255, 0.4)';

  let prey = [];
  let predators = [];
  let food = [];
  let populationHistory = [];
  let paused = false;
  let speed = 1;
  let lastFrameTime = 0;
  let frameCount = 0;
  let lastFpsUpdate = 0;
  let currentFps = 0;
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let chartUpdateTime = 0;

  canvas.width = DISH_SIZE;
  canvas.height = DISH_SIZE;
  chartCanvas.width = 200;
  chartCanvas.height = 100;

  function init() {
    reset();

    btnPrey.addEventListener('click', () => addPrey(10));
    btnPredator.addEventListener('click', () => addPredators(3));
    btnPause.addEventListener('click', togglePause);
    btnReset.addEventListener('click', reset);
    speedSlider.addEventListener('input', updateSpeed);

    requestAnimationFrame(animate);
  }

  function reset() {
    prey = [];
    predators = [];
    food = [];
    populationHistory = [];

    addPrey(30);
    addPredators(5);

    for (let i = 0; i < 50; i++) {
      spawnFood();
    }
  }

  function addPrey(count) {
    for (let i = 0; i < count; i++) {
      const pos = randomInDish(15);
      prey.push({
        x: pos.x,
        y: pos.y,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        energy: 50 + Math.random() * 30,
        age: 0
      });
    }
  }

  function addPredators(count) {
    for (let i = 0; i < count; i++) {
      const pos = randomInDish(15);
      predators.push({
        x: pos.x,
        y: pos.y,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30,
        energy: 80 + Math.random() * 40,
        age: 0
      });
    }
  }

  function spawnFood() {
    const pos = randomInDish(10);
    food.push({
      x: pos.x,
      y: pos.y,
      energy: 10 + Math.random() * 10
    });
  }

  function randomInDish(margin) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * (DISH_RADIUS - margin);
    return {
      x: DISH_RADIUS + Math.cos(angle) * r,
      y: DISH_RADIUS + Math.sin(angle) * r
    };
  }

  function togglePause() {
    paused = !paused;
    btnPause.textContent = paused ? 'Resume' : 'Pause';
  }

  function updateSpeed() {
    speed = parseFloat(speedSlider.value);
    speedValueEl.textContent = speed.toFixed(2) + 'x';
  }

  function updatePrey(dt) {
    const maxSpeed = 80;

    prey.forEach(p => {
      p.vx += (Math.random() - 0.5) * 20;
      p.vy += (Math.random() - 0.5) * 20;

      let nearestFood = null;
      let nearestDist = 100;
      food.forEach(f => {
        const dx = f.x - p.x;
        const dy = f.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestFood = f;
        }
      });

      if (nearestFood) {
        const dx = nearestFood.x - p.x;
        const dy = nearestFood.y - p.y;
        p.vx += dx * 0.5;
        p.vy += dy * 0.5;
      }

      const len = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (len > maxSpeed * dt) {
        p.vx = (p.vx / len) * maxSpeed * dt;
        p.vy = (p.vy / len) * maxSpeed * dt;
      }

      p.x += p.vx;
      p.y += p.vy;

      constrainToDish(p, 5);

      if (nearestFood && nearestDist < 8) {
        p.energy += nearestFood.energy;
        food.splice(food.indexOf(nearestFood), 1);
      }

      p.energy -= dt * 2;
      p.age += dt;

      if (p.energy > 100 && Math.random() < dt * 0.5) {
        const pos = randomInDish(10);
        prey.push({
          x: pos.x,
          y: pos.y,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          energy: 40,
          age: 0
        });
        p.energy -= 30;
      }
    });

    prey = prey.filter(p => p.energy > 0 && p.age < 300);
  }

  function updatePredators(dt) {
    const maxSpeed = 60;

    predators.forEach(p => {
      let nearestPrey = null;
      let nearestDist = 150;
      prey.forEach(preyItem => {
        const dx = preyItem.x - p.x;
        const dy = preyItem.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestPrey = preyItem;
        }
      });

      if (nearestPrey) {
        const dx = nearestPrey.x - p.x;
        const dy = nearestPrey.y - p.y;
        p.vx += dx * 1.5 * dt;
        p.vy += dy * 1.5 * dt;

        if (nearestDist < 10) {
          p.energy += nearestPrey.energy * 0.8;
          prey.splice(prey.indexOf(nearestPrey), 1);
        }
      } else {
        p.vx += (Math.random() - 0.5) * 10;
        p.vy += (Math.random() - 0.5) * 10;
      }

      const len = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (len > maxSpeed * dt) {
        p.vx = (p.vx / len) * maxSpeed * dt;
        p.vy = (p.vy / len) * maxSpeed * dt;
      }

      p.x += p.vx;
      p.y += p.vy;

      constrainToDish(p, 10);

      p.energy -= dt * 3;
      p.age += dt;

      if (p.energy > 150 && Math.random() < dt * 0.3) {
        const pos = randomInDish(15);
        predators.push({
          x: pos.x,
          y: pos.y,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30,
          energy: 60,
          age: 0
        });
        p.energy -= 50;
      }
    });

    predators = predators.filter(p => p.energy > 0 && p.age < 400);
  }

  function constrainToDish(agent, radius) {
    const dx = agent.x - DISH_RADIUS;
    const dy = agent.y - DISH_RADIUS;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxDist = DISH_RADIUS - radius;

    if (dist > maxDist) {
      const angle = Math.atan2(dy, dx);
      agent.x = DISH_RADIUS + Math.cos(angle) * maxDist;
      agent.y = DISH_RADIUS + Math.sin(angle) * maxDist;

      const normalX = Math.cos(angle);
      const normalY = Math.sin(angle);
      const dot = agent.vx * normalX + agent.vy * normalY;
      agent.vx -= 2 * dot * normalX * 0.8;
      agent.vy -= 2 * dot * normalY * 0.8;
    }
  }

  function drawDish() {
    dishCtx.fillStyle = '#0d1117';
    dishCtx.beginPath();
    dishCtx.arc(DISH_RADIUS, DISH_RADIUS, DISH_RADIUS, 0, Math.PI * 2);
    dishCtx.fill();

    const gradient = dishCtx.createRadialGradient(
      DISH_RADIUS, DISH_RADIUS, 0,
      DISH_RADIUS, DISH_RADIUS, DISH_RADIUS
    );
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.02)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    dishCtx.fillStyle = gradient;
    dishCtx.beginPath();
    dishCtx.arc(DISH_RADIUS, DISH_RADIUS, DISH_RADIUS - 2, 0, Math.PI * 2);
    dishCtx.fill();

    dishCtx.strokeStyle = 'rgba(168, 218, 220, 0.3)';
    dishCtx.lineWidth = 3;
    dishCtx.stroke();

    food.forEach(f => {
      dishCtx.fillStyle = FOOD_COLOR;
      dishCtx.beginPath();
      dishCtx.arc(f.x, f.y, 2, 0, Math.PI * 2);
      dishCtx.fill();
    });

    prey.forEach(p => {
      const alpha = Math.min(1, p.energy / 50);
      dishCtx.fillStyle = `rgba(46, 204, 113, ${alpha})`;
      dishCtx.beginPath();
      dishCtx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      dishCtx.fill();
    });

    predators.forEach(p => {
      const alpha = Math.min(1, p.energy / 80);
      dishCtx.fillStyle = `rgba(231, 76, 60, ${alpha})`;
      dishCtx.beginPath();
      dishCtx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      dishCtx.fill();

      dishCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      dishCtx.beginPath();
      dishCtx.arc(p.x - 2, p.y - 2, 2, 0, Math.PI * 2);
      dishCtx.fill();
    });
  }

  function drawChart() {
    chartCtx.fillStyle = 'rgba(13, 17, 23, 0.9)';
    chartCtx.fillRect(0, 0, 200, 100);

    chartCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    chartCtx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      chartCtx.beginPath();
      chartCtx.moveTo(0, i * 25);
      chartCtx.lineTo(200, i * 25);
      chartCtx.stroke();
    }

    if (populationHistory.length < 2) return;

    const maxPop = Math.max(...populationHistory.map(h => Math.max(h.prey, h.predators)), 10);

    chartCtx.strokeStyle = PREY_COLOR;
    chartCtx.lineWidth = 2;
    chartCtx.beginPath();

    populationHistory.forEach((h, i) => {
      const x = (i / (populationHistory.length - 1)) * 200;
      const y = 95 - (h.prey / maxPop) * 90;
      if (i === 0) chartCtx.moveTo(x, y);
      else chartCtx.lineTo(x, y);
    });
    chartCtx.stroke();

    chartCtx.strokeStyle = PREDATOR_COLOR;
    chartCtx.beginPath();
    populationHistory.forEach((h, i) => {
      const x = (i / (populationHistory.length - 1)) * 200;
      const y = 95 - (h.predators / maxPop) * 90;
      if (i === 0) chartCtx.moveTo(x, y);
      else chartCtx.lineTo(x, y);
    });
    chartCtx.stroke();

    chartCtx.fillStyle = '#fff';
    chartCtx.font = '10px sans-serif';
    chartCtx.fillText('Prey', 5, 12);
    chartCtx.fillStyle = PREY_COLOR;
    chartCtx.fillRect(30, 6, 8, 8);

    chartCtx.fillStyle = '#fff';
    chartCtx.fillText('Pred', 50, 12);
    chartCtx.fillStyle = PREDATOR_COLOR;
    chartCtx.fillRect(80, 6, 8, 8);
  }

  function updateFood(dt) {
    if (food.length < 30 && Math.random() < dt * 3) {
      spawnFood();
    }
  }

  function updateFPS() {
    frameCount++;
    const now = performance.now();
    if (now - lastFpsUpdate > 1000) {
      currentFps = Math.round(frameCount * 1000 / (now - lastFpsUpdate));
      fpsEl.textContent = `FPS: ${currentFps}`;
      frameCount = 0;
      lastFpsUpdate = now;
    }

    agentCountEl.textContent = `Prey: ${prey.length} · Predators: ${predators.length}`;
    preyCountEl.textContent = `(${prey.length})`;
    predatorCountEl.textContent = `(${predators.length})`;
  }

  function animate(timestamp) {
    requestAnimationFrame(animate);

    let dt = (timestamp - lastFrameTime) / 1000;
    lastFrameTime = timestamp;
    dt = Math.min(dt, 0.1);

    if (reducedMotion) {
      dt *= 0.5;
    }

    const effectiveDt = dt * speed;

    if (!paused) {
      updatePrey(effectiveDt);
      updatePredators(effectiveDt);
      updateFood(effectiveDt);

      chartUpdateTime += dt;
      if (chartUpdateTime > 0.5) {
        populationHistory.push({ prey: prey.length, predators: predators.length });
        if (populationHistory.length > 60) populationHistory.shift();
        chartUpdateTime = 0;
      }
    }

    drawDish();
    drawChart();
    updateFPS();
  }

  init();
})();
