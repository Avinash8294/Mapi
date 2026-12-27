import assert from "node:assert/strict";
import {
  join,
  shared,
  withoutVertex,
  fixedMove,
  startDrag,
  moved,
  assign,
  acceptable,
  rings,
} from "./joined.js";
import { area, split } from "./geo.js";
const rect = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];
let [a, b] = split(rect, 0.4, 2.6);
let l = { p: a, others: [b] };
const total = () => rings(l).reduce((sum, p) => sum + area(p), 0);
join(l);
assert(shared(l, 0));
function move(q) {
  let drag = startDrag(l, 0),
    next = moved(drag, q);
  assert(acceptable(drag.original, next));
  assign(l, next);
}
move([60, 19]);
assert.deepEqual(l.p[0], [60, 0]);
assert.equal(total(), 10000);
assert.strictEqual(l.p[0], l.others[0].at(-1));
let [c, d] = split(l.p, 1.5, 3.5);
l.p = c;
l.others.push(d);
l = JSON.parse(JSON.stringify(l));
join(l);
let i = l.p.findIndex((q) => q[0] === 50 && q[1] === 50);
assert(i >= 0);
assert(rings(l).every((r) => r.includes(l.p[i])));
const drag = startDrag(l, i),
  next = moved(drag, [53, 60]);
assert(acceptable(drag.original, next));
assign(l, next);
assert.equal(total(), 10000);
assert(rings(l).every((r) => r.includes(l.p[i])));
const bad = startDrag(
  l,
  l.p.findIndex((q) => q[0] === 100 && q[1] === 100),
);
assert(!acceptable(bad.original, moved(bad, [-40, -40])));
console.log(
  "Joined edges, three-way junctions, conserved area, reload and crossing checks passed",
);

// A bend on the common line can be removed from either linked parcel.
assert.equal(withoutVertex(l, i), null); // three-way junction
for (const reverse of [false, true]) {
  const pair = [
    [
      [0, 0],
      [10, 0],
      [10, 5],
      [4, 6],
      [0, 5],
    ],
    [
      [0, 5],
      [4, 6],
      [10, 5],
      [10, 10],
      [0, 10],
    ],
  ];
  if (reverse) pair.reverse();
  const layer = { closed: true, p: pair[0], others: [pair[1]] };
  join(layer);
  const original = structuredClone(layer);
  const index = layer.p.findIndex(([x]) => x === 4);
  const endpoint = layer.p.findIndex(([x, y]) => x === 10 && y === 5);
  assert.equal(withoutVertex(layer, endpoint), null);
  const after = withoutVertex(layer, index);
  assert.deepEqual(layer, original);
  assert.deepEqual(after.map(area), [50, 50]);
  assign(layer, after);
  assert.equal(layer.p.filter((v) => layer.others[0].includes(v)).length, 2);
  assert.deepEqual(
    rings(layer).map((p) => p.length),
    [4, 4],
  );
}
console.log(
  "Shared bend deletion from both sides and junction protection passed",
);

// Move either end after saving, including clockwise and reversed outlines.
for (const points of [
  rect,
  rect.slice().reverse(),
  [
    [0, 0],
    [110, 0],
    [99, 80],
    [-8, 100],
  ],
]) {
  const parts = split(points, 0.3, 2.6);
  for (const selected of [0, 1]) {
    const layer = {
      closed: true,
      p: parts[selected].slice(),
      others: [parts[1 - selected].slice()],
    };
    join(layer);
    for (const i of [0, layer.p.length - 1]) {
      const g = startDrag(layer, i);
      assert(g.track);
      let q = g.v.map((x, k) => x * 0.9 + g.track[0][k] * 0.1);
      const next = fixedMove(g, q);
      assert(next && acceptable(g.original, next));
      assert.notDeepEqual(next[0][i], g.v);
      assert.notDeepEqual(
        next[0][i ? 0 : layer.p.length - 1],
        layer.p[i ? 0 : layer.p.length - 1],
      );
      assert(next[1].includes(next[0][i]));
      for (const [j, r] of next.entries())
        assert(Math.abs(area(r) - area(g.original[j])) < 1e-6);
    }
  }
}
const bent = {
  closed: true,
  p: [
    [0, 0],
    [10, 0],
    [10, 5],
    [4, 5],
    [0, 5],
  ],
  others: [
    [
      [0, 5],
      [10, 5],
      [10, 10],
      [0, 10],
    ],
  ],
};
join(bent);
assert.deepEqual(fixedMove(startDrag(bent, 3), [4, 6]).map(area), [50, 50]);
console.log(
  "Saved area lock passed for both endpoints and an intermediate bend",
);
