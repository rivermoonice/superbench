(() => {
  'use strict';

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 8h sim = 15s real → 1 real sec = 32 sim minutes; day = 480 sim minutes
  const DAY_REAL_MS = 15000;
  const SIM_MINUTES_PER_DAY = 480; // 9am-5pm
  const LOOP_PAUSE_MS = 8000;

  const ZONES = {
    reception: { x: 0, y: 0, w: 220, h: 160, floor: '#e8dfd0', label: 'Reception' },
    openplan: { x: 220, y: 0, w: 520, h: 160, floor: '#ddd4c4', label: 'Open Plan' },
    meeting: { x: 0, y: 160, w: 200, h: 160, floor: '#e0d8cc', label: 'Meeting Room 1' },
    kitchen: { x: 200, y: 160, w: 480, h: 160, floor: '#ebe2d4', label: 'Kitchen / Break' },
    executive: { x: 680, y: 160, w: 280, h: 160, floor: '#d8d0c4', label: 'Executive' },
    hr: { x: 0, y: 320, w: 220, h: 220, floor: '#e4dccf', label: 'HR Desk' },
    sales: { x: 220, y: 320, w: 480, h: 220, floor: '#ddd5c6', label: 'Sales Floor' },
    storage: { x: 700, y: 320, w: 260, h: 220, floor: '#d5cdc0', label: 'Storage' }
  };

  const ZONE_CENTERS = {};
  for (const [k, z] of Object.entries(ZONES)) {
    ZONE_CENTERS[k] = { x: z.x + z.w / 2, y: z.y + z.h / 2 };
  }

  // Anchors for furniture / stations
  const ANCHORS = {
    entrance: { x: 40, y: 80 },
    alexDesk: { x: 340, y: 70 },
    samDesk: { x: 360, y: 400 },
    jordanDesk: { x: 90, y: 400 },
    rileyStation: { x: 820, y: 420 },
    caseyDesk: { x: 90, y: 80 },
    meetingTable: { x: 100, y: 240 },
    kitchenTable: { x: 420, y: 240 },
    coffee: { x: 280, y: 220 },
    fridge: { x: 320, y: 280 },
    printer: { x: 780, y: 380 },
    ceoDesk: { x: 820, y: 230 },
    whiteboard: { x: 500, y: 40 }
  };

  const svg = document.getElementById('office');
  const zonesG = document.getElementById('zones');
  const furnitureG = document.getElementById('furniture');
  const resourcesG = document.getElementById('resources');
  const charactersG = document.getElementById('characters');
  const bubblesG = document.getElementById('bubbles');

  function el(name, attrs = {}, parent = null) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  }

  // Draw zones
  for (const [id, z] of Object.entries(ZONES)) {
    el('rect', {
      x: z.x, y: z.y, width: z.w, height: z.h,
      fill: z.floor, stroke: '#b8a890', 'stroke-width': 2
    }, zonesG);
    el('text', {
      x: z.x + 8, y: z.y + 16, class: 'zone-label'
    }, zonesG).textContent = z.label;
  }

  // Furniture helpers
  function desk(x, y, w = 56, h = 32, parent = furnitureG) {
    el('rect', { x: x - 2, y: y + 2, width: w, height: h, fill: '#8a7a68', opacity: 0.25 }, parent);
    el('rect', { x, y, width: w, height: h, fill: '#c4a878', stroke: '#8a7050', 'stroke-width': 1 }, parent);
    el('rect', { x: x + 8, y: y + 6, width: 20, height: 14, fill: '#3a3a42', rx: 1 }, parent); // monitor
  }

  function chair(x, y, parent = furnitureG) {
    el('rect', { x: x + 1, y: y + 1, width: 16, height: 16, fill: '#5a5048', opacity: 0.2 }, parent);
    el('rect', { x, y, width: 16, height: 16, fill: '#4a4440', rx: 2 }, parent);
  }

  // Build furniture
  desk(ANCHORS.alexDesk.x - 28, ANCHORS.alexDesk.y - 10);
  chair(ANCHORS.alexDesk.x - 8, ANCHORS.alexDesk.y + 28);
  desk(ANCHORS.alexDesk.x + 80, ANCHORS.alexDesk.y - 10);
  chair(ANCHORS.alexDesk.x + 100, ANCHORS.alexDesk.y + 28);
  desk(ANCHORS.alexDesk.x + 200, ANCHORS.alexDesk.y - 10);
  chair(ANCHORS.alexDesk.x + 220, ANCHORS.alexDesk.y + 28);
  el('rect', { x: 470, y: 30, width: 70, height: 28, fill: '#f0f0ec', stroke: '#888' }, furnitureG); // whiteboard

  desk(ANCHORS.samDesk.x - 28, ANCHORS.samDesk.y - 16);
  chair(ANCHORS.samDesk.x - 8, ANCHORS.samDesk.y + 22);
  desk(ANCHORS.samDesk.x + 80, ANCHORS.samDesk.y - 16);
  chair(ANCHORS.samDesk.x + 100, ANCHORS.samDesk.y + 22);
  desk(ANCHORS.samDesk.x + 200, ANCHORS.samDesk.y - 16);
  chair(ANCHORS.samDesk.x + 220, ANCHORS.samDesk.y + 22);

  desk(ANCHORS.jordanDesk.x - 20, ANCHORS.jordanDesk.y - 16);
  chair(ANCHORS.jordanDesk.x, ANCHORS.jordanDesk.y + 22);

  desk(ANCHORS.caseyDesk.x - 20, ANCHORS.caseyDesk.y - 10, 48, 28);
  chair(ANCHORS.caseyDesk.x, ANCHORS.caseyDesk.y + 24);

  desk(ANCHORS.ceoDesk.x - 30, ANCHORS.ceoDesk.y - 16, 70, 36);
  chair(ANCHORS.ceoDesk.x, ANCHORS.ceoDesk.y + 28);

  // Kitchen
  el('rect', { x: 400, y: 210, width: 90, height: 50, fill: '#b89870', stroke: '#8a7050', rx: 4 }, furnitureG);
  el('rect', { x: 260, y: 200, width: 36, height: 28, fill: '#d0d0d0', stroke: '#888', rx: 3 }, resourcesG); // coffee
  el('circle', { cx: 278, cy: 210, r: 6, fill: '#4a3020' }, resourcesG);
  el('rect', { x: 300, y: 260, width: 30, height: 40, fill: '#c8d0d8', stroke: '#789' }, furnitureG); // fridge

  // Meeting table + chairs
  el('ellipse', { cx: 100, cy: 240, rx: 50, ry: 28, fill: '#b89870', stroke: '#8a7050' }, furnitureG);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    chair(100 + Math.cos(a) * 55 - 8, 240 + Math.sin(a) * 32 - 8);
  }
  // Projector
  const projectorIcon = el('g', { id: 'projector' }, resourcesG);
  el('rect', { x: 160, y: 180, width: 22, height: 12, fill: '#333', rx: 2 }, projectorIcon);
  el('circle', { cx: 171, cy: 186, r: 3, fill: '#666', id: 'proj-lens' }, projectorIcon);

  // Printer
  el('rect', { x: 760, y: 360, width: 40, height: 28, fill: '#ccc', stroke: '#888', rx: 2 }, resourcesG);
  el('rect', { x: 768, y: 368, width: 24, height: 8, fill: '#eee', id: 'printer-tray' }, resourcesG);

  // Shelves storage
  el('rect', { x: 800, y: 360, width: 50, height: 80, fill: '#a09080', stroke: '#706050' }, furnitureG);
  el('line', { x1: 800, y1: 385, x2: 850, y2: 385, stroke: '#706050' }, furnitureG);
  el('line', { x1: 800, y1: 410, x2: 850, y2: 410, stroke: '#706050' }, furnitureG);

  // Character SVG factory — consistent 20px tall top-down figures
  function makeCharacterSVG(id, accent) {
    const g = el('g', { id: `char-${id}`, class: 'character' }, charactersG);
    const shadow = el('ellipse', { cx: 0, cy: 6, rx: 7, ry: 3, fill: '#000', opacity: 0.15 }, g);
    const body = el('rect', {
      x: -6, y: -4, width: 12, height: 12, rx: 3,
      fill: accent, stroke: '#2a241c', 'stroke-width': 0.8
    }, g);
    const head = el('circle', {
      cx: 0, cy: -8, r: 5,
      fill: '#e8c8a8', stroke: '#2a241c', 'stroke-width': 0.8
    }, g);
    const hair = el('path', {
      d: 'M-4,-10 Q0,-14 4,-10',
      fill: 'none', stroke: '#3a3028', 'stroke-width': 2, 'stroke-linecap': 'round'
    }, g);
    // tool/prop placeholder
    const prop = el('g', { class: 'prop', opacity: 0 }, g);
    el('rect', { x: 6, y: -2, width: 6, height: 3, fill: '#333', rx: 0.5 }, prop);

    g.dataset.anim = 'idle';
    g._parts = { body, head, hair, shadow, prop };
    return g;
  }

  const CHAR_DEFS = [
    { id: 'alex', name: 'Alex', role: 'Engineer', accent: '#3a7ab8', start: 'openplan', anchor: 'alexDesk' },
    { id: 'sam', name: 'Sam', role: 'Sales', accent: '#3a9a58', start: 'sales', anchor: 'samDesk' },
    { id: 'jordan', name: 'Jordan', role: 'HR', accent: '#d4a020', start: 'hr', anchor: 'jordanDesk' },
    { id: 'riley', name: 'Riley', role: 'Ops', accent: '#e07030', start: 'storage', anchor: 'rileyStation' },
    { id: 'casey', name: 'Casey', role: 'Intern', accent: '#e0c020', start: 'reception', anchor: 'caseyDesk' }
  ];

  const characters = CHAR_DEFS.map((d) => {
    const node = makeCharacterSVG(d.id, d.accent);
    const label = el('text', {
      x: 0, y: 18, 'text-anchor': 'middle',
      fill: '#4a4038', 'font-size': '8', 'font-family': 'Segoe UI, system-ui, sans-serif'
    }, node);
    label.textContent = d.name;
    const bubble = el('g', { id: `bubble-${d.id}`, opacity: 0 }, bubblesG);
    el('rect', { x: -10, y: -14, width: 20, height: 12, rx: 3, fill: '#fff', stroke: '#aaa' }, bubble);
    el('text', {
      x: 0, y: -5, 'text-anchor': 'middle', 'font-size': '8', fill: '#555'
    }, bubble).textContent = '…';

    return {
      ...d,
      node,
      bubble,
      x: ANCHORS.entrance.x,
      y: ANCHORS.entrance.y,
      targetX: ANCHORS.entrance.x,
      targetY: ANCHORS.entrance.y,
      anim: 'walk',
      animT: 0,
      speed: 55,
      queue: [],
      current: null,
      coffee: false,
      done: 0,
      blocked: false,
      interrupt: null,
      baseSpeed: 55
    };
  });

  // Shared resources
  const resources = {
    coffee: { busy: false, queue: [], brewLeft: 0 },
    projector: { on: false },
    printer: { busy: false, queue: [], printLeft: 0, flash: 0 },
    kitchenSeats: { used: 0, cap: 3 },
    meetingSeats: { used: 0, cap: 6, prepped: false },
    meetingBusy: false
  };

  // Task factories
  function task(name, zone, durationMin, opts = {}) {
    return {
      name,
      zone,
      durationMin,
      progress: 0,
      anim: opts.anim || 'work',
      prereq: opts.prereq || null,
      onStart: opts.onStart || null,
      onDone: opts.onDone || null,
      urgent: !!opts.urgent,
      holdMeeting: !!opts.holdMeeting
    };
  }

  function buildQueues() {
    // Sim minutes from 9:00
    return {
      alex: [
        task('Arrive at desk', 'openplan', 8, { anim: 'walk' }),
        task('Code review', 'openplan', 30, {
          anim: 'type',
          prereq: (c, s) => c.coffee
        }),
        task('Standup', 'meeting', 15, {
          anim: 'talk',
          holdMeeting: true,
          prereq: (c, s) => {
            // another team member in meeting or will join / room prepped
            return resources.meetingSeats.prepped || s.simMin >= 60;
          }
        }),
        task('Lunch', 'kitchen', 60, { anim: 'eat' }),
        task('Debug incident', 'openplan', 20, { anim: 'urgent', urgent: true })
      ],
      sam: [
        task('Cold calls', 'sales', 20, { anim: 'talk' }),
        task('Demo prep', 'sales', 15, { anim: 'type' }),
        task('Presentation', 'meeting', 25, {
          anim: 'talk',
          holdMeeting: true,
          prereq: () => resources.projector.on
        }),
        task('Close deal', 'sales', 10, { anim: 'celebrate' }),
        task('Update CRM', 'sales', 10, { anim: 'type' })
      ],
      jordan: [
        task('Review resumes', 'hr', 25, { anim: 'work' }),
        task('Interview prep', 'hr', 15, { anim: 'work' }),
        task('Conduct interview', 'meeting', 20, {
          anim: 'talk',
          holdMeeting: true,
          prereq: () => !resources.meetingBusy || true
        }),
        task('File paperwork', 'hr', 12, { anim: 'type' })
      ],
      riley: [
        task('Restock supplies', 'storage', 15, { anim: 'work' }),
        task('Fix printer', 'storage', 12, {
          anim: 'work',
          onStart: () => { resources.printer.busy = true; },
          onDone: () => { resources.printer.busy = false; resources.printer.flash = 1.5; }
        }),
        task('Prep meeting room', 'meeting', 10, {
          anim: 'work',
          onDone: () => {
            resources.meetingSeats.prepped = true;
            resources.projector.on = true;
            document.getElementById('proj-lens').setAttribute('fill', '#4af');
          }
        }),
        task('Coffee delivery', 'kitchen', 8, {
          anim: 'carry',
          onDone: () => {
            const jordan = characters.find((c) => c.id === 'jordan');
            if (jordan) jordan.coffee = true;
          }
        })
      ],
      casey: [
        task('Greet arrivals', 'reception', 15, { anim: 'wave' }),
        task('Fetch coffee', 'kitchen', 10, {
          anim: 'carry',
          onDone: () => {
            const jordan = characters.find((c) => c.id === 'jordan');
            if (jordan) jordan.coffee = true;
            const alex = characters.find((c) => c.id === 'alex');
            if (alex) alex.coffee = true;
          }
        }),
        task('Shadow meeting', 'meeting', 15, {
          anim: 'wait',
          prereq: () => resources.meetingBusy
        }),
        task('Reorganize storage', 'storage', 12, { anim: 'work' })
      ]
    };
  }

  let queues = buildQueues();
  let simMin = 0; // minutes since 9:00
  let realElapsed = 0;
  let paused = false;
  let dayEnded = false;
  let tasksDone = 0;
  let loopWait = 0;
  let emergencyActive = false;
  let emergencyT = 0;
  let forcedLunch = false;
  let speedMul = 1;

  function resetDay() {
    simMin = 0;
    realElapsed = 0;
    dayEnded = false;
    tasksDone = 0;
    loopWait = 0;
    emergencyActive = false;
    emergencyT = 0;
    forcedLunch = false;
    resources.coffee = { busy: false, queue: [], brewLeft: 0 };
    resources.projector = { on: false };
    resources.printer = { busy: false, queue: [], printLeft: 0, flash: 0 };
    resources.kitchenSeats = { used: 0, cap: 3 };
    resources.meetingSeats = { used: 0, cap: 6, prepped: false };
    resources.meetingBusy = false;
    document.getElementById('proj-lens').setAttribute('fill', '#666');
    document.getElementById('day-panel').classList.add('hidden');
    queues = buildQueues();
    for (const c of characters) {
      c.x = ANCHORS.entrance.x + Math.random() * 20;
      c.y = ANCHORS.entrance.y + Math.random() * 30;
      c.targetX = c.x;
      c.targetY = c.y;
      c.queue = queues[c.id].map((t) => ({ ...t, progress: 0 }));
      c.current = null;
      c.coffee = false;
      c.done = 0;
      c.blocked = false;
      c.interrupt = null;
      c.anim = 'walk';
      c.speed = c.baseSpeed;
      // walk to start
      const a = ANCHORS[c.anchor];
      c.queue.unshift(task('Arrive', c.start, 5, { anim: 'walk' }));
      c.queue[0]._goto = a;
    }
    updateHUD();
    setStatus('');
  }

  function formatTime(m) {
    const total = 9 * 60 + Math.floor(m);
    let h = Math.floor(total / 60);
    const min = total % 60;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = ((h + 11) % 12) + 1;
    return `${h12}:${String(min).padStart(2, '0')} ${ampm}`;
  }

  function zonePoint(zoneName, character) {
    const z = ZONES[zoneName];
    if (!z) return ZONE_CENTERS.openplan;
    // prefer anchors
    if (character) {
      if (zoneName === character.start && ANCHORS[character.anchor]) {
        return { ...ANCHORS[character.anchor] };
      }
    }
    if (zoneName === 'meeting') return { ...ANCHORS.meetingTable, x: ANCHORS.meetingTable.x + (Math.random() - 0.5) * 40 };
    if (zoneName === 'kitchen') return { x: ANCHORS.kitchenTable.x + (Math.random() - 0.5) * 50, y: ANCHORS.kitchenTable.y + (Math.random() - 0.5) * 30 };
    if (zoneName === 'executive') return { x: ANCHORS.ceoDesk.x + (Math.random() - 0.5) * 40, y: ANCHORS.ceoDesk.y + 40 };
    return {
      x: z.x + 30 + Math.random() * (z.w - 60),
      y: z.y + 40 + Math.random() * (z.h - 70)
    };
  }

  function setAnim(c, anim) {
    c.anim = anim;
    c.node.dataset.anim = anim;
    const prop = c.node._parts.prop;
    if (anim === 'carry' || anim === 'talk') prop.setAttribute('opacity', '1');
    else prop.setAttribute('opacity', '0');
  }

  function updateCharVisual(c, dt) {
    c.animT += dt;
    const n = c.node;
    n.setAttribute('transform', `translate(${c.x},${c.y})`);
    c.bubble.setAttribute('transform', `translate(${c.x},${c.y - 22})`);
    c.bubble.setAttribute('opacity', c.blocked ? 1 : 0);

    const body = c.node._parts.body;
    const head = c.node._parts.head;
    body.removeAttribute('filter');
    let sy = 1;
    let bob = 0;

    switch (c.anim) {
      case 'walk':
        if (!reducedMotion) bob = Math.sin(c.animT * 12) * 1.5;
        break;
      case 'type':
        if (!reducedMotion) head.setAttribute('cy', -8 + Math.sin(c.animT * 14) * 0.8);
        else head.setAttribute('cy', -8);
        break;
      case 'talk':
        if (!reducedMotion) sy = 1 + Math.sin(c.animT * 6) * 0.08;
        break;
      case 'wait':
        if (!reducedMotion) c.x += Math.sin(c.animT * 2) * 0.02;
        break;
      case 'celebrate':
        if (!reducedMotion) sy = 1 + Math.abs(Math.sin(c.animT * 8)) * 0.25;
        break;
      case 'urgent':
        body.setAttribute('stroke', '#e04040');
        body.setAttribute('stroke-width', String(1.5 + Math.sin(c.animT * 10) * 0.5));
        break;
      case 'wave':
        if (!reducedMotion) head.setAttribute('cx', Math.sin(c.animT * 8) * 1.5);
        break;
      case 'eat':
        if (!reducedMotion) head.setAttribute('cy', -8 + Math.sin(c.animT * 5) * 0.5);
        break;
      case 'carry':
        c.node._parts.prop.setAttribute('opacity', '1');
        break;
      default:
        head.setAttribute('cy', -8);
        head.setAttribute('cx', 0);
        body.setAttribute('stroke', '#2a241c');
        body.setAttribute('stroke-width', '0.8');
    }
    if (c.anim !== 'urgent') {
      body.setAttribute('stroke', '#2a241c');
      body.setAttribute('stroke-width', '0.8');
    }
    body.setAttribute('transform', `scale(1,${sy}) translate(0,${bob})`);
    if (c.anim !== 'type' && c.anim !== 'wave' && c.anim !== 'eat') {
      head.setAttribute('cy', -8 + bob * 0.3);
      head.setAttribute('cx', 0);
    }
  }

  function startTask(c, t) {
    c.current = t;
    t.progress = 0;
    const dest = t._goto || zonePoint(t.zone, c);
    c.targetX = dest.x;
    c.targetY = dest.y;
    setAnim(c, 'walk');
    if (t.holdMeeting) resources.meetingBusy = true;
    if (t.onStart) t.onStart(c);
  }

  function finishTask(c) {
    const t = c.current;
    if (t && t.onDone) t.onDone(c);
    if (t && t.holdMeeting) {
      // free meeting if no one else holds it
      const others = characters.some((o) => o !== c && o.current && o.current.holdMeeting);
      if (!others) resources.meetingBusy = false;
    }
    if (t && t.name !== 'Arrive' && t.name !== 'Arrive at desk') {
      tasksDone++;
      c.done++;
    }
    // coffee consumed after work tasks that needed it
    if (t && t.prereq && t.name === 'Code review') c.coffee = false;
    c.current = null;
    updateHUD();
  }

  function atTarget(c) {
    return Math.hypot(c.x - c.targetX, c.y - c.targetY) < 3;
  }

  function updateCharacter(c, dtSimMin, dtReal) {
    if (emergencyActive) {
      // rush to executive
      const dest = zonePoint('executive', c);
      c.targetX = dest.x + (characters.indexOf(c) - 2) * 18;
      c.targetY = dest.y + 20;
      setAnim(c, 'walk');
      moveToward(c, dtReal);
      if (atTarget(c)) setAnim(c, 'talk');
      return;
    }

    if (!c.current) {
      // pick next task
      while (c.queue.length) {
        const next = c.queue[0];
        if (next.prereq && !next.prereq(c, { simMin, resources })) {
          c.blocked = true;
          setAnim(c, 'wait');
          // stay near desk
          return;
        }
        c.blocked = false;
        c.queue.shift();
        startTask(c, next);
        break;
      }
      if (!c.current) {
        // idle at desk
        const a = ANCHORS[c.anchor];
        c.targetX = a.x;
        c.targetY = a.y;
        if (!atTarget(c)) {
          setAnim(c, 'walk');
          moveToward(c, dtReal);
        } else setAnim(c, 'wait');
        return;
      }
    }

    const t = c.current;
    if (!atTarget(c)) {
      setAnim(c, 'walk');
      moveToward(c, dtReal);
      return;
    }

    // working
    setAnim(c, t.anim || 'work');
    // lunch uses kitchen seats
    if (t.anim === 'eat') {
      // capacity soft-handled by staggered targets
    }
    t.progress += dtSimMin;
    if (t.progress >= t.durationMin) {
      finishTask(c);
    }
  }

  function moveToward(c, dtReal) {
    const dx = c.targetX - c.x;
    const dy = c.targetY - c.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.5) {
      c.x = c.targetX;
      c.y = c.targetY;
      return;
    }
    if (reducedMotion) {
      c.x = c.targetX;
      c.y = c.targetY;
      return;
    }
    const sp = c.speed * (simMin >= 240 && simMin < 300 ? 0.75 : 1); // post-lunch slower
    const step = sp * dtReal;
    if (step >= d) {
      c.x = c.targetX;
      c.y = c.targetY;
    } else {
      c.x += (dx / d) * step;
      c.y += (dy / d) * step;
    }
  }

  function triggerEmergency() {
    emergencyActive = true;
    emergencyT = 2;
    // save interrupt state is implicit — we don't progress tasks during emergency
    setStatus('Emergency meeting in Executive Corner');
  }

  function triggerLunch() {
    forcedLunch = true;
    for (const c of characters) {
      if (c.current && (c.current.holdMeeting || c.current.anim === 'talk') && c.current.name !== 'Lunch') {
        // finish current first — leave them
        continue;
      }
      // inject lunch if not already lunching
      if (!c.current || c.current.name !== 'Lunch') {
        if (c.current) {
          // pause current by putting back
          c.queue.unshift({ ...c.current, progress: c.current.progress });
        }
        c.current = null;
        c.queue.unshift(task('Lunch', 'kitchen', 40, { anim: 'eat' }));
      }
    }
    setStatus('Lunch break triggered');
  }

  function setStatus(msg) {
    document.getElementById('status').textContent = msg;
  }

  function updateHUD() {
    document.getElementById('tasks').textContent = `Tasks done: ${tasksDone}`;
    document.getElementById('sim-time').textContent = formatTime(simMin);
  }

  // Printer flash
  function updateResources(dt) {
    if (resources.printer.flash > 0) {
      resources.printer.flash -= dt;
      const tray = document.getElementById('printer-tray');
      tray.setAttribute('fill', resources.printer.flash > 0 && Math.sin(performance.now() / 80) > 0 ? '#8f8' : '#eee');
    }
  }

  // Event day milestones
  function applyMilestones() {
    // afternoon slump yawn — occasional wait anim is enough
    if (simMin >= 360 && simMin < 390) {
      for (const c of characters) {
        if (c.current && Math.random() < 0.002) setAnim(c, 'wait');
      }
    }
    if (simMin >= 450) {
      // wind-down: clear queues gently
      for (const c of characters) {
        if (!c.current && c.queue.length > 2) {
          // keep leaving tasks
        }
      }
    }
  }

  // Controls
  document.getElementById('btn-emergency').addEventListener('click', triggerEmergency);
  document.getElementById('btn-lunch').addEventListener('click', triggerLunch);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      paused = !paused;
      setStatus(paused ? 'Paused' : '');
    }
    if (e.code === 'KeyR') {
      resetDay();
      setStatus('Reset to 9:00 AM');
    }
  });

  // FPS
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

    if (!paused) {
      if (dayEnded) {
        loopWait += dt * 1000;
        if (loopWait >= LOOP_PAUSE_MS) {
          document.getElementById('day-panel').classList.add('hidden');
          resetDay();
        }
      } else {
        // advance sim
        const simRate = SIM_MINUTES_PER_DAY / (DAY_REAL_MS / 1000); // min per real sec
        const dtSim = simRate * dt * speedMul;

        if (emergencyActive) {
          emergencyT -= dt;
          if (emergencyT <= 0) {
            emergencyActive = false;
            setStatus('');
          }
        } else {
          simMin += dtSim;
        }

        if (simMin >= SIM_MINUTES_PER_DAY) {
          simMin = SIM_MINUTES_PER_DAY;
          dayEnded = true;
          loopWait = 0;
          // walk out
          for (const c of characters) {
            c.current = null;
            c.queue = [];
            c.targetX = ANCHORS.entrance.x;
            c.targetY = ANCHORS.entrance.y;
            setAnim(c, 'walk');
          }
          document.getElementById('day-msg').textContent =
            `Day complete — ${tasksDone} tasks finished.`;
          document.getElementById('day-panel').classList.remove('hidden');
        }

        // random debug for alex around afternoon if not done
        applyMilestones();

        for (const c of characters) {
          if (dayEnded) {
            moveToward(c, dt);
            updateCharVisual(c, dt);
            continue;
          }
          updateCharacter(c, emergencyActive ? 0 : dtSim, dt);
          updateCharVisual(c, dt);
        }
        updateResources(dt);
        updateHUD();
      }
    } else {
      for (const c of characters) updateCharVisual(c, 0);
    }
  }

  resetDay();
  requestAnimationFrame(frame);
})();
