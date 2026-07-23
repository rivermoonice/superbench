/**
 * Shared utilities for the Hogwarts Broom Flight Simulator.
 */

/** Deterministic PRNG (mulberry32) for reproducible world layout. */
export function createRng(seed = 1337) {
  let s = seed >>> 0;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Ease in-out cubic for path blending. */
export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Sample a Catmull-Rom spline through points.
 * points: array of THREE.Vector3
 * t: 0..1 along entire path
 */
export function sampleCatmullRom(points, t, closed = true) {
  const n = points.length;
  if (n < 2) return points[0].clone();

  const segments = closed ? n : n - 1;
  const u = ((t % 1) + 1) % 1;
  const scaled = u * segments;
  const i = Math.floor(scaled);
  const localT = scaled - i;

  const p0 = points[(i - 1 + n) % n];
  const p1 = points[i % n];
  const p2 = points[(i + 1) % n];
  const p3 = points[(i + 2) % n];

  // Centripetal-ish Catmull-Rom (uniform tension 0.5)
  const t2 = localT * localT;
  const t3 = t2 * localT;

  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * localT +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
  const y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * localT +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
  const z =
    0.5 *
    (2 * p1.z +
      (-p0.z + p2.z) * localT +
      (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
      (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3);

  return { x, y, z };
}

/** Finite-difference tangent on Catmull-Rom path. */
export function sampleCatmullRomTangent(points, t, closed = true, eps = 0.002) {
  const a = sampleCatmullRom(points, t - eps, closed);
  const b = sampleCatmullRom(points, t + eps, closed);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / len, y: dy / len, z: dz / len };
}

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Approximate arc length of path for speed normalization. */
export function estimatePathLength(points, samples = 200, closed = true) {
  let len = 0;
  let prev = sampleCatmullRom(points, 0, closed);
  for (let i = 1; i <= samples; i++) {
    const p = sampleCatmullRom(points, i / samples, closed);
    len += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
    prev = p;
  }
  return len;
}
