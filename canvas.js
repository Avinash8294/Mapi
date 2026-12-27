import {
  rings,
  startDrag,
  moved,
  assign,
  acceptable,
  fixedMove,
} from "./joined";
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
import { center } from "./vectors";
import { signed, split, arc, at, dist, nearest, simple, mix } from "./geo";
import { drawSatellite } from "./georef";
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
  const satActive = !!(d.satellite && d.geo);
  if (satActive) {
    drawSatellite(ctx, S.view, w, h, d.geo, () => draw(canvas));
  } else {
    ctx.fillStyle = "white";
    ctx.fillRect(x, y, S.cv.width * z, S.cv.height * z);
  }
  if (d.base) {
    ctx.save();
    ctx.globalAlpha = d.alpha / 100;
    if (satActive) ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(S.cv, x, y, S.cv.width * z, S.cv.height * z);
    ctx.restore();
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
    ctx.save();
    ctx.beginPath();
    ctx.arc(...screen(v), r, 0, Math.PI * 2);
    if (c === "#f97316" || c === "#e15924" || c === "#ea511d" || c === "#e1581b" || c === "#d64900") {
      ctx.fillStyle = "#f97316";
      ctx.shadowColor = "rgba(249, 115, 22, 0.45)";
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "white";
      ctx.stroke();
    } else {
      ctx.fillStyle = "white";
      ctx.shadowColor = "rgba(10, 56, 44, 0.22)";
      ctx.shadowBlur = 5;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
    ctx.restore();
  }
  S.labels = [];
  S.areaHits = [];
  S.handle = null;
  function edgeAngle(v, b) {
    let ang = Math.atan2(b[1] - v[1], b[0] - v[0]);
    if (ang > Math.PI / 2) ang -= Math.PI;
    if (ang < -Math.PI / 2) ang += Math.PI;
    return ang;
  }
  function label(v, text, c, offset = 0, edge, angle = 0) {
    let [a, b] = screen(v);
    b += offset;
    ctx.save();
    ctx.translate(a, b);
    if (angle) ctx.rotate(angle);
    ctx.font = "bold 11.5px -apple-system, BlinkMacSystemFont, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let pad = edge != null ? 14 : 16;
    let hgt = 22;
    let rad = 10;
    let width = ctx.measureText(text).width + pad;
    ctx.fillStyle = c === "#143439" ? "#222b2b" : c;
    ctx.shadowColor =
      c === "#143439" ? "rgba(0, 0, 0, 0.24)" : "rgba(6, 56, 42, 0.28)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -hgt / 2, width, hgt, rad);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "white";
    ctx.fillText(text, 0, 0.5);
    ctx.restore();
    if (edge != null) S.labels.push({ a, b, width, edge, angle });
  }
  let l = layer(),
    p = l.p,
    cut = S.mode === "split";
  for (let o of [...d.layers.filter((o) => o !== l), l])
    if (o.visible) {
      for (let r of o.others || [])
        path(r, o.color, true, o.opacity / 230, 1.7);
      path(o.p, o.color, o.closed, o.opacity / 100, o === l ? 2.5 : 1.8);
    }
  let parts = cut && S.cut.length === 2 ? split(p, ...S.cut) : null;
  if (parts) path(parts[S.part], "#ffb739", true, 0.36, 2);
  if (S.preview) path(S.preview, "#008d70", true, 0.3, 3);
  if (S.mode !== "cal") {
    for (let o of d.layers) {
      if (o === l || !o.visible) continue;
      ctx.save();
      ctx.globalAlpha = 0.82;
      for (let r of [o.p, ...(o.others || [])]) {
        r.forEach((v, i) => {
          let b = at(r, i + 1),
            n = dist(v, b);
          if (
            o.showLengths !== false &&
            (o.closed || i < r.length - 1) &&
            n * z > 62
          ) {
            label(
              mix(v, b, 0.5),
              length(n),
              "#435954",
              0,
              null,
              edgeAngle(v, b),
            );
          }
          if (!i || dist(v, r[i - 1]) * z > 13) dot(v, o.color, 4);
        });
      }
      ctx.restore();
    }
  }
  if (S.mode === "follow") {
    if (S.cut.length === 2) path(arc(p, ...S.cut), "#f65a18", false, 0, 5);
    for (let t of S.cut) dot(at(p, t), "#d64900", 7);
  } else if (l.visible && S.mode !== "cal") {
    p.forEach((v, i) => {
      let b = at(p, i + 1),
        n = dist(v, b);
      const cutAt = cut ? S.cut.find((t) => Math.floor(t) === i) : undefined;
      const ang = edgeAngle(v, b);
      if (cutAt != null && (l.showLengths !== false || S.cut.length === 1)) {
        const q = at(p, cutAt);
        // Place each partial length along its side of the split point.
        for (const end of [v, b]) {
          let m = mix(q, end, 0.5);
          if (dist(q, end) * z >= 34)
            label(m, length(dist(q, end)), "#006d5d", 0, null, ang);
        }
      } else if (
        l.showLengths !== false &&
        (l.closed || i < p.length - 1) &&
        n * z > 62
      ) {
        let m = mix(v, b, 0.5);
        label(m, length(n), "#143439", 0, cut ? i : null, ang);
      }
      if (!cut && (i === S.active || !i || dist(v, p[i - 1]) * z > 13))
        dot(v, i === S.active ? "#e15924" : l.color, i === S.active ? 8 : 5);
    });
    if (!cut && !l.closed && p.length) label(p[0], "1", l.color, -21);
    if (cut) {
      let points = S.cut.map((t) => at(p, t));
      path(points, "#d74112", false, 0, 3);
      if (l.showLengths !== false && points.length === 2)
        label(
          mix(...points, 0.5),
          length(dist(...points)),
          "#973619",
          0,
          null,
          edgeAngle(points[0], points[1]),
        );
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
  if (S.mode === "geo" && S.geoPts?.length) {
    path(S.geoPts, "#0284c7", false, 0, 2.5);
    S.geoPts.forEach((v, i) => {
      dot(v, "#0284c7", 8);
      label(v, "G" + (i + 1), "#0369a1", -24);
    });
  }
  if (d.satellite && d.geo) {
    dot(d.geo.p1, "#0284c7", 5);
    dot(d.geo.p2, "#0284c7", 5);
  }
  if (d.scale && S.mode !== "cal") {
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
      if (!o.visible || !o.closed || o.showAreas === false || (cut && o !== l))
        continue;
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
      else badge(o.p, o.color);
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
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.translate(x, y);
      ctx.fillStyle = "#f97316";
      ctx.shadowColor = "rgba(249, 115, 22, 0.45)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 3;
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, 7);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.stroke();
      ctx.lineWidth = 2;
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
      topChrome = canvas
        .closest(".workspace")
        ?.querySelector(".top-chrome")
        ?.getBoundingClientRect().bottom,
      cx = a < w / 2 ? w - 60 : 60,
      cy = Math.min(h - 60, (topChrome || 168) + 60);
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
      S.mode === "geo" ||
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
          const l = layer(),
            q = align(world(a));
          const next = l.fixArea ? fixedMove(g.drag, q) : moved(g.drag, q);
          g.blocked = !next;
          if (next) {
            assign(l, next);
            g.changed = true;
          }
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
      const l = layer(),
        next = rings(l);
      assign(l, g.drag.original);
      if (g.changed) {
        if (!l.closed || acceptable(g.drag.original, next))
          change(() => assign(l, next));
        else msg("Move would cross a boundary");
      }
      if (g.blocked) msg("No valid move for the fixed area");
    } else if (!g.pinch && !g.moved) {
      if (g.offset) return;
      let badge = S.areaHits.find(
        (r) => Math.abs(a[0] - r.a) < r.width / 2 && Math.abs(a[1] - r.b) < 12,
      );
      if (badge && g.i < 0) {
        badge.action();
        return;
      }
      let hit = S.labels.find((r) => {
        let dx = a[0] - r.a,
          dy = a[1] - r.b,
          c = Math.cos(-(r.angle || 0)),
          s = Math.sin(-(r.angle || 0));
        let lx = dx * c - dy * s,
          ly = dx * s + dy * c;
        return Math.abs(lx) < r.width / 2 && Math.abs(ly) < 14;
      });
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
