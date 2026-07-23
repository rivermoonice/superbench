/* The 9-to-5 — Office Life Simulator */

const office = document.getElementById('office');
const fpsEl = document.getElementById('fps');
const tasksEl = document.getElementById('tasks');
const clockEl = document.getElementById('clock');
const hintEl = document.getElementById('hint');
const emergencyBtn = document.getElementById('btn-emergency');
const lunchBtn = document.getElementById('btn-lunch');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const W = 1000, H = 600;

const zones = {
  reception: { x: 0, y: 0, w: 220, h: 150, label: 'Reception' },
  openPlan: { x: 220, y: 0, w: 520, h: 150, label: 'Open Plan' },
  meeting1: { x: 0, y: 150, w: 110, h: 120, label: 'Meeting 1' },
  kitchen: { x: 110, y: 150, w: 280, h: 120, label: 'Kitchen' },
  exec: { x: 390, y: 150, w: 180, h: 120, label: 'Executive' },
  hr: { x: 0, y: 270, w: 110, h: 130, label: 'HR' },
  sales: { x: 110, y: 270, w: 220, h: 130, label: 'Sales' },
  storage: { x: 330, y: 270, w: 180, h: 130, label: 'Storage' },
};

const colors = {
  wall: '#e8dcc8',
  floor: '#f2ead8',
  furniture: '#5c4f3f',
  accent: '#d4a056',
  alex: '#5b9bd5',
  sam: '#70ad47',
  jordan: '#ffc000',
  riley: '#ed7d31',
  casey: '#ffe699',
};

const resources = {
  coffeeMachine: { zone: 'kitchen', x: 170, y: 185, busy: false, queue: [], brewTime: 5 / 32 * 60 },
  projector: { zone: 'meeting1', x: 45, y: 195, on: false, toggleTime: 2 / 32 * 60 },
  printer: { zone: 'storage', x: 390, y: 330, busy: false, queue: [], printTime: 8 / 32 * 60 },
  kitchenTable: { zone: 'kitchen', x: 235, y: 225, seats: 3, occupied: 0, eatTime: 10 / 32 * 60 },
  meetingChairs: { zone: 'meeting1', x: 45, y: 240, seats: 6, occupied: 0 },
};

let simTime = 9 * 60;
const dayStart = 9 * 60;
const dayEnd = 17 * 60;
const dayLength = 15;
let paused = false;
let tasksDone = 0;

let simSpeed = 1;
let emergencyActive = false;
let lunchActive = false;

function formatTime(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.floor(minutes % 60);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 || 12;
  return `${hh}:${m.toString().padStart(2, '0')} ${ampm}`;
}

function updateClock() {
  clockEl.textContent = formatTime(simTime);
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function moveToward(actor, target, speed) {
  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const d = Math.hypot(dx, dy);
  if (d < speed) {
    actor.x = target.x;
    actor.y = target.y;
    return true;
  }
  actor.x += (dx / d) * speed;
  actor.y += (dy / d) * speed;
  return false;
}

function createChar(id, name, accent, zone, role) {
  return {
    id, name, accent, zone, role,
    x: zones[zone].x + 20,
    y: zones[zone].y + 20,
    walkTarget: null,
    state: 'idle',
    tasks: [],
    currentTask: null,
    bubble: null,
    emoji: '',
    speed: 0.7 + Math.random() * 0.4,
    scale: 1,
  };
}

function createCharacterSVG(char) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('class', 'char');
  g.setAttribute('id', char.id);
  g.innerHTML = `
    <circle cx="0" cy="-8" r="7" fill="${char.accent}" />
    <path d="M-7 -1 Q-9 8 -6 12 L6 12 Q9 8 7 -1 Z" fill="${char.accent}" />
    <text x="0" y="-22" text-anchor="middle" font-size="10" fill="#fff" font-weight="600">${char.name}</text>
    <title>${char.name}</title>
  `;
  return g;
}

