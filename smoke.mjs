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
  const icon = (name) => p.getByRole("button", { name, exact: true }).click();
  const setting = async (name) => {
    await icon("Measurement settings");
    if (name === "Scale") {
      await p
        .locator(".preferences button")
        .filter({ hasText: "Scale" })
        .click();
      return;
    }
    await p.getByRole("switch", { name, exact: true }).click();
    await icon("Done");
  };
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
  await icon("Measurement settings");
  await p.screenshot({ path: "../preferences.png" });
  await icon("Done");
  await setting("Scale");
  await tap(80, 320);
  await tap(280, 320);
  await number("66");
  await setting("Trace");
  let box = await p.locator("canvas").boundingBox();
  await tap(8 + (345 * 377) / 850, box.y + box.height / 2 + 10);
  await icon("Use outline");
  await p.screenshot({ path: "../trace.png" });
  await icon("Add layer");
  await icon("Layer 1");
  await icon("Hide current layer");
  await icon("Show current layer");
  await icon("Hide current layer");
  await icon("Layer 2");
  await setting("Trace");
  await setting("Layer snap");
  await tap(80, 320);
  await icon("Delete point");
  await p.screenshot({ path: "../bar.png" });

  for (let [x, y] of [
    [80, 320],
    [280, 320],
    [280, 480],
    [80, 480],
    [80, 320],
  ])
    await tap(x, y);
  assert.equal(
    await p.getByRole("button", { name: "Split", exact: true }).count(),
    0,
  );
  await tap(180, 400);
  await p.getByRole("button", { name: "Split", exact: true }).hover();
  assert.equal(await p.locator("#hint").innerText(), "Split");
  await p.mouse.move(1, 1);
  await p.screenshot({ path: "../selected.png" });
  await icon("Split");
  await icon("Length");
  await number("26.4");
  assert.match(
    await p.locator("footer small").innerText(),
    /26.40 ft.*39.60 ft/,
  );
  await p.screenshot({ path: "../p1.png" });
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
  await icon("Fix area");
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
  await icon("Split");
  await icon("Undo");
  await icon("Redo");
  assert.equal(
    await p.getByRole("button", { name: "Split", exact: true }).count(),
    0,
  );
  await tap(242, 405);
  await p.mouse.move(195, 320);
  await p.mouse.down();
  await p.mouse.move(215, 345, { steps: 8 });
  await p.mouse.up();
  await p.waitForTimeout(200);
  await p.screenshot({ path: "../joined.png" });
  await icon("Layer settings");
  const shares = await p.locator(".parts button").allInnerTexts();
  assert(
    Math.abs(shares.reduce((s, x) => s + parseFloat(x), 0) - 8) < 0.0002 &&
      Math.abs(parseFloat(shares[0]) - 4.4) < 0.02,
    shares.join(","),
  );
  await icon("Done");
  await p.reload();
  await p.locator(".file").click();
  await icon("Layer settings");
  await p.getByText("Layer 2 · 2 parts").waitFor();
  await p.screenshot({ path: "../layers.png" });
  await icon("Done");
  await tap(240, 415);
  await icon("Along");
  await tap(270, 305);
  await tap(280, 380);
  await icon("Other path");
  await icon("Save length");
  await icon("Layer settings");
  await icon("Done");
  await icon("Back");
  for (let path of process.argv.slice(3)) {
    await file(path);
    await p.locator("canvas").waitFor({ timeout: 25000 });
    await p.waitForTimeout(400);
    await p.getByText("Vector PDF").waitFor();
    if (path.includes("Basantpur-1")) {
      await setting("Trace");
      let box = await p.locator("canvas").boundingBox();
      await tap(
        8 + (1299 * 377) / ((1729 * 150) / 72),
        box.y +
          box.height / 2 +
          ((970 - (1843 * 150) / 144) * 377) / ((1729 * 150) / 72),
      );
      await icon("Use outline");
      await icon("Lengths");
      await icon("Areas");
    }
    await p.screenshot({ path: "../" + path.split("/").pop() + ".png" });
    await icon("Back");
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
