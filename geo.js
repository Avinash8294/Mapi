export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const mod = (x, n) => ((x % n) + n) % n;
export function at(p, t) {
  let i = Math.floor(t);
  return mix(p[mod(i, p.length)], p[mod(i + 1, p.length)], t - i);
}
export function project(a, b, q) {
  const t = Math.max(
    0,
    Math.min(
      1,
      ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) /
        (dist(a, b) ** 2 || 1),
    ),
  );
  return { t, d: dist(q, mix(a, b, t)) };
}
export function nearest(p, q, closed = true) {
  let best = { d: Infinity };
  for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
    const { t, d } = project(p[i], p[(i + 1) % p.length], q);
    if (d < best.d) best = { d, t: mod(i + t, p.length) };
  }
  return best;
}
const cross = (a, b, c) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export const signed = (p) =>
  p.reduce((s, b, i) => s + cross(p[0], b, p[(i + 1) % p.length]), 0) / 2;
export const area = (p) => Math.abs(signed(p));
export function hit(a, b, c, d) {
  return (
    (cross(a, b, c) * cross(a, b, d) < 0 &&
      cross(c, d, a) * cross(c, d, b) < 0) ||
    Math.min(
      project(a, b, c).d,
      project(a, b, d).d,
      project(c, d, a).d,
      project(c, d, b).d,
    ) < 1e-6
  );
}
export function simple(p) {
  if (p.length < 3 || area(p) < 1e-6) return false;
  for (let i = 0; i < p.length; i++) {
    let a = p[i],
      b = at(p, i + 1);
    if (
      dist(a, b) < 1e-6 ||
      project(a, b, at(p, i + 2)).d < 1e-6 ||
      project(b, at(p, i + 2), a).d < 1e-6
    )
      return false;
    for (let j = i + 2; j < p.length; j++)
      if ((i || j < p.length - 1) && hit(a, b, p[j], at(p, j + 1)))
        return false;
  }
  return true;
}
export function arc(p, a, b) {
  if (b < a) b += p.length;
  let r = [at(p, a)];
  for (let i = Math.floor(a) + 1; i < b - 1e-9; i++) r.push(p[i % p.length]);
  r.push(at(p, b));
  return r;
}
export function split(p, a, b) {
  let parts = [arc(p, a, b), arc(p, b, a)];
  if (
    parts.every(simple) &&
    Math.abs(area(parts[0]) + area(parts[1]) - area(p)) < 1e-5
  )
    return parts;
}
// Signed area changes linearly as the free endpoint travels along each edge.
export function solve(p, fixed, target, prev = 0) {
  let n = p.length,
    total = area(p),
    sign = Math.sign(signed(p));
  if (!(target > 0 && target < total)) return;
  let options = [],
    v = 0,
    start = fixed,
    anchor = at(p, fixed);
  for (let end = Math.floor(fixed) + 1; start < fixed + n; end++) {
    let stop = Math.min(end, fixed + n);
    let w = v + (sign * cross(anchor, at(p, start), at(p, stop))) / 2;
    if (
      Math.abs(w - v) > 1e-10 &&
      target >= Math.min(v, w) - 1e-8 &&
      target <= Math.max(v, w) + 1e-8
    ) {
      let t = mod(
        start +
          (stop - start) * Math.min(1, Math.max(0, (target - v) / (w - v))),
        n,
      );
      if (Math.abs(t - Math.round(t)) < 1e-8) t = Math.round(t) % n;
      if (split(p, fixed, t)) options.push(t);
    }
    start = stop;
    v = w;
  }
  return options.sort(
    (a, b) => dist(at(p, a), at(p, prev)) - dist(at(p, b), at(p, prev)),
  )[0];
}
export function slide(p, t, d) {
  let n = p.length,
    dir = Math.sign(d),
    left = Math.abs(d) % p.reduce((s, a, i) => s + dist(a, at(p, i + 1)), 0);
  for (let i = 0; left > 1e-9 && i <= n; i++) {
    let end = dir > 0 ? Math.floor(t) + 1 : Math.ceil(t) - 1,
      len = dist(at(p, t), at(p, end));
    if (len > left) return mod(t + ((end - t) * left) / len, n);
    left -= len;
    t = end;
  }
  return mod(t, n);
}
