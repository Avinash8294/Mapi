import {
  S,
  layer,
  size,
  choose,
  selectPart,
  length,
  align,
  tap,
  corner,
  change,
  moveCut,
  valid,
  msg,
  paint,
} from "./store";
import { rings, startDrag, moved, assign, acceptable } from "./joined";
import { center } from "./vectors";
import { signed, split, arc, at, dist, nearest, simple, mix } from "./geo";
export function fit() {
  const { width: w, height: h } = S.cv,
    z = Math.min((S.w - 16) / w, (S.h - 16) / h);
  S.view = { z, x: (S.w - w * z) / 2, y: (S.h - h * z) / 2 };
  paint();
}
function screen([a, b]) {
  let { x, y, z } = S.view;
  return [x + a * z, y + b * z];
}
function world([a, b]) {
  let { x, y, z } = S.view;
  return [(a - x) / z, (b - y) / z];
}
function zoom(z, anchor, from) {
  z = Math.max(0.015, Math.min(z, 60));
  S.view = { x: anchor[0] - from[0] * z, y: anchor[1] - from[1] * z, z };
}
export function draw(canvas) {
  if (!canvas || !S.cv || !S.view) return;
  let ctx = canvas.getContext("2d"),
    {
      w,
      h,
      d,
      view: { x, y, z },
    } = S;
  let ratio = canvas.width / w;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "white";
  ctx.fillRect(x, y, S.cv.width * z, S.cv.height * z);
  if (d.base) {
    ctx.globalAlpha = d.alpha / 100;
    ctx.drawImage(S.cv, x, y, S.cv.width * z, S.cv.height * z);
    ctx.globalAlpha = 1;
  }
  function path(p, c, close, alpha, weight) {
    if (!p.length) return;
    ctx.beginPath();
    for (let v of p) ctx.lineTo(...screen(v));
    if (close) {
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = c;
    ctx.lineWidth = weight;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  function dot(v, c, r) {
    ctx.beginPath();
    ctx.arc(...screen(v), r, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "white";
    ctx.stroke();
  }
  S.labels = [];
  S.areaHits = [];
  S.handle = null;
  function label(v, text, c, offset = 0, edge) {
    let [a, b] = screen(v);
    b += offset;
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let width = ctx.measureText(text).width + 12;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(a - width / 2, b - 11, width, 22, 6);
    ctx.fill();
    ctx.fillStyle = "white";
    ctx.fillText(text, a, b);
    if (edge != null) S.labels.push({ a, b, width, edge });
  }
  let l = layer(),
    p = l.p,
    cut = S.mode === "split";
  for (let o of [...d.layers.filter((o) => o !== l), l])
    if (o.visible) {
      for (let r of o.others || [])
        path(r, o.color, true, o.opacity / 230, 1.7);
      const selected =
        o === l && (!o.closed || S.selected || cut || S.mode === "follow");
      path(
        o.p,
        o.color,
        o.closed,
        o.opacity / (selected ? 100 : 230),
        selected ? 2.5 : 1.7,
      );
    }
  let parts = cut && S.cut.length === 2 ? split(p, ...S.cut) : null;
  if (parts) path(parts[S.part], "#ffb739", true, 0.36, 2);
  if (S.preview) path(S.preview, "#008d70", true, 0.3, 3);
  if (S.mode === "follow") {
    if (S.cut.length === 2) path(arc(p, ...S.cut), "#f65a18", false, 0, 5);
    for (let t of S.cut) dot(at(p, t), "#d64900", 7);
  } else if (l.visible && S.mode !== "cal") {
    p.forEach((v, i) => {
      let b = p[(i + 1) % p.length],
        n = dist(v, b);
      const cutAt = cut ? S.cut.find((t) => Math.floor(t) === i) : undefined;
      if (cutAt != null && (d.lengths !== false || S.cut.length === 1)) {
        const q = at(p, cutAt);
        // Place each partial length on its side of the split point.
        const vertical = Math.abs(b[1] - v[1]) > Math.abs(b[0] - v[0]);
        for (const end of [v, b]) {
          let m = mix(q, end, 0.5),
            side = Math.sign(vertical ? end[1] - q[1] : end[0] - q[0]) || 1;
          if (vertical) {
            m[0] += (Math.sign((b[1] - v[1]) * signed(p)) * 38) / z;
            if (Math.abs(m[1] - q[1]) * z < 16) m[1] = q[1] + (side * 16) / z;
          } else if (Math.abs(m[0] - q[0]) * z < 35)
            m[0] = q[0] + (side * 35) / z;
          label(m, length(dist(q, end)), "#006d5d", vertical ? 0 : -17);
        }
      } else if (
        d.lengths !== false &&
        (l.closed || i < p.length - 1) &&
        n * z > 76
      ) {
        let m = mix(v, b, 0.5);
        const vertical =
          l.closed && Math.abs(b[1] - v[1]) > Math.abs(b[0] - v[0]);
        const common = l.others?.some((r) => r.includes(v) && r.includes(b));
        if (common) {
          const ends = [v, b].sort((x, y) => x[1] - y[1]);
          m = mix(...ends, 0.22);
        } else if (vertical) {
          const dx = Math.sign((b[1] - v[1]) * signed(p)) * 37;
          m[0] +=
            (Math.max(36, Math.min(w - 36, screen(m)[0] + dx)) - screen(m)[0]) /
            z;
        }
        label(
          m,
          length(n),
          "#143439",
          common || vertical ? 0 : -14,
          cut ? i : null,
        );
      }
      if (
        (!l.closed || S.selected) &&
        !cut &&
        (i === S.active || !i || dist(v, p[i - 1]) * z > 13)
      )
        dot(v, i === S.active ? "#e15924" : l.color, i === S.active ? 8 : 5);
    });
    if (!cut && !l.closed && p.length) label(p[0], "1", l.color, -21);
    if (cut) {
      let points = S.cut.map((t) => at(p, t));
      path(points, "#d74112", false, 0, 3);
      if (d.lengths !== false && points.length === 2)
        label(mix(...points, 0.68), length(dist(...points)), "#973619");
      points.forEach((v, i) => {
        dot(v, i === S.which ? "#ea511d" : "#174b52", 10);
        label(v, "P" + (i + 1), "#963914", 24);
      });
    }
  }
  if (S.mode === "cal") {
    path(S.cal, "#e1581b", false, 0, 3);
    S.cal.forEach((v) => dot(v, "#e1581b", 7));
  }
  if (d.areas !== false && d.scale && S.mode !== "cal") {
    function badge(poly, color, action) {
      const v = center(poly),
        [a, b] = screen(v),
        text = size(poly);
      ctx.font = "bold 12px sans-serif";
      const width = ctx.measureText(text).width + 12;
      const span =
        Math.max(...poly.map((q) => q[0])) - Math.min(...poly.map((q) => q[0]));
      if (span * z < 30) return;
      const k = Math.max(0.62, Math.min(1, (span * z * 0.95) / width));
      ctx.save();
      ctx.translate(a, b);
      ctx.scale(k, k);
      ctx.translate(-a, -b);
      label(v, text, color);
      ctx.restore();
      if (action) S.areaHits.push({ a, b, width: width * k, action });
    }
    for (let o of [...d.layers.filter((o) => o !== l), l]) {
      if (!o.visible || !o.closed || (cut && o !== l)) continue;
      for (let [j, r] of (o.others || []).entries())
        badge(
          r,
          "#455b65",
          o === l && S.mode === "draw" ? () => selectPart(j) : null,
        );
      if (o === l && parts)
        parts.forEach((r, i) =>
          badge(r, i === S.part ? "#983500" : "#164344", () => choose(i)),
        );
      else
        badge(
          o.p,
          o === l && S.selected ? o.color : "#455b65",
          o === l && S.mode === "draw"
            ? () => {
                S.selected = true;
                S.active = null;
                paint();
              }
            : null,
        );
    }
  }
  let index = cut ? S.which : S.active;
  let anchor = cut
    ? S.cut[index] != null
      ? at(p, S.cut[index])
      : null
    : p[index];
  if (anchor && !l.lock && l.visible && (cut || S.mode === "draw")) {
    const pos = screen(anchor),
      [a, b] = pos;
    if (a >= 0 && a <= w && b >= 0 && b <= h) {
      let x = Math.max(24, Math.min(w - 24, a + 48 * (a > w - 80 ? -1 : 1))),
        y = b + (b > h - 85 || (cut && b > 84 && b < h / 2) ? -54 : 54);
      S.handle = { x, y, index, pos };
      ctx.save();
      ctx.strokeStyle = "#143f43";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.translate(x, y);
      ctx.fillStyle = "#103f39";
      ctx.strokeStyle = "white";
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, 7);
      ctx.fill();
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 12);
        ctx.moveTo(-4, 8);
        ctx.lineTo(0, 12);
        ctx.lineTo(4, 8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  if (S.lens) {
    let [a, b] = S.lens,
      cx = a < w / 2 ? w - 58 : 58,
      cy = 60;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, 7);
    ctx.clip();
    ctx.drawImage(
      canvas,
      (a - 24) * ratio,
      (b - 24) * ratio,
      48 * ratio,
      48 * ratio,
      cx - 48,
      cy - 48,
      96,
      96,
    );
    ctx.strokeStyle = "#133f43";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = "#d54216";
    ctx.fillRect(cx - 17, cy - 1, 34, 2);
    ctx.fillRect(cx - 1, cy - 17, 2, 34);
    ctx.restore();
  }
}
export function bind(canvas) {
  let pointers = new Map(),
    gesture;
  const resize = new ResizeObserver(() => {
    let w = canvas.clientWidth,
      h = canvas.clientHeight,
      r = Math.min(devicePixelRatio, 2);
    if (!w || !h) return;
    canvas.width = w * r;
    canvas.height = h * r;
    S.w = w;
    S.h = h;
    if (!S.view) fit();
    draw(canvas);
  });
  resize.observe(canvas);
  const pos = (e) => {
    let r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  function cancel() {
    if (gesture?.drag) assign(layer(), gesture.drag.original);
    gesture = null;
    S.lens = null;
  }
  canvas.addEventListener("touchstart", (e) => e.preventDefault(), {
    passive: false,
  });
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    let a = pos(e);
    pointers.set(e.pointerId, a);
    if (pointers.size > 1) {
      cancel();
      let [u, v] = pointers.values();
      gesture = {
        pinch: true,
        z: S.view.z / Math.max(1, dist(u, v)),
        origin: world(mix(u, v, 0.5)),
      };
      return;
    }
    let i =
      S.mode === "follow" ||
      S.mode === "cal" ||
      layer().lock ||
      !layer().visible
        ? -1
        : corner(world(a));
    let h = S.handle,
      offset = null;
    if (h && dist(a, [h.x, h.y]) <= 24) {
      i = h.index;
      offset = h.pos.map((v, k) => v - a[k]);
    }
    gesture = { a, i, offset, view: { ...S.view } };
    if (i >= 0 && S.mode === "draw") gesture.drag = startDrag(layer(), i);
  };
  canvas.onpointermove = (e) => {
    let g = gesture;
    if (!g || !pointers.has(e.pointerId)) return;
    let a = pos(e);
    pointers.set(e.pointerId, a);
    if (g.pinch) {
      let [u, v] = pointers.values();
      if (v) zoom(g.z * dist(u, v), mix(u, v, 0.5), g.origin);
    } else {
      if (!g.moved && dist(g.a, a) < 5) return;
      g.moved = true;
      if (g.i < 0) {
        S.view = {
          ...g.view,
          x: g.view.x + a[0] - g.a[0],
          y: g.view.y + a[1] - g.a[1],
        };
      } else {
        if (g.offset) a = a.map((v, k) => v + g.offset[k]);
        S.lens = a;
        if (S.mode === "split") moveCut(nearest(layer().p, world(a)).t, g.i);
        else if (valid(world(a))) {
          assign(layer(), moved(g.drag, align(world(a))));
          S.selected = !!layer().closed;
          S.active = g.i;
        }
      }
    }
    draw(canvas);
  };
  canvas.onpointerup = (e) => {
    let g = gesture;
    pointers.delete(e.pointerId);
    if (!g) return;
    let a = pos(e);
    gesture = null;
    S.lens = null;
    if (g.drag && g.moved) {
      let l = layer(),
        next = rings(l);
      assign(l, g.drag.original);
      if (!l.closed || acceptable(g.drag.original, next))
        change(() => assign(l, next));
      else msg("Move would cross a boundary");
    } else if (!g.pinch && !g.moved) {
      if (g.offset) return;
      let badge = S.areaHits.find(
        (r) => Math.abs(a[0] - r.a) < r.width / 2 && Math.abs(a[1] - r.b) < 12,
      );
      if (badge && g.i < 0) {
        badge.action();
        return;
      }
      let hit = S.labels.find(
        (r) => Math.abs(a[0] - r.a) < r.width / 2 && Math.abs(a[1] - r.b) < 14,
      );
      if (hit) {
        S.edge = hit.edge;
        S.panel = "Side distance";
      } else if (g.i >= 0 && S.mode === "split") S.which = g.i;
      else tap(world(a));
    }
    paint();
  };
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    cancel();
    paint();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(S.view.z * Math.exp(-e.deltaY / 500), pos(e), world(pos(e)));
    draw(canvas);
  };
  return () => resize.disconnect();
}
