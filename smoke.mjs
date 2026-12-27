import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  configFile: false,
  preview: { host: "127.0.0.1", port: 4198, strictPort: true },
});
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  let p = await b.newPage({
    viewport: { width: 393, height: 840 },
    hasTouch: true,
  });
  p.setDefaultTimeout(6500);
  p.on("pageerror", console.error);
  await p.goto("http://127.0.0.1:4198");
  let click = (name) =>
    p
      .locator("button")
      .filter({ hasText: new RegExp("^" + name.replace("✓ ", "") + "$") })
      .first()
      .click();
  let tap = async (x, y) => {
    await p.touchscreen.tap(x, y);
    await p.waitForTimeout(130);
  };
  let file = (f) => p.locator("input[type=file]").setInputFiles(f);
  let number = async (v) => {
    await p.locator("[name=v]").fill(v);
    await click("Apply");
  };
  await file(process.argv[2]);
  await p.locator("canvas").waitFor();
  await click("Scale");
  await tap(80, 320);
  await tap(280, 320);
  await number("66");
  await click("Trace");
  let box = await p.locator("canvas").boundingBox();
  await tap(8 + (345 * 377) / 850, box.y + box.height / 2 + 10);
  await click("Use outline");
  await p.screenshot({ path: "../trace.png" });
  await click("＋ Layer");
  await click("✓ Trace");
  await click("✓ Layer snap");
  for (let [x, y] of [
    [80, 320],
    [280, 320],
    [280, 480],
    [80, 480],
    [80, 320],
  ])
    await tap(x, y);
  await click("Split");
  await click("Length");
  await number("26.4");
  assert.match(
    await p.locator("footer small").innerText(),
    /26.40 ft.*39.60 ft/,
  );
  await tap(160, 422);
  await tap(120, 340);
  assert.match(
    await p.locator("footer button.active").first().innerText(),
    /3.2000/,
  );
  await tap(240, 340);
  assert.match(
    await p.locator("footer button.active").first().innerText(),
    /4.8000/,
  );
  await p.getByText("Fix area").click();
  assert.equal(await p.locator("form").count(), 0);
  await click("P1");
  await click("▶");
  await p.mouse.move(208, 208);
  await p.mouse.down();
  await p.mouse.move(243, 208, { steps: 8 });
  await p.mouse.up();
  await p.waitForTimeout(120);
  assert.match(await p.locator("footer small").innerText(), /38.05/);
  await p.screenshot({ path: "../split.png" });
  assert.match(await p.locator("footer").innerText(), /4.8000 Dismil/);
  await click("Split");
  assert.equal(
    await p.getByRole("checkbox", { name: "Fix area" }).isChecked(),
    true,
  );
  await click("Undo");
  await click("Redo");
  await p.reload();
  await p.locator(".file").click();
  await click("Layers · 2");
  await p.getByText("Layer 2 · 2 parts").waitFor();
  await p.screenshot({ path: "../layers.png" });
  await click("Done");
  await click("Along");
  await tap(240, 262);
  await tap(280, 380);
  await click("Other path");
  await click("Save length");
  await click("Layers · 3");
  await click("Done");
  await click("‹");
  for (let path of process.argv.slice(3)) {
    await file(path);
    await p.locator("canvas").waitFor({ timeout: 25000 });
    await p.waitForTimeout(400);
    await p.getByText("Vector PDF").waitFor();
    if (path.includes("Basantpur-1")) {
      await click("Trace");
      let box = await p.locator("canvas").boundingBox();
      await tap(
        8 + (1299 * 377) / ((1729 * 150) / 72),
        box.y +
          box.height / 2 +
          ((970 - (1843 * 150) / 144) * 377) / ((1729 * 150) / 72),
      );
      await click("Use outline");
      await click("Lengths");
      await click("Areas");
    }
    await p.screenshot({ path: "../" + path.split("/").pop() + ".png" });
    await click("‹");
  }
  console.log("PASS");
} catch (e) {
  let page = b.contexts()[0].pages()[0];
  console.log(await page.locator("body").innerText());
  await page.screenshot({ path: "../error.png" });
  throw e;
} finally {
  await b.close();
  server.httpServer.close();
}
