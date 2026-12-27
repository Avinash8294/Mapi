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
  length,
  size,
  perimeter,
  moveCut,
  nudge,
  saveSplit,
  choose,
  selectPart,
  colors,
  fresh,
} from "./store";
import { area, dist, split, at, simple } from "./geo";
import { fit, draw, bind } from "./canvas";
import "./style.css";
const B = ({ children, on, active, disabled, c = "" }) => (
  <button
    className={c + (active ? " active" : "")}
    disabled={disabled}
    onClick={on}
  >
    {children}
  </button>
);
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
                  run(() =>
                    open({ name: file.name, id: crypto.randomUUID() }, 1, file),
                  );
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
function Workspace() {
  let c = useRef(),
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
      <header>
        <B on={window.goBack}>‹</B>
        <strong>{S.item.name}</strong>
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
        <B disabled={tool !== "draw"} on={() => show("Settings")}>
          Units
        </B>
      </header>
      {tool === "draw" && (
        <div className="bar">
          <B
            active={d.snap}
            on={() => {
              d.snap = !d.snap;
              save();
            }}
          >
            Snap
          </B>
          <B
            active={d.trace}
            on={() => {
              d.trace = !d.trace;
              save();
            }}
          >
            Trace
          </B>
          <B
            active={d.other}
            on={() => {
              d.other = !d.other;
              save();
            }}
          >
            Layer snap
          </B>
          <B
            c={d.scale ? "" : "warn"}
            on={() => {
              reset();
              S.mode = "cal";
              paint();
            }}
          >
            Scale
          </B>
        </div>
      )}
      <div className="stage">
        <canvas ref={c} />
        <div className="visibility">
          <B
            active={d.lengths !== false}
            on={() => {
              d.lengths = d.lengths === false;
              save();
            }}
          >
            Lengths
          </B>
          <B
            active={d.areas !== false}
            on={() => {
              d.areas = d.areas === false;
              save();
            }}
          >
            Areas
          </B>
        </div>
        {S.net && <span className="vector">Vector PDF</span>}
        <button className="fit" on={fit}>
          ⛶ Fit
        </button>
      </div>
      <footer>
        {tool === "follow" ? (
          <Follow />
        ) : tool === "split" ? (
          <Split />
        ) : tool === "cal" ? (
          <div className="row">
            <b>Tap known point {Math.min(2, S.cal.length + 1)} of 2</b>
            <B on={reset}>Cancel</B>
          </div>
        ) : (
          <>
            <div className="row">
              <strong style={{ color: l.color }}>{l.name}</strong>
              <B on={() => show("Layers")}>Layers · {d.layers.length}</B>
              <B c="primary" on={add}>
                ＋ Layer
              </B>
            </div>
            <div className="metrics">
              <div>
                <small>{l.closed ? "PERIMETER" : "LENGTH"}</small>
                <b>{length(perimeter(l))}</b>
              </div>
              <div>
                <small>AREA</small>
                <b>{l.closed ? size(p) : "—"}</b>
              </div>
            </div>
            {l.others?.length > 0 && editable && (
              <div className="row">
                <label>
                  <input
                    type="checkbox"
                    checked={!!l.fixArea}
                    onChange={(e) => {
                      l.fixArea = e.target.checked;
                      save();
                    }}
                  />{" "}
                  Fix area
                </label>
                <small>
                  {l.others.length + 1} linked parts ·{" "}
                  {l.fixArea ? size(p) : "Drag a shared point"}
                </small>
              </div>
            )}
            <small>
              {!editable
                ? "Show and unlock layer to edit"
                : !d.scale
                  ? "Set scale with a known distance"
                  : l.closed
                    ? l.others?.length
                      ? "Tap a part to select · Split again"
                      : "Drag corners · Tap an edge to add a point"
                    : d.trace && !p.length
                      ? "Tap inside a plot to trace"
                      : p.length >= 3
                        ? "Tap point 1 to close"
                        : "Tap corners · Pinch to zoom"}
            </small>
            <div className="row">
              <B disabled={!S.past.length} on={() => undo()}>
                Undo
              </B>
              <B disabled={!S.future.length} on={() => undo(true)}>
                Redo
              </B>
              <B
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
                − Point
              </B>
              {l.closed && (
                <B
                  disabled={!l.visible}
                  on={() => {
                    reset();
                    S.mode = "follow";
                    paint();
                  }}
                >
                  Along
                </B>
              )}
              {l.closed ? (
                <B
                  disabled={!editable}
                  c="primary"
                  on={() => {
                    if (!d.scale) return msg("Set scale first");
                    reset();
                    S.mode = "split";
                    paint();
                  }}
                >
                  Split
                </B>
              ) : (
                <B
                  disabled={!editable || p.length < 3}
                  c="primary"
                  on={closePlot}
                >
                  Close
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
    [kind, setKind] = useState("length");
  const side = title === "Side distance",
    fix = title === "Set area",
    units = title === "Settings";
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
      let name = f.get("name").trim();
      if (!name || name in S.units[kind]) return msg("Choose a new unit name");
      S.units[kind][name] = v;
      localStorage.units = JSON.stringify(S.units);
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
                {[
                  ["length", "lu"],
                  ["area", "au"],
                ].map(([k, key]) => (
                  <label key={k} className="row">
                    {k}
                    <select
                      value={d[key]}
                      onChange={(e) => {
                        d[key] = e.target.value;
                        save();
                      }}
                    >
                      {Object.keys(S.units[k]).map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <h4>Add custom unit</h4>
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option>length</option>
                  <option>area</option>
                </select>
                <input
                  required
                  name="name"
                  maxLength="14"
                  placeholder="Unit name"
                />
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