function drawOffice() {
  office.setAttribute('viewBox', `0 0 ${W} ${H}`);
  office.innerHTML = '';

  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = `
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="2" dy="3" stdDeviation="2" flood-color="#000" flood-opacity="0.15"/>
    </filter>
  `;
  office.appendChild(defs);

  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', W);
  bg.setAttribute('height', H);
  bg.setAttribute('fill', colors.wall);
  office.appendChild(bg);

  for (const [key, z] of Object.entries(zones)) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', z.x);
    rect.setAttribute('y', z.y);
    rect.setAttribute('width', z.w);
    rect.setAttribute('height', z.h);
    rect.setAttribute('fill', colors.floor);
    rect.setAttribute('stroke', '#c8b89a');
    rect.setAttribute('stroke-width', '1.5');
    office.appendChild(rect);

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', z.x + 10);
    label.setAttribute('y', z.y + 18);
    label.setAttribute('font-size', '12');
    label.setAttribute('fill', '#6b5d4d');
    label.setAttribute('font-weight', '600');
    label.textContent = z.label;
    office.appendChild(label);
  }

  const furniture = [
    { x: 30, y: 40, w: 40, h: 30, c: colors.furniture },
    { x: 90, y: 40, w: 40, h: 30, c: colors.furniture },
    { x: 260, y: 30, w: 60, h: 25, c: colors.furniture },
    { x: 360, y: 30, w: 60, h: 25, c: colors.furniture },
    { x: 460, y: 30, w: 60, h: 25, c: colors.furniture },
    { x: 40, y: 180, w: 30, h: 50, c: colors.furniture },
    { x: 140, y: 180, w: 70, h: 40, c: colors.accent },
    { x: 230, y: 180, w: 50, h: 40, c: colors.accent },
    { x: 420, y: 180, w: 50, h: 30, c: colors.furniture },
    { x: 30, y: 310, w: 50, h: 35, c: colors.furniture },
    { x: 150, y: 310, w: 50, h: 35, c: colors.furniture },
    { x: 230, y: 310, w: 50, h: 35, c: colors.furniture },
    { x: 360, y: 310, w: 45, h: 30, c: colors.accent },
  ];

  for (const f of furniture) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', f.x);
    rect.setAttribute('y', f.y);
    rect.setAttribute('width', f.w);
    rect.setAttribute('height', f.h);
    rect.setAttribute('fill', f.c);
    rect.setAttribute('rx', '4');
    rect.setAttribute('filter', 'url(#shadow)');
    office.appendChild(rect);
  }
}

function spawnCharacters() {
  const chars = [
    createCharacterSVG(createChar('alex', 'Alex', colors.alex, 'openPlan', 'Engineer')),
    createCharacterSVG(createChar('sam', 'Sam', colors.sam, 'sales', 'Sales')),
    createCharacterSVG(createChar('jordan', 'Jordan', colors.jordan, 'hr', 'HR')),
    createCharacterSVG(createChar('riley', 'Riley', colors.riley, 'storage', 'Ops')),
    createCharacterSVG(createChar('casey', 'Casey', colors.casey, 'reception', 'Intern')),
  ];
  for (const c of chars) office.appendChild(c);
  return chars;
}

const characters = spawnCharacters();

function getZone(actor) {
  for (const [key, z] of Object.entries(zones)) {
    if (actor.x >= z.x && actor.x <= z.x + z.w && actor.y >= z.y && actor.y <= z.y + z.h) {
      return key;
    }
  }
  return 'openPlan';
}

function setState(actor, state, bubbleText) {
  actor.state = state;
  actor.bubble = bubbleText;
  const el = document.getElementById(actor.id);
  if (!el) return;
  let bubble = el.querySelector('.bubble');
  if (!bubble) {
    bubble = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    bubble.setAttribute('class', 'bubble');
    bubble.setAttribute('text-anchor', 'middle');
    bubble.setAttribute('font-size', '9');
    bubble.setAttribute('fill', '#222');
    el.appendChild(bubble);
  }
  if (bubbleText) {
    bubble.setAttribute('x', '0');
    bubble.setAttribute('y', '-30');
    bubble.textContent = bubbleText;
    bubble.classList.add('show');
  } else {
    bubble.classList.remove('show');
  }
}

function updateCharacterVisual(actor) {
  const el = document.getElementById(actor.id);
  if (!el) return;
  el.setAttribute('transform', `translate(${actor.x}, ${actor.y}) scale(${actor.scale})`);
}

