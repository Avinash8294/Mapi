const R_EARTH_FT = 20925524.9;
const DEG = Math.PI / 180;
const TILE_SIZE = 256;
const TILE_URLS = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile",
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile",
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile",
];

export function latLngToMerc(lat, lng) {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = (lng + 180) / 360;
  const s = Math.sin(clamped * DEG);
  const y = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
  return [x, y];
}

export function mercToLatLng(mx, my) {
  const lng = mx * 360 - 180;
  const n = Math.PI - 2 * Math.PI * my;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return [lat, lng];
}

export function haversineFt([lat1, lng1], [lat2, lng2]) {
  const dLat = (lat2 - lat1) * DEG;
  const dLng = (lng2 - lng1) * DEG;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH_FT * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function buildTransform(geo) {
  if (!geo?.p1 || !geo?.p2 || !geo?.g1 || !geo?.g2) return null;
  const m1 = latLngToMerc(geo.g1[0], geo.g1[1]);
  const m2 = latLngToMerc(geo.g2[0], geo.g2[1]);
  const dpx = geo.p2[0] - geo.p1[0];
  const dpy = geo.p2[1] - geo.p1[1];
  const dpLen = Math.hypot(dpx, dpy);
  const dmx = m2[0] - m1[0];
  const dmy = m2[1] - m1[1];
  const dmLen = Math.hypot(dmx, dmy);
  if (dpLen < 1e-6 || dmLen < 1e-12) return null;
  const s = dmLen / dpLen;
  const rot = Math.atan2(dmy, dmx) - Math.atan2(dpy, dpx);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const p1 = geo.p1;
  return {
    s,
    rot,
    cos,
    sin,
    toMerc([px, py]) {
      const dx = (px - p1[0]) * s;
      const dy = (py - p1[1]) * s;
      return [m1[0] + dx * cos - dy * sin, m1[1] + dx * sin + dy * cos];
    },
    toPdf([mx, my]) {
      const dx = mx - m1[0];
      const dy = my - m1[1];
      return [
        p1[0] + (dx * cos + dy * sin) / s,
        p1[1] + (-dx * sin + dy * cos) / s,
      ];
    },
  };
}

const tileCache = new Map();

function getTile(layerIdx, z, x, y, onLoad) {
  const n = 1 << z;
  const wx = ((x % n) + n) % n;
  if (y < 0 || y >= n) return null;
  const key = `${layerIdx}/${z}/${y}/${wx}`;
  const existing = tileCache.get(key);
  if (existing) return existing.ok ? existing.img : null;
  const entry = { img: new Image(), ok: false };
  entry.img.crossOrigin = "anonymous";
  entry.img.onload = () => {
    entry.ok = true;
    onLoad?.();
  };
  entry.img.onerror = () => {
    entry.ok = false;
  };
  entry.img.src = `${TILE_URLS[layerIdx]}/${z}/${y}/${wx}`;
  tileCache.set(key, entry);
  // Cap cache size to keep memory light on mobile.
  if (tileCache.size > 480) {
    const first = tileCache.keys().next().value;
    tileCache.delete(first);
  }
  return null;
}

export function drawSatellite(ctx, view, w, h, geo, onLoad) {
  const tf = buildTransform(geo);
  if (!tf) return false;
  const toWorld = ([sx, sy]) => [(sx - view.x) / view.z, (sy - view.y) / view.z];
  const corners = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ].map((sc) => tf.toMerc(toWorld(sc)));
  const minX = Math.min(...corners.map((c) => c[0]));
  const maxX = Math.max(...corners.map((c) => c[0]));
  const minY = Math.min(...corners.map((c) => c[1]));
  const maxY = Math.max(...corners.map((c) => c[1]));

  // Desired Mercator scale: pixels per Mercator unit.
  const mercPerScreenPx = tf.s / view.z;
  const idealZ = Math.log2(1 / (mercPerScreenPx * TILE_SIZE));
  const z = Math.max(1, Math.min(19, Math.round(idealZ)));
  const n = 1 << z;

  const tx0 = Math.floor(minX * n);
  const tx1 = Math.floor(maxX * n);
  const ty0 = Math.max(0, Math.floor(minY * n));
  const ty1 = Math.min(n - 1, Math.floor(maxY * n));

  // Guard against extreme zoom-out drawing thousands of tiles.
  if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 120) return false;

  const toScreen = ([mx, my]) => {
    const [px, py] = tf.toPdf([mx, my]);
    return [view.x + px * view.z, view.y + py * view.z];
  };

  for (let layerIdx = 0; layerIdx < TILE_URLS.length; layerIdx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const img = getTile(layerIdx, z, tx, ty, onLoad);
        if (!img) continue;
        const a = toScreen([tx / n, ty / n]);
        const b = toScreen([(tx + 1) / n, ty / n]);
        const c = toScreen([tx / n, (ty + 1) / n]);
        ctx.save();
        // Slight overlap eliminates sub-pixel seams on rotated tiles.
        const k = layerIdx === 0 ? 1.004 : 1;
        ctx.transform(
          ((b[0] - a[0]) / TILE_SIZE) * k,
          ((b[1] - a[1]) / TILE_SIZE) * k,
          ((c[0] - a[0]) / TILE_SIZE) * k,
          ((c[1] - a[1]) / TILE_SIZE) * k,
          a[0],
          a[1],
        );
        ctx.drawImage(img, 0, 0, TILE_SIZE, TILE_SIZE);
        ctx.restore();
      }
    }
  }
  return true;
}
