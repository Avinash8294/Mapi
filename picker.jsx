import React, { useEffect, useRef, useState } from "react";
import { latLngToMerc, mercToLatLng } from "./georef";

const TILE_SIZE = 256;
const TILE_URLS = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile",
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile",
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile",
];
const cache = new Map();

function getTile(layerIdx, z, x, y, onLoad) {
  const n = 1 << z;
  const wx = ((x % n) + n) % n;
  if (y < 0 || y >= n) return null;
  const key = `${layerIdx}/${z}/${y}/${wx}`;
  const hit = cache.get(key);
  if (hit) return hit.ok ? hit.img : null;
  const entry = { img: new Image(), ok: false };
  entry.img.crossOrigin = "anonymous";
  entry.img.onload = () => {
    entry.ok = true;
    onLoad?.();
  };
  entry.img.src = `${TILE_URLS[layerIdx]}/${z}/${y}/${wx}`;
  cache.set(key, entry);
  if (cache.size > 480) cache.delete(cache.keys().next().value);
  return null;
}

export default function SatellitePicker({
  label,
  initial,
  onPick,
  onCancel,
}) {
  const [center, setCenter] = useState(initial || [25.56, 84.66]);
  const [zoom, setZoom] = useState(initial ? 18 : 13);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState("");
  const canvasRef = useRef(null);
  const stateRef = useRef({ center, zoom });
  stateRef.current = { center, zoom };

  function paintMap() {
    const cv = canvasRef.current;
    if (!cv) return;
    const w = cv.clientWidth,
      h = cv.clientHeight;
    if (!w || !h) return;
    const r = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== w * r || cv.height !== h * r) {
      cv.width = w * r;
      cv.height = h * r;
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(r, 0, 0, r, 0, 0);
    ctx.fillStyle = "#162622";
    ctx.fillRect(0, 0, w, h);

    const { center: c, zoom: z } = stateRef.current;
    const n = 1 << z;
    const worldPx = n * TILE_SIZE;
    const [mx, my] = latLngToMerc(c[0], c[1]);
    const cx = mx * worldPx;
    const cy = my * worldPx;

    const tx0 = Math.floor((cx - w / 2) / TILE_SIZE);
    const tx1 = Math.floor((cx + w / 2) / TILE_SIZE);
    const ty0 = Math.max(0, Math.floor((cy - h / 2) / TILE_SIZE));
    const ty1 = Math.min(n - 1, Math.floor((cy + h / 2) / TILE_SIZE));

    for (let layerIdx = 0; layerIdx < TILE_URLS.length; layerIdx++) {
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const img = getTile(layerIdx, z, tx, ty, paintMap);
          if (!img) continue;
          ctx.drawImage(
            img,
            tx * TILE_SIZE - (cx - w / 2),
            ty * TILE_SIZE - (cy - h / 2),
            TILE_SIZE + (layerIdx === 0 ? 0.5 : 0),
            TILE_SIZE + (layerIdx === 0 ? 0.5 : 0),
          );
        }
      }
    }
  }

  useEffect(() => {
    paintMap();
  }, [center, zoom]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ro = new ResizeObserver(paintMap);
    ro.observe(cv);

    const pointers = new Map();
    let drag = null;
    const pos = (e) => {
      const rect = cv.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    const onDown = (e) => {
      cv.setPointerCapture(e.pointerId);
      const p = pos(e);
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) {
        const [a, b] = pointers.values();
        drag = {
          pinch: true,
          dist: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
          zoom: stateRef.current.zoom,
        };
      } else {
        const [mx, my] = latLngToMerc(...stateRef.current.center);
        drag = { p, mx, my, zoom: stateRef.current.zoom };
      }
    };
    const onMove = (e) => {
      if (!drag || !pointers.has(e.pointerId)) return;
      const p = pos(e);
      pointers.set(e.pointerId, p);
      if (drag.pinch) {
        const [a, b] = pointers.values();
        if (!b) return;
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const nextZ = Math.max(
          2,
          Math.min(19, Math.round(drag.zoom + Math.log2(d / drag.dist))),
        );
        if (nextZ !== stateRef.current.zoom) setZoom(nextZ);
      } else {
        const worldPx = (1 << drag.zoom) * TILE_SIZE;
        const dx = p[0] - drag.p[0];
        const dy = p[1] - drag.p[1];
        const [lat, lng] = mercToLatLng(
          drag.mx - dx / worldPx,
          Math.max(0.001, Math.min(0.999, drag.my - dy / worldPx)),
        );
        setCenter([lat, lng]);
      }
    };
    const onUp = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) drag = null;
    };
    const onWheel = (e) => {
      e.preventDefault();
      setZoom((z) =>
        Math.max(2, Math.min(19, z + (e.deltaY < 0 ? 1 : -1))),
      );
    };
    cv.addEventListener("pointerdown", onDown);
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("pointercancel", onUp);
    cv.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      ro.disconnect();
      cv.removeEventListener("pointerdown", onDown);
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("pointerup", onUp);
      cv.removeEventListener("pointercancel", onUp);
      cv.removeEventListener("wheel", onWheel);
    };
  }, []);

  async function doSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    // Direct "lat, lng" paste support.
    const m = q.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (m) {
      const lat = Number(m[1]),
        lng = Number(m[2]);
      if (lat >= -85 && lat <= 85 && lng >= -180 && lng <= 180) {
        setCenter([lat, lng]);
        setZoom(18);
        setResults([]);
        setStatus("");
        return;
      }
    }
    setSearching(true);
    setStatus("");
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
      );
      const data = await res.json();
      setResults(data);
      if (!data.length) setStatus("No location found");
    } catch {
      setStatus("Search failed. Check internet connection.");
    } finally {
      setSearching(false);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) return setStatus("GPS not available");
    setStatus("Getting location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter([pos.coords.latitude, pos.coords.longitude]);
        setZoom(18);
        setResults([]);
        setStatus("");
      },
      () => setStatus("Location permission denied"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="sat-picker">
      <div className="sat-top">
        <div className="sat-head">
          <b>Pinpoint {label}</b>
          <button type="button" className="sat-cancel" onClick={onCancel}>
            Cancel
          </button>
        </div>
        <form className="sat-search" onSubmit={doSearch}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search village, city or lat, lng…"
          />
          <button type="submit" disabled={searching}>
            {searching ? "…" : "Go"}
          </button>
          <button
            type="button"
            className="sat-gps"
            title="Use my GPS location"
            onClick={locateMe}
          >
            ◎
          </button>
        </form>
        {status && <div className="sat-status">{status}</div>}
        {results.length > 0 && (
          <div className="sat-results">
            {results.map((r) => (
              <button
                key={r.place_id}
                type="button"
                onClick={() => {
                  setCenter([Number(r.lat), Number(r.lon)]);
                  setZoom(17);
                  setResults([]);
                  setStatus("");
                }}
              >
                {r.display_name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="sat-map-wrap">
        <canvas ref={canvasRef} className="sat-canvas" />
        <div className="sat-crosshair" aria-hidden="true">
          <span />
        </div>
        <div className="sat-zoom">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(19, z + 1))}
          >
            ＋
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(2, z - 1))}
          >
            −
          </button>
        </div>
      </div>

      <div className="sat-bottom">
        <small>
          {center[0].toFixed(6)}, {center[1].toFixed(6)} · z{zoom}
        </small>
        <button
          type="button"
          className="primary sat-confirm"
          onClick={() => onPick(center)}
        >
          Set {label}
        </button>
      </div>
    </div>
  );
}
