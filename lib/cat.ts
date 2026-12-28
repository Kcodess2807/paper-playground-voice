/** Our own picture: a cat, modelled as a solid shape and lit from the upper left. Returns brightness from -1 to 1. */
type P = [number, number, number];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const step = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const join = (a: number, b: number, k: number) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};
const ball = (x: number, y: number, z: number, c: P, r: number) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
function oval(x: number, y: number, z: number, c: P, r: P) {
  const px = x - c[0],
    py = y - c[1],
    pz = z - c[2];
  const a = Math.hypot(px / r[0], py / r[1], pz / r[2]),
    b = Math.hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2);
  return b < 1e-6 ? -Math.min(...r) : (a * (a - 1)) / b;
}
function cone(x: number, y: number, z: number, a: P, b: P, ra: number, rb: number) {
  const d: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    p: P = [x - a[0], y - a[1], z - a[2]];
  const h = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1);
  return Math.hypot(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - (ra + (rb - ra) * h);
}
function skin(x: number, y: number, z: number) {
  const ax = Math.abs(x);
  let d = oval(x, y, z, [0, -0.08, 0], [0.6, 0.5, 0.46]);
  d = join(d, ball(ax, y, z, [0.3, -0.2, 0.16], 0.3), 0.12);
  // Ears: cones flattened front to back, hollowed on the front.
  const outer = cone(ax, y, z * 1.7, [0.36, 0.24, 0], [0.52, 0.8, 0], 0.23, 0.015);
  const inner = cone(ax, y, z * 1.7 - 0.26, [0.37, 0.27, 0], [0.5, 0.7, 0], 0.17, 0.01);
  d = join(d, Math.max(outer, -inner) * 0.7, 0.05);
  d = join(d, cone(x, y, z, [0, -0.5, -0.12], [0, -1.5, -0.2], 0.4, 0.62), 0.16);
  d = join(d, oval(x, y, z, [0, -0.1, 0.4], [0.1, 0.22, 0.13]), 0.1);
  d = join(d, ball(ax, y, z, [0.115, -0.31, 0.42], 0.135), 0.05);
  return join(d, ball(x, y, z, [0, -0.43, 0.35], 0.11), 0.06);
}
const EYE: P = [0.235, -0.03, 0.36],
  NOSE: P = [0, -0.215, 0.545];

export function cat(x: number, y: number): number {
  const ax = Math.abs(x);
  for (let i = 0; i < 4; i++) {
    const out = ax - 0.24,
      want = -0.29 + (i - 1.5) * 0.028 + out * (i - 1.5) * 0.13 - out * out * 0.12;
    if (out > 0 && out < 0.7 - i * 0.05 && Math.abs(y - want) < 0.0055) return 0.75;
  }
  let z = 1.1,
    part = "";
  for (let i = 0; i < 70 && z > -1; i++) {
    const s = skin(x, y, z),
      e = ball(ax, y, z, EYE, 0.125),
      n = oval(x, y, z, NOSE, [0.055, 0.036, 0.04]);
    const d = Math.min(s, e, n);
    if (d < 0.003) {
      part = d === e ? "eye" : d === n ? "nose" : "skin";
      break;
    }
    z -= d * 0.8;
  }
  if (!part) return -0.92;
  if (part === "nose") return -0.45;
  if (part === "eye") {
    const ex = ax - EYE[0],
      ey = y - EYE[1];
    if (Math.hypot(x - Math.sign(x) * EYE[0] + 0.035, ey - 0.045) < 0.02) return 1;
    if ((ex / 0.036) ** 2 + (ey / 0.1) ** 2 < 1 || Math.hypot(ex, ey) > 0.108) return -1;
    return 0.75 - Math.hypot(ex, ey) * 3;
  }
  const e = 0.004,
    s = skin(x, y, z);
  const n = [skin(x + e, y, z) - s, skin(x, y + e, z) - s, skin(x, y, z + e) - s],
    l = Math.hypot(n[0], n[1], n[2]);
  const light = Math.max(0, (n[0] * -0.5 + n[1] * 0.62 + n[2] * 0.6) / l),
    rim = (1 - Math.max(0, n[2] / l)) ** 3;
  let lum = 0.1 + 0.78 * light + 0.22 * rim;
  lum *= 1 - 0.5 * step(0.35, 0.9, Math.cos(ax * 34)) * step(0.1, 0.22, y) * step(0.34, 0.26, ax);
  lum *= 1 - 0.35 * step(0.3, 0.9, Math.cos((y + ax * 0.35) * 30)) * step(0.36, 0.5, ax) * step(0.25, 0.1, y);
  if (z > 0.3 && ax < 0.17 && Math.abs(y - (-0.335 - 0.32 * ax + 1.5 * ax * ax)) < 0.009) lum *= 0.25;
  if (z > 0.3 && ax < 0.008 && y < -0.24 && y > -0.335) lum *= 0.35;
  return clamp(lum, 0, 1) * 2 - 1;
}
