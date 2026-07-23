(function() {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const OFFICE_W = 800;
  const OFFICE_H = 500;

  const ZONES = {
    reception: { x: 0, y: 0, w: 160, h: 180, color: '#f9f3e8' },
    openPlan: { x: 160, y: 0, w: 440, h: 180, color: '#f0e8e0' },
    meeting1: { x: 0, y: 180, w: 140, h: 120, color: '#e8f0e8' },
    kitchen: { x: 140, y: 180, w: 200, h: 120, color: '#f8f4e8' },
    executive: { x: 340, y: 180, w: 260, h: 120, color: '#f0e8f0' },
    hr: { x: 0, y: 300, w: 160, h: 200, color: '#f5f0e8' },
    sales: { x: 160, y: 300, w: 260, h: 200, color: '#e8f0f5' },
    storage: { x: 420, y: 300, w: 180, h: 200, color: '#e8e8e8' }
  };

  const CHARACTERS_CONFIG = [
    { name: 'Alex', role: 'Engineer', color: '#3498db', startZone: 'openPlan' },
    { name: 'Sam', role: 'Sales', color: '#27ae60', startZone: 'sales' },
    { name: 'Jordan', role: 'HR', color: '#f39c12', startZone: 'hr' },
    { name: 'Riley', role: 'Ops', color: '#e67e22', startZone: 'storage' },
    { name: 'Casey', role: 'Intern', color: '#f1c40f', startZone: 'reception' }
  ];

  let characters = [];
  let tasksCompleted = 0;
  let paused = false;
  let simTime = 9 * 60;
  let lastFrameTime = 0;
  let frameCount = 0;
  let lastFpsUpdate = 0;
  let currentFps = 0;
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const floorEl = document.getElementById('floor');
  const zonesEl = document.getElementById('zones');
  const furnitureEl = document.getElementById('furniture');
  const charactersEl = document.getElementById('characters');
  const resourcesEl = document.getElementById('resources');
  const fpsEl = document.getElementById('fps');
  const tasksEl = document.getElementById('tasks-done');
  const simTimeEl = document.getElementById('sim-time');
  const btnEmergency = document.getElementById('btn-emergency');
  const btnLunch = document.getElementById('btn-lunch');
  const officeSvg = document.getElementById('office');

  function init() {
    drawFloor();
    drawZones();
    drawFurniture();
    drawResources();
    createCharacters();
    setupControls();

    lastFrameTime = performance.now();
    requestAnimationFrame(animate);
  }

  function drawFloor() {
    for (let x = 0; x <= OFFICE_W; x += 40) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', x);
      line.setAttribute('y1', 0);
      line.setAttribute('x2', x);
      line.setAttribute('y2', OFFICE_H);
      line.setAttribute('stroke', '#e8e0d8');
      line.setAttribute('stroke-width', '1');
      floorEl.appendChild(line);
    }

    for (let y = 0; y <= OFFICE_H; y += 40) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', 0);
      line.setAttribute('y1', y);
      line.setAttribute('x2', OFFICE_W);
      line.setAttribute('y2', y);
      line.setAttribute('stroke', '#e8e0d8');
      line.setAttribute('stroke-width', '1');
      floorEl.appendChild(line);
    }
  }

  function drawZones() {
    Object.entries(ZONES).forEach(([name, zone]) => {
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', zone.x);
      rect.setAttribute('y', zone.y);
      rect.setAttribute('width', zone.w);
      rect.setAttribute('height', zone.h);
      rect.setAttribute('fill', zone.color);
      rect.setAttribute('stroke', '#ccc');
      rect.setAttribute('stroke-width', '2');
      zonesEl.appendChild(rect);
    });
  }

  function drawFurniture() {
    function createDesk(x, y, rotation) {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('transform', `translate(${x}, ${y}) rotate(${rotation || 0})`);

      const desk = document.createElementNS(SVG_NS, 'rect');
      desk.setAttribute('x', -18);
      desk.setAttribute('y', -12);
      desk.setAttribute('width', 36);
      desk.setAttribute('height', 24);
      desk.setAttribute('fill', '#5d4e37');
      desk.setAttribute('rx', '2');
      g.appendChild(desk);

      const monitor = document.createElementNS(SVG_NS, 'rect');
      monitor.setAttribute('x', -6);
      monitor.setAttribute('y', -22);
      monitor.setAttribute('width', 12);
      monitor.setAttribute('height', 10);
      monitor.setAttribute('fill', '#333');
      monitor.setAttribute('rx', '1');
      g.appendChild(monitor);

      return g;
    }

    for (let i = 0; i < 4; i++) furnitureEl.appendChild(createDesk(200 + i * 100, 50));
    for (let i = 0; i < 4; i++) furnitureEl.appendChild(createDesk(200 + i * 100, 130));
    for (let i = 0; i < 3; i++) furnitureEl.appendChild(createDesk(210 + i * 90, 370));
    furnitureEl.appendChild(createDesk(80, 360));

    const storage = document.createElementNS(SVG_NS, 'rect');
    storage.setAttribute('x', 440);
    storage.setAttribute('y', 350);
    storage.setAttribute('width', 50);
    storage.setAttribute('height', 70);
    storage.setAttribute('fill', '#888');
    storage.setAttribute('rx', '2');
    furnitureEl.appendChild(storage);

    const table = document.createElementNS(SVG_NS, 'rect');
    table.setAttribute('x', 240);
    table.setAttribute('y', 230);
    table.setAttribute('width', 70);
    table.setAttribute('height', 45);
    table.setAttribute('fill', '#c9a67a');
    table.setAttribute('rx', '3');
    furnitureEl.appendChild(table);
  }

  function drawResources() {
    const coffee = document.createElementNS(SVG_NS, 'g');
    coffee.setAttribute('id', 'coffee-machine');
    const coffeeBody = document.createElementNS(SVG_NS, 'rect');
    coffeeBody.setAttribute('x', 165);
    coffeeBody.setAttribute('y', 200);
    coffeeBody.setAttribute('width', 25);
    coffeeBody.setAttribute('height', 35);
    coffeeBody.setAttribute('fill', '#444');
    coffeeBody.setAttribute('rx', '3');
    coffee.appendChild(coffeeBody);
    resourcesEl.appendChild(coffee);

    const proj = document.createElementNS(SVG_NS, 'rect');
    proj.setAttribute('x', 55);
    proj.setAttribute('y', 195);
    proj.setAttribute('width', 25);
    proj.setAttribute('height', 15);
    proj.setAttribute('fill', '#333');
    proj.setAttribute('rx', '2');
    proj.setAttribute('id', 'projector');
    resourcesEl.appendChild(proj);

    const printer = document.createElementNS(SVG_NS, 'rect');
    printer.setAttribute('x', 450);
    printer.setAttribute('y', 315);
    printer.setAttribute('width', 30);
    printer.setAttribute('height', 20);
    printer.setAttribute('fill', '#666');
    printer.setAttribute('rx', '2');
    printer.setAttribute('id', 'printer');
    resourcesEl.appendChild(printer);
  }

  function createCharacterSVG(config) {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'character');
    g.setAttribute('data-name', config.name);

    const body = document.createElementNS(SVG_NS, 'rect');
    body.setAttribute('x', -7);
    body.setAttribute('y', 0);
    body.setAttribute('width', 14);
    body.setAttribute('height', 14);
    body.setAttribute('fill', config.color);
    body.setAttribute('rx', '3');
    g.appendChild(body);

    const head = document.createElementNS(SVG_NS, 'circle');
    head.setAttribute('cx', 0);
    head.setAttribute('cy', -5);
    head.setAttribute('r', 5);
    head.setAttribute('fill', '#ffeaa7');
    g.appendChild(head);

    const speech = document.createElementNS(SVG_NS, 'g');
    speech.setAttribute('class', 'speech');
    speech.style.display = 'none';

    const bubble = document.createElementNS(SVG_NS, 'ellipse');
    bubble.setAttribute('cx', 0);
    bubble.setAttribute('cy', -20);
    bubble.setAttribute('rx', 12);
    bubble.setAttribute('ry', 8);
    bubble.setAttribute('fill', '#fff');
    bubble.setAttribute('stroke', '#999');
    bubble.setAttribute('stroke-width', '1');
    speech.appendChild(bubble);

    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', 0);
    text.setAttribute('y', -17);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '7');
    text.setAttribute('fill', '#666');
    text.textContent = '...';
    speech.appendChild(text);

    g.appendChild(speech);

    return { g, body, head, speech, text };
  }

  function getTasksForRole(role) {
    const tasks = {
      Engineer: [
        { name: 'Code Review', zone: 'openPlan', duration: 30 },
        { name: 'Standup', zone: 'meeting1', duration: 15 },
        { name: 'Lunch', zone: 'kitchen', duration: 60 },
        { name: 'Debug', zone: 'openPlan', duration: 20 }
      ],
      Sales: [
        { name: 'Cold Calls', zone: 'sales', duration: 20 },
        { name: 'Demo Prep', zone: 'sales', duration: 15 },
        { name: 'Presentation', zone: 'meeting1', duration: 25 },
        { name: 'Close Deal', zone: 'sales', duration: 10 }
      ],
      HR: [
        { name: 'Review Resumes', zone: 'hr', duration: 25 },
        { name: 'Interview Prep', zone: 'hr', duration: 15 },
        { name: 'Interview', zone: 'meeting1', duration: 20 },
        { name: 'File Paperwork', zone: 'hr', duration: 12 }
      ],
      Ops: [
        { name: 'Restock', zone: 'storage', duration: 15 },
        { name: 'Fix Printer', zone: 'storage', duration: 12 },
        { name: 'Prep Meeting', zone: 'meeting1', duration: 10 },
        { name: 'Coffee Delivery', zone: 'kitchen', duration: 8 }
      ],
      Intern: [
        { name: 'Greet', zone: 'reception', duration: 15 },
        { name: 'Fetch Coffee', zone: 'kitchen', duration: 10 },
        { name: 'Shadow Meeting', zone: 'meeting1', duration: 15 },
        { name: 'Reorganize', zone: 'storage', duration: 12 }
      ]
    };
    return tasks[role] || [];
  }

  function createCharacters() {
    CHARACTERS_CONFIG.forEach(config => {
      const zone = ZONES[config.startZone];
      const svg = createCharacterSVG(config);

      const startX = OFFICE_W / 2;
      const startY = -20;
      const targetX = zone.x + zone.w / 2;
      const targetY = zone.y + zone.h / 2;

      svg.g.setAttribute('transform', `translate(${startX}, ${startY})`);
      charactersEl.appendChild(svg.g);

      const char = {
        ...config,
        svg,
        x: startX,
        y: startY,
        targetX,
        targetY,
        state: 'walking-in',
        currentTask: 0,
        taskQueue: getTasksForRole(config.role),
        walking: true,
        animTime: 0
      };

      characters.push(char);
    });
  }

  function setupControls() {
    document.addEventListener('keydown', e => {
      if (e.code === 'Space') {
        e.preventDefault();
        paused = !paused;
      }
      if (e.code === 'KeyR') {
        resetDay();
      }
    });

    btnEmergency.addEventListener('click', triggerEmergency);
    btnLunch.addEventListener('click', triggerLunch);
  }

  function triggerEmergency() {
    const execZone = ZONES.executive;
    const targetX = execZone.x + execZone.w / 2;
    const targetY = execZone.y + execZone.h / 2;

    characters.forEach(char => {
      char.state = 'emergency';
      char.targetX = targetX + (Math.random() - 0.5) * 50;
      char.targetY = targetY + (Math.random() - 0.5) * 50;
      char.walking = true;
    });

    setTimeout(() => {
      characters.forEach(char => {
        if (char.state === 'emergency') {
          char.state = 'returning';
          const zone = ZONES[char.startZone];
          char.targetX = zone.x + zone.w / 2;
          char.targetY = zone.y + zone.h / 2;
        }
      });
    }, 2000);
  }

  function triggerLunch() {
    const kitchenZone = ZONES.kitchen;
    characters.forEach(char => {
      if (char.state !== 'emergency') {
        char.state = 'lunch';
        char.targetX = kitchenZone.x + 40 + Math.random() * 120;
        char.targetY = kitchenZone.y + 30 + Math.random() * 60;
        char.walking = true;
      }
    });
  }

  function resetDay() {
    simTime = 9 * 60;
    tasksCompleted = 0;
    characters.forEach((char, i) => {
      const zone = ZONES[char.startZone];
      char.x = OFFICE_W / 2;
      char.y = -20;
      char.targetX = zone.x + zone.w / 2;
      char.targetY = zone.y + zone.h / 2;
      char.state = 'walking-in';
      char.currentTask = 0;
      char.taskQueue = getTasksForRole(char.role);
      char.walking = true;
    });
  }

  function updateCharacter(char, dt) {
    const speed = 80;
    const dx = char.targetX - char.x;
    const dy = char.targetY - char.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 3) {
      const moveX = (dx / dist) * speed * dt;
      const moveY = (dy / dist) * speed * dt;
      char.x += moveX;
      char.y += moveY;
      char.walking = true;
      char.animTime += dt * 10;
    } else {
      char.walking = false;

      if (char.state === 'walking-in') {
        char.state = 'idle';
      } else if (char.state === 'returning') {
        char.state = 'idle';
        char.taskQueue = getTasksForRole(char.role);
        char.currentTask = 0;
        tasksCompleted++;
      } else if (char.state === 'idle') {
        startNextTask(char);
      }
    }

    let bobY = 0;
    if (char.walking && !reducedMotion) {
      bobY = Math.sin(char.animTime) * 2;
    }

    let color = char.color;
    if (char.state === 'emergency') {
      color = '#e74c3c';
    }

    char.svg.body.setAttribute('fill', color);
    char.svg.g.setAttribute('transform', `translate(${char.x}, ${char.y + bobY})`);
  }

  function startNextTask(char) {
    if (char.currentTask >= char.taskQueue.length) {
      char.currentTask = 0;
      char.taskQueue = getTasksForRole(char.role);
    }

    const task = char.taskQueue[char.currentTask];
    if (task) {
      const zone = ZONES[task.zone];
      char.targetX = zone.x + zone.w / 2 + (Math.random() - 0.5) * 40;
      char.targetY = zone.y + zone.h / 2 + (Math.random() - 0.5) * 30;
      char.walking = true;
      char.taskDuration = task.duration;
      char.taskTime = 0;
    }
  }

  function updateSimTime(dt) {
    const simSpeed = 32;
    simTime += dt * simSpeed;

    if (simTime >= 17 * 60) {
      resetDay();
    }

    const hours = Math.floor(simTime / 60);
    const mins = Math.floor(simTime % 60);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours > 12 ? hours - 12 : hours;
    simTimeEl.textContent = `${displayHours}:${mins.toString().padStart(2, '0')} ${period}`;
  }

  function updateFPS() {
    frameCount++;
    const now = performance.now();
    if (now - lastFpsUpdate > 1000) {
      currentFps = Math.round(frameCount * 1000 / (now - lastFpsUpdate));
      fpsEl.textContent = `FPS: ${currentFps}`;
      tasksEl.textContent = `Tasks: ${tasksCompleted}`;
      frameCount = 0;
      lastFpsUpdate = now;
    }
  }

  function animate(timestamp) {
    requestAnimationFrame(animate);

    const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = timestamp;

    if (!paused) {
      updateSimTime(dt);
      characters.forEach(char => updateCharacter(char, dt));
    }

    updateFPS();
  }

  init();
})();
