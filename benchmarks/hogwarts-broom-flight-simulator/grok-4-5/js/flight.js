/**
 * Cinematic flight — one seamless looped tour split into named segments.
 *
 * World landmarks (approx):
 *   Castle center: (0, 8+, -5), towers up to y~60
 *   Stadium: (110, 0, 90), radius ~60
 *   Lake: (-70, 0, 55), radius ~55
 *   Forest: (-100..-60, 0, -80..-20)
 *   Bridge: from ~(-28,6,18) toward lake
 */
import * as THREE from "three";
import {
  sampleCatmullRom,
  sampleCatmullRomTangent,
  estimatePathLength,
} from "./utils.js";

function v(x, y, z) {
  return new THREE.Vector3(x, y, z);
}

/**
 * Master path points in tour order. First ≈ last for seamless loop.
 * Segment metadata maps t-ranges to route names.
 */
function buildTour() {
  // Each segment is a list of waypoints; we stitch them with shared joints.
  const segments = [
    {
      id: "arrival",
      name: "Castle Arrival",
      // High approach → dive → circle tall towers
      points: [
        v(40, 95, 160),
        v(20, 80, 120),
        v(5, 55, 70),
        v(0, 38, 40),
        v(8, 32, 25),
        v(42, 36, 5),
        v(38, 42, -25),
        v(10, 50, -42),
        v(-22, 55, -38),
        v(-42, 48, -12),
        v(-40, 40, 18),
        v(-15, 35, 28),
        v(0, 36, -12),
        v(20, 38, -22),
        v(30, 45, 0),
        v(18, 40, 30),
        // joint → close pass
        v(0, 30, 50),
      ],
    },
    {
      id: "close",
      name: "Castle Close Pass",
      points: [
        v(0, 30, 50),
        v(0, 18, 30),
        v(-6, 16, 14),
        v(0, 15, 10),
        v(8, 16, 12),
        v(12, 18, 16),
        v(18, 22, 8),
        v(22, 24, -2),
        v(24, 28, -8),
        v(10, 30, -16),
        v(-5, 32, -22),
        v(-10, 40, -20),
        v(-20, 42, -14),
        v(-30, 36, 0),
        v(-24, 28, 14),
        v(-8, 22, 22),
        v(5, 24, 35),
        // joint → stadium
        v(20, 28, 40),
      ],
    },
    {
      id: "stadium",
      name: "Stadium Run",
      points: [
        v(20, 28, 40),
        v(45, 26, 55),
        v(75, 22, 72),
        v(95, 18, 85),
        v(110, 16, 70),
        v(110, 12, 62),
        // through pitch / hoops
        v(110, 12, 90),
        v(110, 14, 118),
        v(130, 18, 120),
        v(145, 22, 100),
        v(140, 28, 75),
        v(110, 16, 62),
        v(90, 22, 78),
        // spiral up
        v(85, 32, 100),
        v(110, 45, 125),
        v(145, 58, 100),
        v(130, 70, 70),
        v(95, 68, 55),
        v(55, 50, 40),
        // joint → lake
        v(15, 32, 28),
      ],
    },
    {
      id: "lake",
      name: "Lake and Bridge",
      points: [
        v(15, 32, 28),
        v(-10, 24, 24),
        v(-25, 16, 30),
        v(-35, 12, 28),
        // under bridge
        v(-48, 3.5, 30),
        v(-58, 4, 38),
        v(-70, 6, 50),
        v(-90, 8, 60),
        v(-100, 10, 45),
        v(-85, 12, 30),
        v(-70, 14, 55),
        v(-55, 16, 70),
        v(-40, 18, 50),
        v(-30, 20, 30),
        // joint → forest
        v(-40, 20, 10),
      ],
    },
    {
      id: "forest",
      name: "Scary Forest",
      points: [
        v(-40, 20, 10),
        v(-55, 16, -15),
        v(-70, 12, -30),
        v(-85, 10, -45),
        v(-100, 9, -52),
        v(-115, 11, -48),
        v(-125, 14, -35),
        v(-120, 12, -55),
        v(-105, 10, -65),
        v(-90, 11, -58),
        v(-95, 13, -40),
        v(-80, 15, -25),
        v(-60, 22, -5),
        // climb out toward hero orbit
        v(-20, 40, 40),
        v(0, 55, 90),
      ],
    },
    {
      id: "hero",
      name: "Final Hero Shot",
      points: [
        v(0, 55, 90),
        v(0, 70, 140),
        v(90, 75, 100),
        v(130, 80, 40),
        v(100, 85, -40),
        v(20, 90, -90),
        v(-70, 85, -70),
        v(-120, 75, 10),
        v(-100, 70, 80),
        v(-40, 72, 130),
        // seamless return to Castle Arrival start
        v(20, 88, 155),
        v(40, 95, 160),
      ],
    },
  ];

  // Stitch into one point list (skip duplicate joints)
  const allPoints = [];
  const routeMeta = [];
  let cursor = 0;

  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    const startIndex = allPoints.length === 0 ? 0 : allPoints.length - 1;
    const pts = s === 0 ? seg.points : seg.points.slice(1);
    for (const p of pts) allPoints.push(p);
    const endIndex = allPoints.length - 1;
    routeMeta.push({
      id: seg.id,
      name: seg.name,
      startIndex,
      endIndex,
    });
  }

  // Closed loop: path already ends at first point
  const length = estimatePathLength(allPoints, 400, true);

  // Approximate cumulative length per control segment for t ranges
  // Use index-based t for simplicity (uniform in control space is OK for cinema)
  const n = allPoints.length;
  for (const m of routeMeta) {
    m.t0 = m.startIndex / n;
    m.t1 = (m.endIndex + 1) / n;
  }
  // Last segment should reach 1
  routeMeta[routeMeta.length - 1].t1 = 1;

  // Nominal full-tour duration (seconds)
  const duration = 220;

  return {
    points: allPoints,
    routeMeta,
    length,
    duration,
    segments,
  };
}

