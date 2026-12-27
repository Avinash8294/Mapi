import { get, set, keys } from "idb-keyval";
import { buildTransform, mercToLatLng } from "./georef";

function crc32(bytes) {
  let c = -1;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ -1) >>> 0;
}

function zipStore(files) {
  // Pure JS ZIP builder using method 0 (stored) — valid KMZ everywhere.
  const enc = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const { name, data } of files) {
    const nameBytes = enc.encode(name);
    const crc = crc32(data);
    const len = data.length;

    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); // stored
    lv.setUint32(14, crc, true);
    lv.setUint32(18, len, true);
    lv.setUint32(22, len, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    locals.push(lh, data);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, len, true);
    cv.setUint32(24, len, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centrals.push(ch);

    offset += lh.length + len;
  }

  const cdSize = centrals.reduce((s, b) => s + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...locals, ...centrals, eocd], {
    type: "application/vnd.google-earth.kmz",
  });
}

function bytesToBase64(bytes) {
  let out = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(out);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function shareOrDownload(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return "shared";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return "downloaded";
}

export async function exportAllData() {
  const list = (await get("library")) || [];
  const allKeys = await keys();
  const docs = {};
  const files = {};

  for (const item of list) {
    const f = await get(item.id);
    if (f) {
      const buf = new Uint8Array(await f.arrayBuffer());
      files[item.id] = {
        name: f.name || item.name,
        type: f.type || "application/octet-stream",
        data: bytesToBase64(buf),
      };
    }
  }
  for (const k of allKeys) {
    if (typeof k === "string" && k.includes(":")) {
      docs[k] = await get(k);
    }
  }

  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: {
      units: localStorage.units || null,
      unitSymbols: localStorage.unitSymbols || null,
      traceTol: localStorage.traceTol || null,
    },
    library: list,
    docs,
    files,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload)], {
    type: "application/json",
  });
  const backupFile = new File([blob], `bhurekha-backup-${stamp}.json`, {
    type: "application/json",
  });
  return shareOrDownload(backupFile);
}

// Best-effort auto-save to /Download/bhurekha/ with .nomedia when running
// inside Android/Capacitor with the Filesystem plugin installed.
export async function autoSaveToDownloads() {
  const fs = globalThis.Capacitor?.Plugins?.Filesystem;
  if (!fs?.writeFile) return false;
  try {
    const dir = "Download/bhurekha";
    await fs
      .mkdir({ path: dir, directory: "EXTERNAL_STORAGE", recursive: true })
      .catch(() => {});
    // Ensure .nomedia exists so Android Gallery ignores this folder.
    await fs
      .writeFile({
        path: `${dir}/.nomedia`,
        data: "",
        directory: "EXTERNAL_STORAGE",
        encoding: "utf8",
      })
      .catch(() => {});
    const list = (await get("library")) || [];
    const allKeys = await keys();
    const docs = {};
    for (const k of allKeys) {
      if (typeof k === "string" && k.includes(":")) docs[k] = await get(k);
    }
    const payload = JSON.stringify({
      version: 1,
      updatedAt: new Date().toISOString(),
      settings: {
        units: localStorage.units || null,
        unitSymbols: localStorage.unitSymbols || null,
        traceTol: localStorage.traceTol || null,
      },
      library: list,
      docs,
    });
    await fs.writeFile({
      path: `${dir}/bhurekha-data.json`,
      data: payload,
      directory: "EXTERNAL_STORAGE",
      encoding: "utf8",
    });
    return true;
  } catch {
    return false;
  }
}

export async function importAllData(file) {
  const payload = JSON.parse(await file.text());
  if (!payload || !Array.isArray(payload.library)) {
    throw Error("Invalid backup file.");
  }

  if (payload.settings) {
    if (payload.settings.units) localStorage.units = payload.settings.units;
    if (payload.settings.unitSymbols)
      localStorage.unitSymbols = payload.settings.unitSymbols;
    if (payload.settings.traceTol != null)
      localStorage.traceTol = payload.settings.traceTol;
  }

  const existing = (await get("library")) || [];
  const byId = new Map(existing.map((x) => [x.id, x]));
  for (const item of payload.library) {
    byId.set(item.id, item);
  }
  const merged = [...byId.values()];
  await set("library", merged);

  for (const [id, info] of Object.entries(payload.files || {})) {
    const bytes = base64ToBytes(info.data);
    await set(id, new File([bytes], info.name, { type: info.type }));
  }
  for (const [k, doc] of Object.entries(payload.docs || {})) {
    await set(k, doc);
  }

  return merged;
}

export async function shareProjectOriginal(item) {
  const source = await get(item.id);
  if (!source) throw Error("Project file not found.");
  const file =
    source instanceof File && source.name === item.name
      ? source
      : new File([source], item.name, {
          type: source.type || "application/octet-stream",
        });
  return shareOrDownload(file);
}

export async function shareProjectKmz(item) {
  const source = await get(item.id);
  if (!source) throw Error("Project file not found.");
  const d = await get(item.id + ":1");
  if (!d?.geo) {
    throw Error("Open this project and georeference it first to export KMZ.");
  }

  const tf = buildTransform(d.geo);
  if (!tf) throw Error("Invalid georeference data.");

  const rawBytes = new Uint8Array(await source.arrayBuffer());
  const baseName = item.name.replace(/\.[^.]+$/, "");
  const ext = (source.name?.split(".").pop() || item.name.split(".").pop() || "jpg").toLowerCase();
  const assetName = `files/${baseName}.${ext}`;

  // Infer image dimensions from georef or fallback to bounding box.
  let w = 1000,
    h = 1000;
  if (ext !== "pdf" && typeof createImageBitmap !== "undefined") {
    const bmp = await createImageBitmap(source);
    w = bmp.width;
    h = bmp.height;
    bmp.close();
  } else if (d.geo.p2?.[0] > 0 && d.geo.p2?.[1] > 0) {
    w = d.geo.p2[0];
    h = d.geo.p2[1];
  }

  const nw = mercToLatLng(...tf.toMerc([0, 0]));
  const ne = mercToLatLng(...tf.toMerc([w, 0]));
  const se = mercToLatLng(...tf.toMerc([w, h]));
  const sw = mercToLatLng(...tf.toMerc([0, h]));

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
  <GroundOverlay>
    <name>${baseName.replace(/[<>&'"]/g, "")}</name>
    <Icon>
      <href>${assetName}</href>
    </Icon>
    <gx:LatLonQuad>
      <coordinates>
        ${sw[1]},${sw[0]},0 ${se[1]},${se[0]},0 ${ne[1]},${ne[0]},0 ${nw[1]},${nw[0]},0
      </coordinates>
    </gx:LatLonQuad>
  </GroundOverlay>
</kml>`;

  const kmlBytes = new TextEncoder().encode(kml);
  const blob = zipStore([
    { name: "doc.kml", data: kmlBytes },
    { name: assetName, data: rawBytes },
  ]);
  const kmzFile = new File([blob], `${baseName}.kmz`, {
    type: "application/vnd.google-earth.kmz",
  });
  return shareOrDownload(kmzFile);
}
