import { dist, project, mix, signed, simple, hit } from "./geo.js";
export const rings = (l) => [l.p, ...(l.others || [])];
const eps = 1e-6;
// Match coincident vertices and insert missing junctions on adjoining edges.
// This also upgrades intact partitions saved by v1.1.
export function join(l) {
  if (!l.others?.length) return;
  const all = rings(l),
    nodes = [];
  for (const p of all)
    for (let i = 0; i < p.length; i++) {
      let v = nodes.find((q) => dist(p[i], q) < eps);
      if (v) p[i] = v;
      else nodes.push(p[i]);
    }
  for (const p of all) {
    const missing = nodes.filter((v) => !p.includes(v)),
      result = [];
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      result.push(
        a,
        ...missing
          .filter((q) => project(a, b, q).d < eps)
          .sort((u, v) => dist(u, a) - dist(v, a)),
      );
    });
    p.splice(0, p.length, ...result);
  }
}
export function shared(l, i) {
  return !!l.others?.some((p) => p.includes(l.p[i]));
}
export function startDrag(l, i) {
  const original = rings(l),
    v = l.p[i],
    neighbours = new Map();
  for (let p of original) {
    let j = p.indexOf(v);
    if (j < 0) continue;
    for (let b of [p[(j + 1) % p.length], p[(j + p.length - 1) % p.length]])
      neighbours.set(b, (neighbours.get(b) || 0) + 1);
  }
  let outer = [...neighbours].filter(([, n]) => n === 1).map(([b]) => b);
  let track;
  if (shared(l, i)) {
    if (outer.length === 2 && project(...outer, v).d < eps) track = outer;
    if (!outer.length && neighbours.size === 3) {
      for (let a of neighbours.keys())
        for (let b of neighbours.keys())
          if (a !== b && project(a, b, v).d < eps) track = [a, b];
    }
  }
  return { original, v, track };
}
export function moved({ original, v, track }, q) {
  if (track) q = mix(...track, project(...track, q).t);
  // A snapped point must never be tied to a different layer.
  const target = q.slice();
  return original.map((p) =>
    p.includes(v) ? p.map((a) => (a === v ? target : a)) : p,
  );
}
export function assign(l, all) {
  l.p = all[0];
  if (all.length > 1) l.others = all.slice(1);
}
export function acceptable(before, after) {
  for (let i = 0; i < after.length; i++) {
    let p = after[i];
    if (p === before[i]) continue;
    if (!simple(p) || signed(p) * signed(before[i]) <= 0) return false;
    for (let j = 0; j < after.length; j++) {
      if (j === i) continue;
      let q = after[j];
      for (let k = 0; k < p.length; k++) {
        let a = p[k],
          b = p[(k + 1) % p.length];
        for (let t = 0; t < q.length; t++) {
          let c = q[t],
            d = q[(t + 1) % q.length];
          if (a === c || a === d || b === c || b === d) continue;
          if (hit(a, b, c, d)) return false;
        }
      }
    }
  }
  return true;
}

// Only remove an intermediate point shared by the same two edges.
export function withoutVertex(l, index) {
  const point = l.p[index],
    before = rings(l),
    owners = before.filter((p) => p.includes(point));
  if (!point) return null;
  if (owners.length > 1) {
    const neighbours = new Set();
    for (const p of owners) {
      let i = p.indexOf(point);
      neighbours.add(p[(i + p.length - 1) % p.length]);
      neighbours.add(p[(i + 1) % p.length]);
    }
    if (owners.length !== 2 || neighbours.size !== 2) return null;
  }
  const after = before.map((p) =>
    p.includes(point) ? p.filter((v) => v !== point) : p,
  );
  return !l.closed || acceptable(before, after) ? after : null;
}
