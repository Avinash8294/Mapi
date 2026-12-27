import { withoutVertex, assign } from "./joined";
import React, { useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  S,
  paint,
  save,
  show,
  msg,
  run,
  init,
  open,
  remove,
  reset,
  change,
  layer,
  add,
  undo,
  closePlot,
  unit,
  factor,
  lenSym,
  areaSym,
  length,
  size,
  perimeter,
  moveCut,
  nudge,
  nudgePoint,
  saveSplit,
  choose,
  selectPart,
  colors,
  fresh,
} from "./store";
import { area, dist, split, at, simple } from "./geo";
import { simplifyClosed } from "./vectors";
import { fit, draw, bind } from "./canvas";
import { Icon } from "./icons";
import "./style.css";
const B = ({ children, on, active, disabled, c = "", title }) => (
  <button
    className={c + (active ? " active" : "")}
    disabled={disabled}
    onClick={on}
    title={title}
    aria-label={title}
  >
    {children}
  </button>
);
const uid = () =>
  globalThis.crypto?.randomUUID?.() ??
  Array.from(
    globalThis.crypto?.getRandomValues?.(new Uint8Array(16)) ??
      Array.from({ length: 16 }, () => Math.floor(Math.random() * 256)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
function home() {
  reset();
  S.cv = null;
  S.net = null;
  S.item = null;
  paint();
}
window.goBack = () => {
  if (S.busy) return true;
  if (!S.item) return false;
  if (S.panel) {
    dismiss();
    return true;
  }
  if (S.mode !== "draw") reset();
  else home();
  return true;
};
function dismiss() {
  if (S.panel === "Calibrate" || S.panel === "Check trace") reset();
  else show("");
}
function Library() {
  return (
    <main>
      <header>
        <i>Ｍ</i>
        <strong>Medh</strong>
        <small>● Offline</small>
      </header>
      <section>
        <div className="hero">
          <div className="drawing">
            <svg viewBox="0 0 180 160">
              <path
                d="M-5 41L100 5L159 53L132 144L16 124Z"
                fill="#85e8b233"
                stroke="#b5efba"
                strokeWidth="2"
              />
              <path
                d="M48 23L70 133M60 82L155 66"
                stroke="#b5efba"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
              {[
                [48, 23],
                [100, 5],
                [159, 53],
                [132, 144],
                [16, 124],
                [70, 133],
                [60, 82],
                [155, 66],
              ].map(([x, y]) => (
                <circle key={x} cx={x} cy={y} r="4" fill="#d8ff9a" />
              ))}
            </svg>
          </div>
          <small>FIELD MEASUREMENTS</small>
          <h1>My maps</h1>
          <label className="import">
            ＋ Import map
            <input
              hidden
              type="file"
              accept="application/pdf,image/png,image/jpeg,.pdf,.jpg,.jpeg,.png"
              onChange={(e) => {
                let file = e.target.files[0];
                e.target.value = "";
                if (file)
                  run(() => open({ name: file.name, id: uid() }, 1, file));
              }}
            />
          </label>
        </div>
        <p>PDF · PNG · JPG</p>
        <h3>
          Saved projects <small>{S.list.length}</small>
        </h3>
        {S.list.map((i) => (
          <article key={i.id}>
            <B c="grow file" on={() => run(() => open(i))}>
              <em>{i.name.split(".").pop().toUpperCase()}</em>
              {i.name}
            </B>
            <B on={() => run(() => remove(i))}>Delete</B>
          </article>
        ))}
        {!S.list.length && (
          <aside>
            Import a map, then tap <b>Scale</b> and mark two points a known
            distance apart. Tap corners and return to point 1 to measure area.
          </aside>
        )}
        <p>
          Saved on this phone. Clearing app data or uninstalling removes your
          projects.
        </p>
      </section>
    </main>
  );
}
function stepButton(n, text) {
  let stop = () => {
    clearTimeout(S.delay);
    clearInterval(S.repeat);
  };
  return (
    <button
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        stop();
        nudge(n);
        S.delay = setTimeout(
          () => (S.repeat = setInterval(() => nudge(n), 95)),
          400,
        );
      }}
      onLostPointerCapture={stop}
      onPointerCancel={stop}
      onPointerUp={stop}
    >
      {text}
    </button>
  );
}
function Split() {
  let p = layer().p,
    parts = S.cut.length === 2 && split(p, ...S.cut),
    t = S.cut[S.which] ?? S.cut[0];
  return (
    <>
      <div className="row">
        {parts ? (
          parts.map((poly, i) => (
            <B key={i} active={S.part === i} on={() => choose(i)}>
              {size(poly)}
            </B>
          ))
        ) : (
          <b>Tap boundary for P{S.cut.length + 1}</b>
        )}
        <B on={reset}>Cancel</B>
      </div>
      <div className="row">
        <label>
          <input
            type="checkbox"
            checked={!!S.lock}
            disabled={!parts}
            onChange={(e) => {
              S.lock = e.target.checked;
              if (S.lock) S.target = area(parts[S.part]);
              paint();
            }}
          />
          Fix area
        </label>
        <B disabled={!parts} on={() => show("Set area")}>
          Set area
        </B>
        <B
          on={() => {
            S.edge = Math.floor(t ?? 0);
            show("Side distance");
          }}
        >
          Length
        </B>
        <B c="primary" disabled={!parts} on={saveSplit}>
          Split
        </B>
      </div>
      <div className="row">
        {[0, 1].map((i) => (
          <B
            key={i}
            disabled={i > S.cut.length}
            active={S.which === i}
            on={() => {
              S.which = i;
              paint();
            }}
          >
            P{i + 1}
          </B>
        ))}
        {stepButton(-1, "◀")}
        <select
          value={S.step}
          onChange={(e) => {
            S.step = +e.target.value;
            paint();
          }}
        >
          {[0.01, 0.1, 1, 5].map((v) => (
            <option key={v} value={v}>
              {v} {S.d.lu}
            </option>
          ))}
        </select>
        {stepButton(1, "▶")}
      </div>
      <small>
        {t == null
          ? "Tap a side label for exact distance"
          : "Side " +
            (Math.floor(t) + 1) +
            " · " +
            length(dist(at(p, t), at(p, Math.floor(t)))) +
            " from start · " +
            length(dist(at(p, t), at(p, Math.floor(t) + 1))) +
            " to end"}
      </small>
    </>
  );
}
import { arc } from "./geo";
function Follow() {
  let p = layer().p,
    route = S.cut.length === 2 ? arc(p, ...S.cut) : null;
  return (
    <>
      <b>
        {route
          ? length(perimeter({ p: route }))
          : "Tap boundary point " + (S.cut.length + 1) + " of 2"}
      </b>
      <div className="row">
        <B on={reset}>Cancel</B>
        <B
          disabled={!route}
          on={() => {
            S.cut.reverse();
            paint();
          }}
        >
          Other path
        </B>
        <B
          c="primary"
          disabled={!route}
          on={() =>
            change(() => {
              let d = S.d;
              d.index = d.layers.length;
              d.layers.push({ ...fresh(d.index), p: route });
              reset();
            })
          }
        >
          Save length
        </B>
      </div>
    </>
  );
}
function MovePad({ close }) {
  const hold = (dx, dy) => {
    let stop = () => {
      clearTimeout(S.delay);
      clearInterval(S.repeat);
    };
    return {
      onPointerDown: (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        stop();
        nudgePoint(dx, dy, S.step);
        S.delay = setTimeout(
          () => (S.repeat = setInterval(() => nudgePoint(dx, dy, S.step), 95)),
          380,
        );
      },
      onLostPointerCapture: stop,
      onPointerCancel: stop,
      onPointerUp: stop,
    };
  };
  return (
    <div className="move-pad">
      <div className="move-pad-head">
        <b>Move point {S.active + 1}</b>
        <select
          value={S.step}
          onChange={(e) => {
            S.step = +e.target.value;
            paint();
          }}
        >
          {[0.05, 0.1, 0.5, 1, 5].map((v) => (
            <option key={v} value={v}>
              {v} {S.d.scale ? S.d.lu : "px"}
            </option>
          ))}
        </select>
        <button className="icon-btn pad-close" title="Close" onClick={close}>
          {Icon.close}
        </button>
      </div>
      <div className="dpad">
        <span />
        <button className="dpad-btn" aria-label="Move up" {...hold(0, -1)}>
          ▲
        </button>
        <span />
        <button className="dpad-btn" aria-label="Move left" {...hold(-1, 0)}>
          ◀
        </button>
        <span className="dpad-center" aria-hidden="true">
          {Icon.move}
        </span>
        <button className="dpad-btn" aria-label="Move right" {...hold(1, 0)}>
          ▶
        </button>
        <span />
        <button className="dpad-btn" aria-label="Move down" {...hold(0, 1)}>
          ▼
        </button>
        <span />
      </div>
    </div>
  );
}
function Workspace() {
  let c = useRef(),
    [showPad, setShowPad] = useState(false),
    d = S.d,
    l = layer(),
    p = l.p,
    editable = l.visible && !l.lock;
  useLayoutEffect(() => bind(c.current), []);
  useLayoutEffect(() => {
    draw(c.current);
  });
  let tool = S.mode;
  return (
    <div className="workspace">
      <div className="stage">
        <canvas ref={c} />
      </div>
      <div className="top-chrome">
        <header title={S.item.name}>
          <B c="icon-btn" title="Back" on={window.goBack}>
            {Icon.back}
          </B>
          <div className="head-title">
            <strong>{S.item.name}</strong>
            <span className="head-sub">
              {S.net ? "Vector PDF" : S.count > 1 ? "Page " + S.page : "Map"}
            </span>
          </div>
          <div className="head-metrics">
            <div>
              <small>{l.closed ? "PERIMETER" : "LENGTH"}</small>
              <b>{length(perimeter(l))}</b>
            </div>
            <div>
              <small>AREA</small>
              <b>{l.closed ? size(p) : "—"}</b>
            </div>
          </div>
          {S.count > 1 && (
            <select
              value={S.page}
              onChange={(e) => run(() => open(S.item, +e.target.value))}
            >
              {Array.from({ length: S.count }, (_, i) => (
                <option key={i} value={i + 1}>
                  Pg {i + 1}
                </option>
              ))}
            </select>
          )}
        </header>
        {tool === "draw" && (
          <div className="layer-bar">
            <B
              c="icon-btn layer-open-btn"
              title={"Layers · " + d.layers.length}
              on={() => show("Layers")}
            >
              {Icon.layers}
              <span className="sr-only">Layers · {d.layers.length}</span>
            </B>
            <span className="bar-sep" aria-hidden="true" />
            <div className="layer-chips">
              {d.layers.map((o, i) => (
                <B
                  key={i}
                  c="layer-chip"
                  active={i === d.index}
                  title={o.name}
                  on={() => {
                    d.index = i;
                    S.active = null;
                    save();
                  }}
                >
                  {i + 1}
                </B>
              ))}
              <B c="layer-chip layer-add" title="Add layer" on={add}>
                {Icon.plus}
                <span className="sr-only">＋ Layer</span>
              </B>
            </div>
            <span className="bar-sep" aria-hidden="true" />
            <B
              c="icon-btn layer-del"
              title="Delete layer"
              disabled={l.lock}
              on={() => {
                if (confirm("Delete selected layer?"))
                  change(() => {
                    d.layers.splice(d.index, 1);
                    if (!d.layers.length) d.layers.push(fresh(0));
                    d.index = 0;
                    S.active = null;
                  });
              }}
            >
              {Icon.trash}
              <span className="sr-only">Delete layer</span>
            </B>
            <span className="bar-sep" aria-hidden="true" />
            <B
              c="icon-btn"
              title={l.visible ? "Hide layer" : "Show layer"}
              on={() => {
                l.visible = !l.visible;
                save();
              }}
            >
              {l.visible ? Icon.eye : Icon.eyeOff}
            </B>
            <span className="bar-sep" aria-hidden="true" />
            <B
              c="icon-btn"
              title="Global settings"
              on={() => show("Settings")}
            >
              {Icon.sliders}
            </B>
          </div>
        )}
        {tool === "draw" && (
          <div className="stage-tools">
            <div className="bar">
              <B
                c="icon-btn"
                title="Snap"
                active={d.snap}
                on={() => {
                  d.snap = !d.snap;
                  save();
                }}
              >
                {Icon.magnet}
                <span className="sr-only">Snap</span>
              </B>
              <B
                c="icon-btn"
                title="Trace"
                active={d.trace}
                on={() => {
                  d.trace = !d.trace;
                  save();
                }}
              >
                {Icon.polygon}
                <span className="sr-only">Trace</span>
              </B>
            </div>
            <div className="visibility">
              <B
                c="icon-btn"
                title="Lengths"
                active={d.lengths !== false}
                on={() => {
                  d.lengths = d.lengths === false;
                  save();
                }}
              >
                {Icon.dimension}
                <span className="sr-only">Lengths</span>
              </B>
              <B
                c="icon-btn"
                title="Areas"
                active={d.areas !== false}
                on={() => {
                  d.areas = d.areas === false;
                  save();
                }}
              >
                {Icon.areaBadge}
                <span className="sr-only">Areas</span>
              </B>
            </div>
            <button className="fit icon-btn" title="Fit" aria-label="Fit" on={fit}>
              {Icon.fit}
              <span className="sr-only">Fit</span>
            </button>
          </div>
        )}
        {tool !== "draw" && (
          <div className="stage-tools">
            <div className="visibility">
              <B
                c="icon-btn"
                title="Lengths"
                active={d.lengths !== false}
                on={() => {
                  d.lengths = d.lengths === false;
                  save();
                }}
              >
                {Icon.dimension}
                <span className="sr-only">Lengths</span>
              </B>
              <B
                c="icon-btn"
                title="Areas"
                active={d.areas !== false}
                on={() => {
                  d.areas = d.areas === false;
                  save();
                }}
              >
                {Icon.areaBadge}
                <span className="sr-only">Areas</span>
              </B>
            </div>
            <button className="fit icon-btn" title="Fit" aria-label="Fit" on={fit}>
              {Icon.fit}
              <span className="sr-only">Fit</span>
            </button>
          </div>
        )}
      </div>
      <footer>
        {tool === "follow" ? (
          <div className="sheet-card">
            <Follow />
          </div>
        ) : tool === "split" ? (
          <div className="sheet-card">
            <Split />
          </div>
        ) : tool === "cal" ? (
          <div className="sheet-card">
            <div className="row">
              <b>Tap known point {Math.min(2, S.cal.length + 1)} of 2</b>
              <B on={reset}>Cancel</B>
            </div>
          </div>
        ) : (
          <>
            {l.others?.length > 0 && editable && (
              <label className="fix-pill">
                <input
                  type="checkbox"
                  checked={!!l.fixArea}
                  onChange={(e) => {
                    l.fixArea = e.target.checked;
                    save();
                  }}
                />
                {Icon.lock}
                <span>Fix area</span>
              </label>
            )}
            <small className="hint-line">
              {!editable
                ? "Show and unlock layer to edit"
                : !d.scale
                  ? "Set scale with a known distance"
                  : l.closed
                    ? l.others?.length
                      ? l.fixArea
                        ? l.others.length + 1 + " linked parts · " + size(p)
                        : "Tap a part to select · Split again"
                      : "Drag corners · Tap an edge to add a point"
                    : d.trace && !p.length
                      ? "Tap inside a plot to trace"
                      : p.length >= 3
                        ? "Tap point 1 to close"
                        : "Tap corners · Pinch to zoom"}
            </small>
            {showPad && editable && S.active != null && (
              <MovePad close={() => setShowPad(false)} />
            )}
            <div className="dock">
              <B
                c="icon-btn"
                title="Undo"
                disabled={!S.past.length}
                on={() => undo()}
              >
                {Icon.undo}
                <span className="sr-only">Undo</span>
              </B>
              <span className="dock-sep" aria-hidden="true" />
              <B
                c="icon-btn"
                title="Redo"
                disabled={!S.future.length}
                on={() => undo(true)}
              >
                {Icon.redo}
                <span className="sr-only">Redo</span>
              </B>
              <span className="dock-sep" aria-hidden="true" />
              <B
                c="icon-btn"
                title="Move point"
                active={showPad && editable && S.active != null}
                disabled={!editable || S.active == null}
                on={() => setShowPad((v) => !v)}
              >
                {Icon.move}
                <span className="sr-only">Move point</span>
              </B>
              <span className="dock-sep" aria-hidden="true" />
              <B
                c="icon-btn danger-btn"
                title="Remove point"
                disabled={!editable || S.active == null}
                on={() => {
                  const next = withoutVertex(l, S.active);
                  if (!next)
                    return msg(
                      "Keep split endpoints, junctions and valid outlines",
                    );
                  if (l.fixArea && Math.abs(area(p) - area(next[0])) > 1e-7)
                    return msg("Uncheck Fix area to remove this bend");
                  change(() => {
                    assign(l, next);
                    S.active = null;
                  });
                }}
              >
                {Icon.trash}
                <span className="sr-only">− Point</span>
              </B>
              {/* Along button hidden for now; feature code preserved */}
              {false && l.closed && (
                <>
                  <span className="dock-sep" aria-hidden="true" />
                  <B
                    c="icon-btn"
                    title="Along"
                    disabled={!l.visible}
                    on={() => {
                      reset();
                      S.mode = "follow";
                      paint();
                    }}
                  >
                    {Icon.along}
                    <span className="sr-only">Along</span>
                  </B>
                </>
              )}
              <span className="dock-sep" aria-hidden="true" />
              {l.closed ? (
                <B
                  c="icon-btn primary"
                  title="Split"
                  disabled={!editable}
                  on={() => {
                    if (!d.scale) return msg("Set scale first");
                    reset();
                    S.mode = "split";
                    paint();
                  }}
                >
                  {Icon.split}
                  <span className="sr-only">Split</span>
                </B>
              ) : (
                <B
                  c="icon-btn primary"
                  title="Close"
                  disabled={!editable || p.length < 3}
                  on={closePlot}
                >
                  {Icon.check}
                  <span className="sr-only">Close</span>
                </B>
              )}
            </div>
          </>
        )}
      </footer>
      {S.panel && <Panel />}
    </div>
  );
}
function Layers() {
  let d = S.d,
    l = layer();
  return (
    <>
      {d.layers.map((o, i) => (
        <div className="row" key={i}>
          <B
            active={o.visible}
            on={() => {
              o.visible = !o.visible;
              save();
            }}
          >
            {o.visible ? "On" : "Off"}
          </B>
          <B
            c="grow"
            active={i === d.index}
            on={() => {
              d.index = i;
              S.active = null;
              save();
            }}
          >
            {o.name} ·{" "}
            {o.others?.length
              ? o.others.length + 1 + " parts"
              : o.closed
                ? size(o.p)
                : length(perimeter(o))}
          </B>
          <B
            active={o.lock}
            on={() => {
              o.lock = !o.lock;
              save();
            }}
          >
            {o.lock ? "Locked" : "Lock"}
          </B>
        </div>
      ))}
      {l.others?.length > 0 && (
        <div className="parts">
          {[l.p, ...l.others].map((p, i) => (
            <B
              key={i}
              active={!i}
              on={() => {
                if (i) selectPart(i - 1);
                show("");
              }}
            >
              {size(p)}
            </B>
          ))}
        </div>
      )}
      <h4>Selected layer</h4>
      <input
        value={l.name}
        maxLength={50}
        onChange={(e) => {
          l.name = e.target.value;
          save();
        }}
      />
      <div className="row">
        <input
          type="color"
          value={l.color}
          onChange={(e) => {
            l.color = e.target.value;
            save();
          }}
        />
        Fill
        <input
          type="range"
          value={l.opacity}
          onChange={(e) => {
            l.opacity = +e.target.value;
            save();
          }}
        />
      </div>
      <div className="row">
        <B on={add}>＋ Layer</B>
        <B
          on={() =>
            change(() => {
              d.index = d.layers.length;
              d.layers.push({
                ...structuredClone(l),
                lock: false,
                visible: true,
                name: l.name + " copy",
              });
              reset();
            })
          }
        >
          Duplicate
        </B>
        <B
          disabled={l.lock}
          on={() => {
            if (confirm("Delete selected layer?"))
              change(() => {
                d.layers.splice(d.index, 1);
                if (!d.layers.length) d.layers.push(fresh(0));
                d.index = 0;
                S.active = null;
              });
          }}
        >
          Delete
        </B>
      </div>
      <div className="row">
        <B
          active={d.base}
          on={() => {
            d.base = !d.base;
            save();
          }}
        >
          Original map
        </B>
        <input
          type="range"
          value={d.alpha}
          onChange={(e) => {
            d.alpha = +e.target.value;
            save();
          }}
        />
      </div>
    </>
  );
}
function Panel() {
  const d = S.d,
    l = layer(),
    p = l.p,
    title = S.panel;
  const [edge, setEdge] = useState(S.edge || 0),
    [kind, setKind] = useState("length"),
    [tol, setTol] = useState(S.traceTol);
  const side = title === "Side distance",
    fix = title === "Set area",
    units = title === "Settings";
  function applyTol() {
    S.traceTol = tol;
    localStorage.traceTol = String(tol);
    if (l.visible && !l.lock && l.closed && l.p.length > 3 && !l.others?.length) {
      const next = simplifyClosed(l.p, tol);
      change(() => {
        l.p = next;
        S.active = null;
      });
      msg("Saved · " + next.length + " points");
    } else {
      msg("Trace threshold saved (" + tol.toFixed(1) + " px)");
    }
    show("");
  }
  function submit(e) {
    e.preventDefault();
    let f = new FormData(e.target),
      v = Number(f.get("v"));
    if (!(v > 0 && Number.isFinite(v))) return msg("Enter a positive value");
    if (side) {
      let r = (v * unit()) / dist(p[edge], at(p, edge + 1)) / d.scale;
      if (r > 1.00000001) return msg("Distance exceeds this side");
      moveCut((edge + (f.has("reverse") ? 1 - r : r) + p.length) % p.length);
    } else if (fix) {
      let old = S.cut;
      let prev = [S.lock, S.target];
      S.target = (v * factor()) / d.scale ** 2;
      S.lock = true;
      moveCut(S.cut[S.which]);
      if (S.cut === old) {
        [S.lock, S.target] = prev;
        return;
      }
    } else if (units) {
      let name = f.get("name").trim(),
        sym = (f.get("symbol") || "").trim();
      if (!name || name in S.units[kind]) return msg("Choose a new unit name");
      S.units[kind][name] = v;
      localStorage.units = JSON.stringify(S.units);
      if (!S.unitSymbols) S.unitSymbols = { length: {}, area: {} };
      if (!S.unitSymbols[kind]) S.unitSymbols[kind] = {};
      if (sym) S.unitSymbols[kind][name] = sym;
      localStorage.unitSymbols = JSON.stringify(S.unitSymbols);
      d[kind === "area" ? "au" : "lu"] = name;
      save();
    } else {
      let n = dist(...S.cal);
      if (n < 1) return msg("Choose two different points");
      change(() => {
        d.scale = (v * unit()) / n;
        d.reference = S.cal;
      });
      reset();
    }
    show("");
  }
  return (
    <div className={"shade " + (S.preview ? "preview" : "")} onClick={dismiss}>
      <section onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <h3>{title}</h3>
          <B on={dismiss}>Done</B>
        </div>
        {title === "Layers" ? (
          <Layers />
        ) : S.preview ? (
          <div className="row">
            <B on={reset}>Discard</B>
            <B
              c="primary"
              on={() =>
                change(() => {
                  l.p = S.preview;
                  l.closed = true;
                  reset();
                })
              }
            >
              Use outline
            </B>
          </div>
        ) : (
          <form onSubmit={submit}>
            {units && (
              <>
                <div className="setting-box">
                  <div className="row setting-actions">
                    <B
                      c="setting-btn"
                      active={d.other}
                      on={() => {
                        d.other = !d.other;
                        save();
                      }}
                    >
                      {Icon.layersnap}
                      <span>Layer snap</span>
                    </B>
                    <B
                      c={"setting-btn " + (d.scale ? "" : "warn")}
                      on={() => {
                        reset();
                        S.mode = "cal";
                        paint();
                      }}
                    >
                      {Icon.dimension}
                      <span>Scale</span>
                    </B>
                  </div>
                </div>
                <div className="setting-box">
                  <div className="row">
                    <b>Trace point threshold</b>
                    <span className="badge-val">
                      {tol.toFixed(1)} px
                    </span>
                  </div>
                  <div className="row">
                    <input
                      type="range"
                      min="0"
                      max="15"
                      step="0.5"
                      value={tol}
                      onChange={(e) => setTol(+e.target.value)}
                    />
                  </div>
                  <small>
                    Higher value = fewer points on straight edges when tracing
                    (0 = keep all points).
                  </small>
                  {tol !== S.traceTol && (
                    <button
                      type="button"
                      className="tol-apply"
                      onClick={applyTol}
                    >
                      Save &amp; Apply
                    </button>
                  )}
                </div>
                {[
                  ["length", "lu"],
                  ["area", "au"],
                ].map(([k, key]) => {
                  const symVal =
                    k === "length" ? lenSym(d[key]) : areaSym(d[key]);
                  return (
                    <div key={k} className="unit-row">
                      <label className="row">
                        <span className="unit-label">{k}</span>
                        <select
                          value={d[key]}
                          onChange={(e) => {
                            d[key] = e.target.value;
                            save();
                          }}
                        >
                          {Object.keys(S.units[k]).map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="row unit-sym-row">
                        <small>Symbol</small>
                        <input
                          type="text"
                          className="sym-input"
                          maxLength="8"
                          value={S.unitSymbols?.[k]?.[d[key]] ?? ""}
                          placeholder={symVal}
                          onChange={(e) => {
                            if (!S.unitSymbols)
                              S.unitSymbols = { length: {}, area: {} };
                            if (!S.unitSymbols[k]) S.unitSymbols[k] = {};
                            const val = e.target.value;
                            if (val.trim()) S.unitSymbols[k][d[key]] = val;
                            else delete S.unitSymbols[k][d[key]];
                            localStorage.unitSymbols = JSON.stringify(
                              S.unitSymbols,
                            );
                            paint();
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
                <h4>Add custom unit</h4>
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option>length</option>
                  <option>area</option>
                </select>
                <div className="row custom-unit-row">
                  <input
                    required
                    name="name"
                    maxLength="14"
                    placeholder="Unit name"
                  />
                  <input
                    name="symbol"
                    maxLength="8"
                    placeholder="Symbol (e.g. ft, D)"
                  />
                </div>
              </>
            )}
            {side && (
              <>
                <select value={edge} onChange={(e) => setEdge(+e.target.value)}>
                  {p.map((a, i) => (
                    <option key={i} value={i}>
                      Side {i + 1} · {length(dist(a, at(p, i + 1)))}
                    </option>
                  ))}
                </select>
                <label>
                  <input type="checkbox" name="reverse" /> Measure from end
                </label>
              </>
            )}
            <p>
              {units
                ? "One unit equals " +
                  (kind === "area" ? "(square feet)" : "(feet)")
                : side
                  ? "Distance from corner (" + d.lu + ")"
                  : fix
                    ? "Selected part (" + d.au + ")"
                    : "Known distance (" + d.lu + ")"}
            </p>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              required
              name="v"
              defaultValue={""}
              placeholder="0.00"
            />
            <button className="primary">Apply</button>
          </form>
        )}
      </section>
    </div>
  );
}
function App() {
  let [, refresh] = useState(0);
  S.refresh = () => refresh((x) => x + 1);
  return (
    <>
      {S.item ? <Workspace key={S.key} /> : <Library />}
      {S.busy && <div className="busy">Loading map…</div>}
      {S.msg && <div className="toast">{S.msg}</div>}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
init();
