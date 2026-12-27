import React, { useLayoutEffect, useRef } from "react";
import {
  S,
  layer,
  reset,
  paint,
  show,
  add,
  save,
  change,
  undo,
  msg,
} from "./store";
import { assign, withoutVertex } from "./joined";
const icons = {
  back: "M15 5L8 12l7 7",
  fitMap:
    "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  measure: "M3 16 16 3 21 8 8 21ZM13 6l3 3m-6 0 2 2m-5 1 3 3m-6 0 2 2",
  area: "M3 19 7 5 19 3 21 17ZM5 17l12-12M10 18l10-10M15 18l5-5",
  along:
    "M5 17V7h14v10M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M9 4l3 3-3 3",
  split: "M3 5h18v14H3ZM14 3 10 21",
  cancel: "M6 6l12 12M6 18 18 6",
  done: "M4 12l5 5L20 6",
  close:
    "M5 17 9 7m3-2 7 11M7 19h10M7 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  target: "M3 3h18v18H3ZM7 12h10m-5-5v10",
  lock: "M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  unlock: "M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0m-4 7v3",
  swap: "M3 7h17l-4-4M21 17H4l4 4",
  copy: "M9 9h12v12H9ZM5 15H3V3h12v2",
  save: "M4 3h13l4 4v14H4ZM8 3v6h8V3M8 21v-7h9v7",

  gear: "M10 2h4l.6 2.6 2 .9 2.4-1.2 2.4 3.5-2 2 .3 2.2-.3 2.2 2 2-2.4 3.5-2.4-1.2-2 .9L14 22h-4l-.6-2.6-2-.9L5 19.7l-2.4-3.5 2-2L4.3 12l.3-2.2-2-2L5 4.3l2.4 1.2 2-.9Z M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  off: "M3 3l18 18M9 5.6Q16 3 22 12l-3 3.5M5 8l-3 4q6 10 15 5M10 10a3 3 0 0 0 4 4",
  adjust:
    "M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  add: "M5 12h14M12 5v14",
  undo: "M9 5 3 11l6 6M4 11h11q6 0 6 8",
  redo: "M15 5l6 6-6 6m5-6H9q-6 0-6 8",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
};
export function Icon({ type, name, on, disabled, active, c = "" }) {
  const timer = useRef(),
    held = useRef(false);
  useLayoutEffect(() => () => clearTimeout(timer.current), []);
  function stop() {
    clearTimeout(timer.current);
  }
  function hint(e) {
    const { x, y, width, height } = e.currentTarget.getBoundingClientRect();
    const tip = document.getElementById("hint");
    if (!tip) return;
    tip.textContent = name;
    tip.style.left =
      Math.max(82, Math.min(innerWidth - 82, x + width / 2)) + "px";
    tip.style.top = (y < 58 ? y + height + 6 : y - 38) + "px";
    tip.hidden = false;
    clearTimeout(S.hideHint);
    S.hideHint = setTimeout(() => (tip.hidden = true), 1450);
  }
  function hide() {
    const tip = document.getElementById("hint");
    if (tip) tip.hidden = true;
  }

  return (
    <button
      aria-label={name}
      aria-pressed={active}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") hint(e);
      }}
      onPointerDown={(e) => {
        held.current = false;
        stop();
        if (e.pointerType !== "mouse") {
          const currentTarget = e.currentTarget;
          timer.current = setTimeout(() => {
            held.current = true;
            hint({ currentTarget });
          }, 450);
        }
      }}
      onPointerCancel={stop}
      onPointerLeave={(e) => {
        stop();
        if (e.pointerType === "mouse") hide();
      }}
      onPointerUp={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (held.current && e.detail) {
          held.current = false;
          return;
        }
        hide();
        on?.(e);
      }}
      className={"icon " + type + " " + c}
      disabled={disabled}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d={icons[type]} />
      </svg>
    </button>
  );
}
function select(i) {
  S.d.index = i;
  reset();
  save();
}
export function toggleLayer() {
  let l = layer();
  l.visible = !l.visible;
  S.active = null;
  S.selected = false;
  save();
}
export function LayerStrip() {
  const ref = useRef(),
    d = S.d,
    l = layer();
  useLayoutEffect(() => {
    ref.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [d.index, d.layers.length]);
  return (
    <nav className="strip" aria-label="Layers">
      <div className="squares">
        {d.layers.map((o, i) => (
          <button
            key={i}
            ref={d.index === i ? ref : null}
            className={"square" + (!o.visible ? " muted" : "")}
            aria-pressed={d.index === i}
            aria-label={"Layer " + (i + 1)}
            title={o.name}
            style={{ "--ink": o.color }}
            onClick={() => select(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <Icon type="add" name="Add layer" on={add} />
      <div className="fixed">
        <Icon
          type={l.visible ? "eye" : "off"}
          name={l.visible ? "Hide current layer" : "Show current layer"}
          on={toggleLayer}
        />
        <Icon type="adjust" name="Layer settings" on={() => show("Layers")} />
      </div>
    </nav>
  );
}
function removePoint() {
  const l = layer();
  if (!l.visible || l.lock || S.active == null) return;
  const next = withoutVertex(l, S.active);
  if (!next) return msg("Keep split endpoints, junctions and valid outlines");
  change(() => {
    assign(l, next);
    S.active = null;
  });
}
export function History() {
  const l = layer();
  return (
    <div className="history">
      <Icon
        name="Undo"
        type="undo"
        disabled={!S.past.length}
        on={() => undo()}
      />
      <Icon
        name="Redo"
        type="redo"
        disabled={!S.future.length}
        on={() => undo(true)}
      />
      {S.active != null && l.visible && !l.lock && (
        <Icon type="trash" name="Delete point" on={removePoint} />
      )}
    </div>
  );
}
export function Preferences() {
  let d = S.d;
  return (
    <div className="preferences">
      {["snap", "trace", "other"].map((key, i) => (
        <button
          key={key}
          role="switch"
          aria-checked={!!d[key]}
          onClick={() => {
            d[key] = !d[key];
            save();
          }}
        >
          <span>{["Snap", "Trace", "Layer snap"][i]}</span>
          <span className="switch" />
        </button>
      ))}
      <button
        onClick={() => {
          reset();
          S.mode = "cal";
          paint();
        }}
      >
        <span>Scale</span>
        <small>{d.scale ? "Recalibrate" : "Set distance"} ›</small>
      </button>
      <button onClick={() => show("Units")}>
        <span>Units</span>
        <small>
          {d.lu} · {d.au} ›
        </small>
      </button>
    </div>
  );
}
