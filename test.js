import assert from "node:assert/strict";
import { area, solve, simple, slide, at, split } from "./geo.js";
let p = [
  [0, 0],
  [66, 0],
  [66, 66],
  [0, 66],
];
assert(
  !simple([
    [0, 0],
    [3, 4],
    [3, 0],
    [0, 3],
  ]),
);
assert(!split(p, 0.1, 0.8));
assert.deepEqual(at(p, slide(p, 0.5, 40)).map(Math.round), [66, 7]);
for (let target of [871.2, 1742.4]) {
  let t = solve(p, 0, target);
  let [a, b] = split(p, 0, t);
  assert(Math.abs(area(a) - target) < 1e-6);
  p = b;
}
assert(Math.abs(area(p) - 1742.4) < 1e-6);
let count = 0;
for (let shape of [
  [
    [1, 1],
    [55, 0],
    [66, 20],
    [35, 60],
    [0, 30],
  ],
  [
    [0, 0],
    [40, 0],
    [40, 10],
    [10, 10],
    [10, 40],
    [0, 40],
  ],
]) {
  for (let i = 0; i < 100; i++) {
    let a = (i * shape.length) / 100;
    for (let k = 1; k <= 9; k++) {
      let goal = (area(shape) * k) / 10,
        b = solve(shape, a, goal);
      if (b == null) {
        assert(shape.length === 6);
        continue;
      }
      let [x, y] = split(shape, a, b);
      assert(Math.abs(area(x) - goal) < 1e-6);
      assert(Math.abs(area(y) + goal - area(shape)) < 1e-6);
      let back = solve(shape, b, area(y), a);
      assert(Math.abs(area(split(shape, back, b)[0]) - goal) < 1e-6);
      count++;
    }
  }
}
console.log(count, "valid locked splits, both directions. 2/4/4 passed");