function walkTo(actor, targetZone) {
  const z = zones[targetZone];
  actor.walkTarget = { x: z.x + z.w / 2, y: z.y + z.h / 2 };
}

function workHere(actor, zone) {
  actor.walkTarget = null;
  actor.zone = zone;
}

function enqueueTask(actor, task) {
  actor.tasks.push(task);
}

function processTasks(actor, dt) {
  if (!actor.currentTask && actor.tasks.length) {
    actor.currentTask = actor.tasks.shift();
  }
  if (!actor.currentTask) return;

  const task = actor.currentTask;

  if (task.location && getZone(actor) !== task.location) {
    setState(actor, 'walk', '');
    walkTo(actor, task.location);
    return;
  }

  if (task.prereq && !task.prereq()) {
    setState(actor, 'wait', '...');
    return;
  }

  if (actor.walkTarget) {
    setState(actor, 'walk', '');
    const arrived = moveToward(actor, actor.walkTarget, actor.speed * 40 * dt);
    if (arrived) actor.walkTarget = null;
    return;
  }

  task.timer -= dt;
  if (task.timer <= 0) {
    task.timer = 0;
    if (task.onDone) task.onDone();
    tasksDone++;
    tasksEl.textContent = tasksDone;
    actor.currentTask = null;
    setState(actor, 'idle', '');
  } else {
    setState(actor, task.anim || 'work', task.label || '');
  }
}

function setupAlex() {
  const a = characters[0];
  const tasks = [
    { label: 'Arrive', location: 'openPlan', timer: 8 / 32 * 60, anim: 'walk', onDone: () => {} },
    { label: 'Code review', location: 'openPlan', timer: 30 / 32 * 60, anim: 'type', prereq: () => resources.coffeeMachine.busy === false },
    { label: 'Standup', location: 'meeting1', timer: 15 / 32 * 60, anim: 'talk', prereq: () => resources.meetingChairs.occupied < resources.meetingChairs.seats },
    { label: 'Lunch', location: 'kitchen', timer: 60 / 32 * 60, anim: 'eat' },
    { label: 'Debug', location: 'openPlan', timer: 20 / 32 * 60, anim: 'urgent' },
  ];
  for (const t of tasks) enqueueTask(a, t);
}

function setupSam() {
  const s = characters[1];
  const tasks = [
    { label: 'Cold calls', location: 'sales', timer: 20 / 32 * 60, anim: 'phone' },
    { label: 'Demo prep', location: 'sales', timer: 15 / 32 * 60, anim: 'type' },
    { label: 'Presentation', location: 'meeting1', timer: 25 / 32 * 60, anim: 'talk', prereq: () => resources.projector.on },
    { label: 'Close deal', location: 'sales', timer: 10 / 32 * 60, anim: 'celebrate' },
    { label: 'CRM', location: 'sales', timer: 10 / 32 * 60, anim: 'type' },
  ];
  for (const t of tasks) enqueueTask(s, t);
}

function setupJordan() {
  const j = characters[2];
  const tasks = [
    { label: 'Resumes', location: 'hr', timer: 25 / 32 * 60, anim: 'read' },
    { label: 'Interview prep', location: 'hr', timer: 15 / 32 * 60, anim: 'type' },
    { label: 'Interview', location: 'meeting1', timer: 20 / 32 * 60, anim: 'talk', prereq: () => resources.meetingChairs.occupied < resources.meetingChairs.seats },
    { label: 'Paperwork', location: 'hr', timer: 12 / 32 * 60, anim: 'type' },
  ];
  for (const t of tasks) enqueueTask(j, t);
}

function setupRiley() {
  const r = characters[3];
  const tasks = [
    { label: 'Restock', location: 'storage', timer: 15 / 32 * 60, anim: 'walk' },
    { label: 'Printer', location: 'storage', timer: 12 / 32 * 60, anim: 'tool', prereq: () => resources.printer.busy === false },
    { label: 'Meeting room', location: 'meeting1', timer: 10 / 32 * 60, anim: 'setup' },
    { label: 'Coffee run', location: 'kitchen', timer: 8 / 32 * 60, anim: 'carry' },
  ];
  for (const t of tasks) enqueueTask(r, t);
}

