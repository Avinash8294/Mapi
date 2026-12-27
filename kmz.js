import { haversineFt } from "./georef";

async function unzipEntries(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const dec = new TextDecoder("utf-8");

  // Locate End of Central Directory record (EOCD: 0x06054b50).
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw Error("Invalid KMZ file (not a ZIP archive).");

  const count = view.getUint16(eocd + 10, true);
  let cdOffset = view.getUint32(eocd + 16, true);
  const entries = new Map();

  for (let i = 0; i < count; i++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localOffset = view.getUint32(cdOffset + 42, true);
    const name = dec.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const compressed = bytes.subarray(dataStart, dataStart + compSize);

    let data;
    if (method === 0) {
      data = compressed.slice();
    } else if (method === 8) {
      if (typeof DecompressionStream === "undefined") {
        throw Error("Browser does not support DecompressionStream for KMZ.");
      }
      const stream = new Blob([compressed])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      continue;
    }
    entries.set(name.replace(/\\/g, "/"), data);
  }
  return entries;
}

function num(parent, tag) {
  const el = parent.getElementsByTagName(tag)[0];
  if (!el) return NaN;
  return Number(el.textContent.trim());
}

function parseOverlay(kmlText) {
  const xml = new DOMParser().parseFromString(kmlText, "application/xml");
  const overlays = xml.getElementsByTagName("GroundOverlay");
  for (let i = 0; i < overlays.length; i++) {
    const ov = overlays[i];
    const href = ov.getElementsByTagName("href")[0]?.textContent?.trim() || "";

    // 1. Check gx:LatLonQuad (4 corner coordinates: SW SE NE NW in lng,lat)
    const quad =
      ov.getElementsByTagName("gx:LatLonQuad")[0] ||
      ov.getElementsByTagNameNS("*", "LatLonQuad")[0];
    if (quad) {
      const raw = quad.getElementsByTagName("coordinates")[0]?.textContent?.trim();
      if (raw) {
        const pts = raw
          .split(/\s+/)
          .map((tok) => tok.split(",").map(Number))
          .filter((c) => c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]));
        if (pts.length >= 4) {
          // pts[0]=SW, pts[1]=SE, pts[2]=NE, pts[3]=NW -> use NW & SE as p1 & p2
          return {
            href,
            g1: [pts[3][1], pts[3][0]], // NW (top-left)
            g2: [pts[1][1], pts[1][0]], // SE (bottom-right)
          };
        }
      }
    }

    // 2. Check LatLonBox (north, south, east, west, optional rotation in degrees)
    const box = ov.getElementsByTagName("LatLonBox")[0];
    if (box) {
      const north = num(box, "north"),
        south = num(box, "south"),
        east = num(box, "east"),
        west = num(box, "west");
      const rotDeg = num(box, "rotation") || 0;
      if ([north, south, east, west].every(Number.isFinite)) {
        const cLat = (north + south) / 2;
        const cLng = (east + west) / 2;
        const hLat = (north - south) / 2;
        const hLng = (east - west) / 2;
        // KML rotation is counter-clockwise around the center.
        const rad = (rotDeg * Math.PI) / 180;
        const cos = Math.cos(rad),
          sin = Math.sin(rad);
        const k = Math.cos((cLat * Math.PI) / 180) || 1;
        const rotCorner = (dxLng, dyLat) => {
          const x = dxLng * k;
          const y = dyLat;
          const rx = x * cos - y * sin;
          const ry = x * sin + y * cos;
          return [cLat + ry, cLng + rx / k];
        };
        return {
          href,
          g1: rotCorner(-hLng, hLat), // NW (top-left)
          g2: rotCorner(hLng, -hLat), // SE (bottom-right)
        };
      }
    }
  }
  return null;
}

function mimeFor(name) {
  const ext = name.split(".").pop().toLowerCase();
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  return "image/jpeg";
}

export async function parseKmz(file) {
  const buffer = await file.arrayBuffer();
  const entries = await unzipEntries(buffer);

  const kmlEntry = [...entries.entries()].find(([k]) =>
    k.toLowerCase().endsWith(".kml"),
  );
  if (!kmlEntry) throw Error("No KML file found inside KMZ.");

  const kmlText = new TextDecoder("utf-8").decode(kmlEntry[1]);
  const overlay = parseOverlay(kmlText);

  const supported = (k) => /\.(jpe?g|png|pdf)$/i.test(k);
  let targetKey = null;
  if (overlay?.href) {
    const clean = overlay.href.replace(/\\/g, "/").replace(/^\.\//, "");
    targetKey = [...entries.keys()].find(
      (k) => k.toLowerCase() === clean.toLowerCase(),
    );
    if (!targetKey) {
      const base = clean.split("/").pop().toLowerCase();
      targetKey = [...entries.keys()].find(
        (k) => k.split("/").pop().toLowerCase() === base && supported(k),
      );
    }
  }
  if (!targetKey) {
    targetKey = [...entries.keys()].find(supported);
  }
  if (!targetKey) {
    throw Error("No JPG, PNG, or PDF map found inside KMZ.");
  }

  const outName = targetKey.split("/").pop();
  const mapFile = new File([entries.get(targetKey)], outName, {
    type: mimeFor(outName),
  });

  return {
    file: mapFile,
    overlay: overlay?.g1 && overlay?.g2 ? { g1: overlay.g1, g2: overlay.g2 } : null,
  };
}

export function applyKmzGeo(d, cv, overlay) {
  if (!overlay?.g1 || !overlay?.g2 || !cv) return false;
  const p1 = [0, 0];
  const p2 = [cv.width, cv.height];
  d.geo = { p1, g1: overlay.g1, p2, g2: overlay.g2 };
  d.satellite = true;
  const pxDist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  if (!d.scale && pxDist > 1) {
    d.scale = haversineFt(overlay.g1, overlay.g2) / pxDist;
  }
  return true;
}
