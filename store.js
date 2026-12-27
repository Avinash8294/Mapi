import { join, startDrag, moved, fixedMove, acceptable, assign } from "./joined";
import { inside } from "./vectors";
import { get, set, del, keys } from "idb-keyval";
import { render, trace, snap } from "./map";
import { autoSaveToDownloads } from "./backup";
import {
  arc,
  at,
  dist,
  area,
  slide,
  solve,
  split,
  nearest,
  simple,
} from "./geo";
export const S = {
  list: [],
  mode: "draw",
  panel: "",
  past: [],
  future: [],
  units: JSON.parse(
    localStorage.units ||
      '{"length":{"ft":1,"m":3.280839895,"Link":0.66},"area":{"Dismil":435.6,"ft²":1,"m²":10.763910417,"Acre":43560}}',
  ),
  unitSymbols: JSON.parse(
    localStorage.unitSymbols || '{"length":{},"area":{}}',
  ),
  traceTol: Number.isFinite(Number(localStorage.traceTol)) && localStorage.traceTol != null
    ? Number(localStorage.traceTol)
    : 1.5,
  cal: [],
  geoPts: [],
  step: 0.1,
};
export const colors = ["#007e70", "#c84d22", "#3659ce", "#8b3cb2", "#b62960"];
export const layer = () => S.d.layers[S.d.index],
  paint = () => S.refresh?.(),
  show = (p) => {
    S.panel = p;
    paint();
  };
export const fresh = (i) => ({
  name: "Layer " + (i + 1),
  p: [],
  color: colors[i % 5],
  opacity: 30,
  visible: true,
});
let timer;
export function msg(t) {
  clearTimeout(timer);
  S.msg = t;
  paint();
  timer = setTimeout(() => {
    S.msg = "";
    paint();
  }, 3000);
}
export async function run(fn) {
  if (S.busy) return;
  S.busy = true;
  paint();
  try {
    await fn();
  } catch (e) {
    msg(e.message);
  } finally {
    S.busy = false;
    paint();
  }
}
export async function init() {
  S.list = (await get("library")) || [];
  paint();
}
export async function open(item, page = 1, file) {
  let source = file || (await get(item.id));
  let { cv, count, net } = await render(source, page);
  if (file) {
    await set(item.id, file);
    S.list = [item, ...S.list];
    await set("library", S.list);
  }
  let key = item.id + ":" + page,
    d = (await get(key)) || {
      layers: [fresh(0)],
      index: 0,
      lu: "ft",
      au: "Dismil",
      snap: !!net,
      other: true,
      trace: false,
      base: true,
      alpha: 100,
    };
  d.layers.forEach(join);
  Object.assign(S, {
    item,
    page,
    count,
    cv,
    net,
    key,
    d,
    past: [],
    future: [],
    mode: "draw",
    part: 0,
    which: 0,
    lock: false,
    panel: "",
    view: null,
    active: null,
    cal: [],
    geoPts: [],
    cut: [],
    preview: null,
  });
  save();
}
export async function renameProject(item, newName) {
  const clean = newName.trim();
  if (!clean) return;
  item.name = clean;
  S.list = S.list.map((x) => (x.id === item.id ? { ...x, name: clean } : x));
  await set("library", S.list);
  paint();
}
export async function remove(item) {
  if (!confirm("Delete this map and all measurements?")) return;
  S.list = S.list.filter((x) => x.id !== item.id);
  await set("library", S.list);
  await del(item.id);

  for (const k of await keys()) if (k.startsWith(item.id + ":")) await del(k);
}
let autoSaveTimer;
export function save() {
  set(S.key, S.d).catch(() => msg("Save failed. Check free space."));
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    autoSaveToDownloads();
  }, 1500);
  paint();
}
export function change(fn) {
  S.past.push(structuredClone(S.d));
  if (S.past.length > 70) S.past.shift();
  S.future = [];
  fn();
  save();
}
export function undo(redo = false) {
  let a = redo ? S.future : S.past,
    b = redo ? S.past : S.future;
  if (!a.length) return;
  b.push(S.d);
  S.d = a.pop();
  reset();
  save();
}
export function reset() {
  Object.assign(S, {
    mode: "draw",
    cal: [],
    geoPts: [],
    cut: [],
    preview: null,
    active: null,
    lock: false,
    part: 0,
    which: 0,
    panel: "",
  });
  paint();
}
export function add() {
  change(() => {
    S.d.index = S.d.layers.length;
    S.d.layers.push(fresh(S.d.index));
    reset();
  });
}
export const unit = () => S.units.length[S.d.lu],
  factor = () => S.units.area[S.d.au],
  lenSym = (u = S.d.lu) => S.unitSymbols?.length?.[u] || u,
  areaSym = (u = S.d.au) => S.unitSymbols?.area?.[u] || u;
