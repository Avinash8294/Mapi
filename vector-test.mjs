import * as pdf from "pdfjs-dist/legacy/build/pdf.mjs";
import { vectors, center } from "./vectors.js";
import { dist, area, mix } from "./geo.js";
import fs from "node:fs";
import assert from "node:assert/strict";
for (let path of process.argv.slice(2)) {
  const doc = await pdf.getDocument({
      data: new Uint8Array(fs.readFileSync(path)),
    }).promise,
    page = await doc.getPage(1);
  const net = await vectors(pdf, doc, page, 150 / 72);
  console.log(path, net?.segments.length, net?.faces.length);
  assert(net.faces.length > 100);
  let [a, b] = net.segments.find(([a, b]) => dist(a, b) > 50);
  let mid = mix(a, b, 0.5);
  assert(dist(net.snap(mid, 0.1), mid) < 1e-6);
  if (path.includes("Basantpur-1"))
    for (let [x, y] of [
      [349, 300],
      [318, 180],
      [430, 210],
    ]) {
      let p = net.trace([950 + x, 670 + y]);
      console.log(p.length, area(p), center(p));
      assert(area(p) > 5000 && area(p) < 30000);
    }
  await doc.destroy();
}