export function createRoutes() {
  const tour = buildTour();
  // Export route list for HUD / controls (same order as segments)
  return tour.routeMeta.map((m, i) => ({
    id: m.id,
    name: m.name,
    t0: m.t0,
    t1: m.t1,
    index: i,
  }));
}

/**
 * Flight controller on the continuous tour.
 */
export function createFlightController(routes) {
  const tour = buildTour();
  const points = tour.points;
  const closed = true;

  let t = 0;
  let paused = false;
  let fast = false;
  let routeIndex = 0;
  let holdRoute = false; // when user picks a route, play that segment then rejoin tour
  let holdLaps = 0;

  const pos = new THREE.Vector3();
  const tangent = new THREE.Vector3(0, 0, 1);
  const prevTangent = new THREE.Vector3(0, 0, 1);

  function routeAtT(tt) {
    const u = ((tt % 1) + 1) % 1;
    for (let i = 0; i < tour.routeMeta.length; i++) {
      const m = tour.routeMeta[i];
      if (u >= m.t0 && u < m.t1) return i;
    }
    return tour.routeMeta.length - 1;
  }

  function sample(atT) {
    const p = sampleCatmullRom(points, atT, closed);
    const tan = sampleCatmullRomTangent(points, atT, closed);
    return { p, tan };
  }

  function applySample(atT) {
    const { p, tan } = sample(atT);
    pos.set(p.x, p.y, p.z);
    prevTangent.copy(tangent);
    tangent.set(tan.x, tan.y, tan.z);
  }

  applySample(0);
  routeIndex = 0;

  function segmentDuration(idx) {
    const m = tour.routeMeta[idx];
    const frac = Math.max(0.05, m.t1 - m.t0);
    // Weight duration by fraction of tour
    return tour.duration * frac;
  }

  function update(dt) {
    if (paused) return getState();

    const speedMul = (fast ? 1.85 : 1);
    let dT;

    if (holdRoute) {
      const m = tour.routeMeta[routeIndex];
      const span = Math.max(0.02, m.t1 - m.t0);
      // Play segment at similar world speed as full tour
      dT = (dt / tour.duration) * speedMul;
      t += dT;
      if (t >= m.t1) {
        holdLaps += 1;
        // After one pass of the chosen route, rejoin continuous tour
        if (holdLaps >= 1) {
          holdRoute = false;
          holdLaps = 0;
          t = m.t1 % 1;
          routeIndex = routeAtT(t);
        } else {
          t = m.t0;
        }
      }
      if (holdRoute && t < m.t0) t = m.t0;
    } else {
      dT = (dt / tour.duration) * speedMul;
      t = (t + dT) % 1;
      routeIndex = routeAtT(t);
    }

    applySample(t);
    return getState();
  }

  function getState() {
    const flatA = new THREE.Vector3(prevTangent.x, 0, prevTangent.z).normalize();
    const flatB = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const cross = flatA.x * flatB.z - flatA.z * flatB.x;
    const bank = THREE.MathUtils.clamp(cross * 2.8, -0.85, 0.85);
    const pitch = THREE.MathUtils.clamp(-tangent.y * 1.1, -0.7, 0.7);

    const unitsPerSec =
      (tour.length / tour.duration) * (fast ? 1.85 : 1);

    const meta = tour.routeMeta[routeIndex];

    return {
      position: pos,
      tangent,
      bank,
      pitch,
      t,
      routeIndex,
      routeName: meta.name,
      paused,
      fast,
      speed: unitsPerSec,
      holdRoute,
    };
  }

  function togglePause() {
    paused = !paused;
    return paused;
  }

  function setPaused(v) {
    paused = !!v;
  }

  function jumpToRoute(idx) {
    routeIndex = ((idx % tour.routeMeta.length) + tour.routeMeta.length) % tour.routeMeta.length;
    holdRoute = true;
    holdLaps = 0;
    t = tour.routeMeta[routeIndex].t0;
    applySample(t);
    return routes[routeIndex];
  }

  function nextRoute() {
    return jumpToRoute(routeIndex + 1);
  }

  function prevRoute() {
    return jumpToRoute(routeIndex - 1);
  }

  function toggleFast() {
    fast = !fast;
    return fast;
  }

  function setRoute(index) {
    jumpToRoute(index);
  }

  /** Resume full continuous tour from current t. */
  function resumeTour() {
    holdRoute = false;
  }

  return {
    update,
    getState,
    togglePause,
    setPaused,
    nextRoute,
    prevRoute,
    toggleFast,
    setRoute,
    resumeTour,
    get routeIndex() {
      return routeIndex;
    },
    get routes() {
      return routes;
    },
  };
}