export const length = (d) =>
  S.d.scale
    ? ((d * S.d.scale) / unit()).toFixed(2) + " " + lenSym()
    : d.toFixed(1) + " px";
export const size = (p) =>
  S.d.scale
    ? ((area(p) * S.d.scale ** 2) / factor()).toFixed(4) + " " + areaSym()
    : "Set scale";
export const perimeter = (l) =>
  l.p.reduce(
    (sum, a, i) => sum + (i || l.closed ? dist(a, l.p.at(i - 1)) : 0),
    0,
  );
export function align(q) {
  if (S.mode === "cal") return q;
  let d = S.d,
    best = 16 / S.view.z,
    out;
  if (d.other)
    for (let obj of d.layers)
      for (let l of [obj, ...(obj.others || []).map((p) => ({ ...obj, p }))]) {
        if (obj === layer() || !l.visible || !l.p.length) continue;
        for (let v of l.p)
          if (dist(q, v) < best) {
            out = v;
            best = dist(q, v);
          }
        if (!out) {
          let r = nearest(l.p, q, l.closed === true);
          if (r.d < best) {
            best = r.d;
            out = at(l.p, r.t);
          }
        }
      }
  if (d.snap && S.net) {
    const v = S.net.snap(q, best);
    if (v !== q) return v;
  }
  return out || (d.snap && !S.net ? snap(S.cv, q, best) : q);
}
export function valid(q) {
  return q[0] >= 0 && q[1] >= 0 && q[0] < S.cv.width && q[1] < S.cv.height;
}
export function tap(q) {
  let l = layer(),
    p = l.p;
  if (!valid(q)) return msg("Tap inside the map");
  if (S.mode === "cal") {
    S.cal.push(S.net && S.d.snap ? S.net.snap(q, 12 / S.view.z) : q);
    if (S.cal.length === 2) show("Calibrate");
    paint();
    return;
  }
  if (S.mode === "geo") {
    if (!S.geoPts) S.geoPts = [];
    S.geoPts.push(S.net && S.d.snap ? S.net.snap(q, 12 / S.view.z) : q);
    if (S.geoPts.length === 2) show("Georeference");
    paint();
    return;
  }
  if (S.mode === "follow") {
    let r = nearest(p, q);
    if (r.d * S.view.z > 30) return msg("Tap near the outline");
    if (S.cut.length === 2) S.cut = [];
    S.cut.push(r.t);
    if (
      S.cut.length === 2 &&
      perimeter({ p: arc(p, ...S.cut) }) > perimeter(l) / 2
    )
      S.cut.reverse();
    paint();
    return;
  }
  if (
    S.mode === "draw" &&
    l.visible &&
    l.others?.length &&
    nearest(p, q).d * S.view.z > 6
  ) {
    let j = l.others.findIndex((poly) => inside(poly, q));
    if (j >= 0) {
      selectPart(j);
      return;
    }
  }
  if (l.lock || !l.visible) return msg("Unlock and show this layer first");
  if (S.mode === "split") {
    let r = nearest(p, q);
    if (S.cut.length === 2 && r.d * S.view.z > 6) {
      let i = split(p, ...S.cut)?.findIndex((poly) => inside(poly, q));
      if (i >= 0) {
        choose(i);
        return;
      }
    }
    if (r.d * S.view.z > 28) return msg("Tap a boundary");
    moveCut(r.t);
    return;
  }
  let i = corner(q);
  if (i === 0 && !l.closed && p.length >= 3) return closePlot();
  if (i >= 0) {
    S.active = i;
    paint();
    return;
  }
  if (S.d.trace && !p.length) {
    try {
      S.preview = S.net
        ? S.net.trace(q, S.traceTol)
        : trace(S.cv, q, S.traceTol);
      show("Check trace");
    } catch (e) {
      msg(e.message);
    }
    return;
  }
  let v = align(q);
  if (l.closed) {
    let r = nearest(p, q);
    if (r.d * S.view.z > 20)
      return msg("Drag a corner or tap an edge to insert");
    let j = Math.floor(r.t) + 1,
      a = p.slice();
    a.splice(j, 0, at(p, r.t));
    if (simple(a))
      change(() => {
        l.p = a;
        join(l);
        S.active = j;
      });
  } else if (!p.length || dist(v, p.at(-1)) > 1e-5)
    change(() => {
      p.push(v);
      S.active = p.length - 1;
    });
}
export function nudgePoint(dx, dy, stepVal = S.step) {
  let l = layer();
  if (!l.visible || l.lock || S.active == null || !l.p[S.active]) return;
  let d = S.d,
    delta = d.scale ? (stepVal * unit()) / d.scale : stepVal / (S.view?.z || 1);
  let cur = l.p[S.active],
    target = [cur[0] + dx * delta, cur[1] + dy * delta];
  if (!valid(target)) return msg("Edge of map reached");
  let drag = startDrag(l, S.active);
  let next = l.fixArea ? fixedMove(drag, target) : moved(drag, target);
  if (!next)
    return msg(
      l.fixArea ? "No valid move for the fixed area" : "Cannot move point here",
    );
  if (l.closed && !acceptable(drag.original, next))
    return msg("Move would cross a boundary");
  change(() => assign(l, next));
}
export function closePlot() {
  let l = layer();
  if (!simple(l.p)) return msg("Check crossing lines or repeated corners");
  change(() => {
    l.closed = true;
    S.active = null;
  });
}
export function corner(q) {
  let points =
    S.mode === "split" ? S.cut.map((t) => at(layer().p, t)) : layer().p;
  let best = 19 / S.view.z,
    k = -1;
  points.forEach((v, i) => {
    if (dist(v, q) < best) {
      best = dist(v, q);
      k = i;
    }
  });
  return k;
}
export function moveCut(t, index = S.which) {
  let a = S.cut.slice(),
    p = layer().p;
  a[index] = t;
  if (S.lock) {
    let target = S.part ? area(p) - S.target : S.target;
    let other = solve(p, t, index ? area(p) - target : target, a[1 - index]);
    if (other == null) return msg("No straight cut here for that area");
    a[1 - index] = other;
  }
  if (a.length === 2 && !split(p, ...a))
    return msg("Choose a cut inside the plot");
  S.cut = a;
  S.which = a.length === 1 ? 1 : index;
  paint();
}
export function nudge(direction) {
  if (S.cut[S.which] == null) return;
  moveCut(
    slide(layer().p, S.cut[S.which], (direction * S.step * unit()) / S.d.scale),
  );
}
export function selectPart(j) {
  let l = layer();
  l.fixArea = false;
  [l.p, l.others[j]] = [l.others[j], l.p];
  S.active = null;
  save();
}
export function choose(i) {
  if (S.part !== i) {
    S.part = i;
    S.lock = false;
  }
  paint();
}
export function saveSplit() {
  let l = layer(),
    parts = split(l.p, ...S.cut);
  if (!parts) return;
  change(() => {
    l.p = parts[S.part];
    l.others = [...(l.others || []), parts[1 - S.part]];
    join(l);
    l.fixArea = !!S.lock;
    reset();
  });
}