function setupCasey() {
  const c = characters[4];
  const tasks = [
    { label: 'Greet', location: 'reception', timer: 15 / 32 * 60, anim: 'wave' },
    { label: 'Coffee', location: 'kitchen', timer: 10 / 32 * 60, anim: 'carry' },
    { label: 'Shadow', location: 'meeting1', timer: 15 / 32 * 60, anim: 'observe', prereq: () => resources.meetingChairs.occupied > 0 },
    { label: 'Storage', location: 'storage', timer: 12 / 32 * 60, anim: 'sort' },
  ];
  for (const t of tasks) enqueueTask(c, t);
}

function resetDay() {
  simTime = dayStart;
  tasksDone = 0;
  tasksEl.textContent = '0';
  emergencyActive = false;
  lunchActive = false;
  for (const c of characters) {
    c.tasks = [];
    c.currentTask = null;
    c.walkTarget = null;
    c.x = zones[c.zone].x + 20;
    c.y = zones[c.zone].y + 20;
    setState(c, 'idle', '');
    updateCharacterVisual(c);
  }
  setupAlex();
  setupSam();
  setupJordan();
  setupRiley();
  setupCasey();
}

function triggerEmergency() {
  emergencyActive = true;
  for (const c of characters) {
    c.tasks.unshift({
      label: 'Emergency',
      location: 'exec',
      timer: 2,
      anim: 'talk',
      onDone: () => {
        setState(c, 'idle', '');
      },
    });
  }
}

function triggerLunch() {
  lunchActive = true;
  for (const c of characters) {
    if (c.currentTask && ['Presentation', 'Interview'].includes(c.currentTask.label)) continue;
    c.tasks.unshift({
      label: 'Lunch',
      location: 'kitchen',
      timer: 8,
      anim: 'eat',
    });
  }
}

function updateSharedResources(dt) {
  for (const c of characters) {
    const z = getZone(c);
    if (c.currentTask && c.currentTask.label === 'Coffee run' && z === resources.coffeeMachine.zone && dist(c, resources.coffeeMachine) < 18) {
      if (!resources.coffeeMachine.busy) {
        resources.coffeeMachine.busy = true;
        c.currentTask.timer = resources.coffeeMachine.brewTime;
      }
    }
    if (c.currentTask && c.currentTask.label === 'Printer' && z === resources.printer.zone && dist(c, resources.printer) < 18) {
      if (!resources.printer.busy) {
        resources.printer.busy = true;
        c.currentTask.timer = resources.printer.printTime;
      }
    }
  }

  for (const c of characters) {
    if (!c.currentTask) continue;
    const z = getZone(c);
    if (c.currentTask.label === 'Presentation' && z === resources.projector.zone && !resources.projector.on) {
      resources.projector.on = true;
    }
    if (['Interview', 'Standup'].includes(c.currentTask.label) && z === resources.meetingChairs.zone) {
      resources.meetingChairs.occupied = Math.min(resources.meetingChairs.occupied + 1, resources.meetingChairs.seats);
    }
  }
}

let last = performance.now();
let frames = 0;
let fpsTime = 0;
let currentFps = 0;

function update(dt) {
  if (!paused) {
    simTime += dt * simSpeed * (dayEnd - dayStart) / dayLength;
    if (simTime >= dayEnd) {
      simTime = dayStart;
      resetDay();
    }
  }

  frames++;
  fpsTime += dt;
  if (fpsTime >= 1) {
    currentFps = Math.round(frames / fpsTime);
    frames = 0;
    fpsTime = 0;
    fpsEl.textContent = currentFps;
  }

  updateClock();

  if (!paused) {
    for (const c of characters) {
      processTasks(c, dt);
      updateCharacterVisual(c);
    }
    updateSharedResources(dt);
  }
}

function loop() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt);
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    paused = !paused;
  }
  if (e.key.toLowerCase() === 'r') {
    resetDay();
  }
});

emergencyBtn.addEventListener('click', triggerEmergency);
lunchBtn.addEventListener('click', triggerLunch);

drawOffice();
resetDay();
loop();

setTimeout(() => { hintEl.style.opacity = '0'; }, 5000);
