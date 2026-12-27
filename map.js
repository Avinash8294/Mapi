import { vectors, simplifyClosed } from "./vectors";
import * as pdf from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { project, simple } from "./geo";
pdf.GlobalWorkerOptions.workerSrc = worker;
export async function render(file, page = 1) {
  const cv = document.createElement("canvas"),
    ctx = cv.getContext("2d", { willReadFrequently: true });
  let net = null,
    doc,
    img,
    w,
    h,
    count = 1;
  if (
    file.name.toLowerCase().endsWith(".pdf") ||
    file.type === "application/pdf"
  ) {
    doc = await pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    count = doc.numPages;
    img = await doc.getPage(page);
    ({ width: w, height: h } = img.getViewport({ scale: 1 }));
  } else {
    img = await createImageBitmap(file);
    w = img.width;
    h = img.height;
  }
  const scale = Math.min(
    doc ? 2.5 : 1,
    6000 / Math.max(w, h),
    Math.sqrt(15000000 / (w * h)),
  );
  cv.width = Math.round(w * scale);
  cv.height = Math.round(h * scale);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, cv.width, cv.height);
  if (doc) {
    await img.render({
      canvasContext: ctx,
      viewport: img.getViewport({ scale }),
    }).promise;
    net = await vectors(pdf, doc, img, scale);
    await doc.destroy();
  } else {
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    img.close();
  }
  let probe = document.createElement("canvas");
  probe.width = probe.height = 256;
  let c = probe.getContext("2d");
  c.drawImage(cv, 0, 0, 256, 256);
  if (!c.getImageData(0, 0, 256, 256).data.some((x) => x < 254))
    throw Error("Blank or transparent map. Choose another image.");
  return { cv, count, net };
}
export function snap(cv, [x, y], r) {
  r = Math.ceil(Math.min(48, r));
  let w = r * 2 + 1,
    X = Math.round(x) - r,
    Y = Math.round(y) - r,
    d = cv.getContext("2d").getImageData(X, Y, w, w).data;
  let best = r,
    out = [x, y];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3] || d[i] + d[i + 1] + d[i + 2] > 450) continue;
    let a = X + ((i / 4) % w),
      b = Y + Math.floor(i / 4 / w),
      v = Math.hypot(x - a, y - b);
    if (v < best) {
      best = v;
      out = [a, b];
    }
  }
  return out;
}
function simplify(p) {
  let m = 1.5,
    j = 0;
  for (let i = 1; i < p.length - 1; i++) {
    let d = project(p[0], p.at(-1), p[i]).d;
    if (d > m) {
      j = i;
      m = d;
    }
  }
  return j
    ? [...simplify(p.slice(0, j + 1)).slice(0, -1), ...simplify(p.slice(j))]
    : [p[0], p.at(-1)];
}
// Flood the connected light region, then walk its exterior clockwise, ignoring text holes.
export function trace(cv, [x, y], tol = 1.5) {
  x = Math.floor(x);
  y = Math.floor(y);
  let X = Math.max(0, x - 1024),
    Y = Math.max(0, y - 1024),
    w = Math.min(2048, cv.width - X),
    h = Math.min(2048, cv.height - Y);
  let pixels = cv.getContext("2d").getImageData(X, Y, w, h).data;
  let mask = new Uint8Array(w * h),
    q = new Int32Array(w * h),
    n = 0,
    first = w * h;
  function push(i) {
    if (mask[i]) return;
    mask[i] = 1;
    let j = i * 4;
    if (pixels[j] + pixels[j + 1] + pixels[j + 2] < 510) return;
    if (i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1)
      throw Error("Open or large boundary. Use manual points.");
    mask[i] = 2;
    q[n++] = i;
    first = Math.min(first, i);
  }
  push((y - Y) * w + x - X);
  for (let k = 0; k < n; k++) {
    let i = q[k];
    push(i + 1);
    push(i - 1);
    push(i + w);
    push(i - w);
  }
  if (n < 30) throw Error("Tap clear space inside a plot.");
  let i = first,
    dir = 0,
    path = [],
    next = [1, w, -1, -w],
    right = [0, -1, -w - 1, -w],
    left = [-w, 0, -1, -w - 1];
  do {
    path.push([X + (i % w), Y + Math.floor(i / w)]);
    i += next[dir];
    dir = [1, 0, 3, 2]
      .map((v) => (dir + v) % 4)
      .find((d) => mask[i + right[d]] === 2 && mask[i + left[d]] !== 2);
    if (dir == null || path.length > 40000)
      throw Error("Complex boundary. Use manual points.");
  } while (i !== first);
  let p = simplifyClosed(path, tol);
  if (p.length > 350 || !simple(p))
    throw Error("Unclear outline. Use manual points.");
  return p;
}
