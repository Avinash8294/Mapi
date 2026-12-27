import { dist, mix, project, signed, simple, area } from "./geo.js";

function rdp(p, tol) {
  let m = tol,
    j = 0;
  for (let i = 1; i < p.length - 1; i++) {
    let d = project(p[0], p.at(-1), p[i]).d;
    if (d > m) {
      j = i;
      m = d;
    }
  }
  return j
    ? [...rdp(p.slice(0, j + 1), tol).slice(0, -1), ...rdp(p.slice(j), tol)]
    : [p[0], p.at(-1)];
}
export function simplifyClosed(p, tol = 1.5) {
  if (!(tol > 0) || p.length <= 3) return p.slice();
  let out = rdp([...p, p[0]], tol).slice(0, -1);
  // Drop seam/closing vertices that lie within tolerance of their neighbours.
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length && out.length > 3; i++) {
      let a = out[(i + out.length - 1) % out.length],
        b = out[(i + 1) % out.length];
      if (project(a, b, out[i]).d <= tol) {
        out.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return out.length >= 3 && simple(out) ? out : p.slice();
}

export function inside(p, [x, y]) {
  let yes = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    let a = p[i],
      b = p[j];
    if (
      a[1] > y != b[1] > y &&
      x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
    )
      yes = !yes;
  }
  return yes;
}
export function center(p) {
  let sum = [0, 0],
    total = 0;
  for (let [i, a] of p.entries()) {
    let b = p[(i + 1) % p.length],
      w = a[0] * b[1] - a[1] * b[0];
    total += 3 * w;
    sum = sum.map((s, k) => s + (a[k] + b[k]) * w);
  }
  let c = sum.map((s) => s / total);
  if (inside(p, c)) return c;
  // Interior point for a concave polygon with a centroid outside it.
  let ys = p.map((v) => v[1]).sort((a, b) => a - b),
    best = 0,
    out = p[0];
  for (let i = 1; i < ys.length; i++) {
    let y = (ys[i] + ys[i - 1]) / 2,
      xs = [];
    p.forEach(([x, t], j) => {
      let [u, v] = p[(j + 1) % p.length];
      if (t > y != v > y) xs.push(x + ((u - x) * (y - t)) / (v - t));
    });
    xs.sort((a, b) => a - b);
    for (let j = 1; j < xs.length; j += 2)
      if (xs[j] - xs[j - 1] > best) {
        best = xs[j] - xs[j - 1];
        out = [xs[j] - best / 2, y];
      }
  }
  return out;
}
export async function vectors(pdf, doc, page, scale) {
  const { OPS: O, Util: U } = pdf,
    config = await doc.getOptionalContentConfig(),
    { fnArray: f, argsArray: a } = await page.getOperatorList();
  let matrix = page.getViewport({ scale }).transform,
    stack = [],
    groups = [],
    lines = [];
  const survey = Object.values(config.getGroups() || {}).some((g) =>
    g.name?.includes("PARCEL_PER"),
  );
  const stroke = new Set([
    O.stroke,
    O.closeStroke,
    O.fillStroke,
    O.closeFillStroke,
    O.eoFillStroke,
    O.closeEOFillStroke,
  ]);
  for (let i = 0; i < f.length; i++) {
    let op = f[i],
      v = a[i];
    if (op === O.save) stack.push(matrix);
    if (op === O.restore) matrix = stack.pop() || matrix;
    if (op === O.transform) matrix = U.transform(matrix, v);
    if (op === O.paintFormXObjectBegin) {
      stack.push(matrix);
      if (v[0]) matrix = U.transform(matrix, v[0]);
    }
    if (op === O.paintFormXObjectEnd) matrix = stack.pop() || matrix;
    if (op === O.beginMarkedContentProps || op === O.beginMarkedContent)
      groups.push(config.getGroup(v[1]?.id)?.name || "");
    if (op === O.endMarkedContent) groups.pop();
    if (op !== O.constructPath || !stroke.has(f[i + 1])) continue;
    if (survey && !groups.some((n) => /^(POL|LIN)/.test(n))) continue;
    let [ops, args] = v,
      j = 0,
      paths = [],
      path;
    const point = () => U.applyTransform([args[j++], args[j++]], matrix);
    for (let cmd of ops) {
      if (cmd === O.moveTo) {
        path = [point()];
        paths.push(path);
      } else if (cmd === O.lineTo) {
        let q = point();
        path?.push(q);
      } else if (cmd === O.closePath && path) path.closed = true;
      else if (cmd === O.rectangle) {
        let [x, y, w, h] = args.slice(j, j + 4);
        j += 4;
        path = [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ].map((q) => U.applyTransform(q, matrix));
        path.closed = true;
        paths.push(path);
      } else if ([O.curveTo, O.curveTo2, O.curveTo3].includes(cmd)) {
        let s = path?.at(-1),
          b = cmd === O.curveTo2 ? s : point(),
          c = point(),
          d = cmd === O.curveTo3 ? c : point();
        if (s)
          for (let k = 1; k <= 12; k++) {
            let t = k / 12;
            path.push(
              mix(
                mix(mix(s, b, t), mix(b, c, t), t),
                mix(mix(b, c, t), mix(c, d, t), t),
                t,
              ),
            );
          }
      }
    }
    // Each pair of successive AutoCAD strip triangles provides two opposing sides.
    for (let k = 0; k < paths.length; k++) {
      let r = paths[k],
        s = paths[k + 1];
      if (
        survey &&
        r.length === 3 &&
        s?.length === 3 &&
        dist(r[1], s[0]) < 1e-6 &&
        dist(r[2], s[1]) < 1e-6
      ) {
        lines.push([mix(r[0], r[1], 0.5), mix(s[1], s[2], 0.5)]);
        k++;
        continue;
      }
      for (let t = 1; t < r.length; t++) lines.push([r[t - 1], r[t]]);
      if (r.closed || f[i + 1] === O.closeStroke) lines.push([r.at(-1), r[0]]);
    }
  }
  return lines.length
    ? network(lines, survey ? 0.32 * scale : 0.025 * scale)
    : null;
}
function network(lines, eps) {
  const grid = new Map(),
    nodes = [],
    edges = [];
  function cells(a, b, r, fn) {
    for (
      let x = Math.floor((Math.min(a[0], b[0]) - r) / 64);
      x <= Math.floor((Math.max(a[0], b[0]) + r) / 64);
      x++
    )
      for (
        let y = Math.floor((Math.min(a[1], b[1]) - r) / 64);
        y <= Math.floor((Math.max(a[1], b[1]) + r) / 64);
        y++
      )
        fn(x * 10000 + y);
  }
  function node(q) {
    let found;
    cells(q, q, eps, (k) => {
      for (let i of grid.get(k) || []) if (dist(nodes[i], q) <= eps) found = i;
    });
    if (found != null) return found;
    let i = nodes.push(q) - 1;
    cells(q, q, 0, (k) => {
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    });
    return i;
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
    cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  let bins = new Map();
  for (let [a, b] of lines) {
    let i = node(a),
      j = node(b);
    if (i === j) continue;
    a = nodes[i];
    b = nodes[j];
    let e = { a, b, points: new Set([i, j]) },
      seen = new Set();
    cells(a, b, eps, (key) => {
      if (!bins.has(key)) bins.set(key, []);
      for (let o of bins.get(key)) {
        if (seen.has(o)) continue;
        seen.add(o);
        let u = sub(b, a),
          v = sub(o.b, o.a),
          r = sub(o.a, a),
          det = cross(u, v);
        if (!det) continue;
        let t = cross(r, v) / det,
          s = cross(r, u) / det;
        if (t > 0 && t < 1 && s > 0 && s < 1) {
          let id = node(mix(a, b, t));
          e.points.add(id);
          o.points.add(id);
        }
      }
      bins.get(key).push(e);
    });
    edges.push(e);
  }
  let adj = nodes.map(() => new Set()),
    segments = [];
  for (let e of edges) {
    cells(e.a, e.b, eps, (k) => {
      for (let id of grid.get(k) || [])
        if (project(e.a, e.b, nodes[id]).d <= eps) e.points.add(id);
    });
    let pts = [...e.points].sort(
      (i, j) => dist(nodes[i], e.a) - dist(nodes[j], e.a),
    );
    for (let k = 1; k < pts.length; k++) {
      let i = pts[k - 1],
        j = pts[k];
      if (adj[i].has(j)) continue;
      adj[i].add(j);
      adj[j].add(i);
      segments.push([nodes[i], nodes[j]]);
    }
  }
  let ordered = adj.map((set, i) => {
    const angle = (j) =>
      Math.atan2(nodes[j][1] - nodes[i][1], nodes[j][0] - nodes[i][0]);
    return [...set].sort((a, b) => angle(a) - angle(b));
  });
  const visited = new Set(),
    faces = [];
  for (let [i, neighbours] of ordered.entries())
    for (let j of neighbours) {
      let a = i,
        b = j,
        ids = [];
      while (!visited.has(a * nodes.length + b)) {
        visited.add(a * nodes.length + b);
        if (ids.at(-2) === a) ids.pop();
        else ids.push(a);
        let around = ordered[b],
          next =
            around[(around.indexOf(a) + around.length - 1) % around.length];
        a = b;
        b = next;
      }
      while (ids.length > 2 && ids[1] === ids.at(-1)) {
        ids.pop();
        ids.shift();
      }
      let p = ids.map((id) => nodes[id]);
      if (
        p.length >= 3 &&
        p.length <= 450 &&
        signed(p) > eps * eps &&
        simple(p)
      )
        faces.push(p);
    }
  faces.sort((a, b) => area(a) - area(b));
  return {
    segments,
    faces,
    trace(q, tol = 0) {
      const p = faces.find((f) => inside(f, q));
      if (!p) throw Error("No closed vector boundary here. Use manual points.");
      return simplifyClosed(p, tol);
    },
    snap(q, r) {
      let best = r,
        out = q;
      for (let v of nodes) {
        let d = dist(v, q);
        if (d < best && d <= r * 0.55) {
          best = d;
          out = v;
        }
      }
      if (out !== q) return out;
      for (let [a, b] of segments) {
        let { d, t } = project(a, b, q);
        if (d < best) {
          best = d;
          out = mix(a, b, t);
        }
      }
      return out;
    },
  };
}
