import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const require = createRequire(import.meta.url);
const { chromium, firefox } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const root = process.cwd();
const baseUrl = process.env.SIB_TEST_URL || "http://127.0.0.1:4173";
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url || "/", baseUrl).pathname);
  const file = resolve(root, pathname === "/" ? "index.html" : pathname.slice(1));
  if (!file.startsWith(root + sep)) { response.writeHead(403); response.end(); return; }
  try {
    const data = await readFile(file);
    response.writeHead(200, { "content-type": mime[extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
    response.end(data);
  } catch (_) { response.writeHead(404); response.end("Not found"); }
});
await new Promise((resolveListen, reject) => { server.once("error", reject); server.listen(4173, "127.0.0.1", resolveListen); });

async function runBrowser(browserType, name, mobile = false, width = 390) {
  const browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({
    viewport: mobile ? { width, height: 844 } : { width: width === 768 ? 768 : 1365, height: width === 768 ? 1024 : 900 },
    deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile
  });
  try {
  const page = await context.newPage();
  const pageErrors = [], consoleErrors = [], failedAssets = [];
  await page.addInitScript(() => {
    window.__sibVitals = { lcp: null, cls: 0, inp: 0 };
    try {
      new PerformanceObserver(list => {
        const entries = list.getEntries();
        if (entries.length) window.__sibVitals.lcp = entries[entries.length - 1].startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__sibVitals.cls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) window.__sibVitals.inp = Math.max(window.__sibVitals.inp, entry.duration || 0);
      }).observe({ type: "event", buffered: true, durationThreshold: 16 });
    } catch (_) {}
  });
  page.on("pageerror", error => pageErrors.push(String(error)));
  page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
  page.on("response", response => {
    if (response.url().startsWith(new URL(baseUrl).origin) && response.status() >= 400) {
      failedAssets.push({ url: response.url(), status: response.status() });
    }
  });

  let response;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      response = await page.goto(baseUrl, { waitUntil: "commit", timeout: 30000 });
      if (response && response.ok()) break;
    } catch (error) {
      if (attempt === 4) throw error;
      await page.waitForTimeout(3000 * attempt);
    }
  }
  assert.ok(response && response.ok(), name + ": preview must return HTTP 2xx");
  try {
    await page.waitForSelector("#lbt", { state: "visible", timeout: 15000 });
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      title: document.title,
      url: location.href,
      bodyText: (document.body && document.body.innerText || "").slice(0, 1600),
      bodyHtml: (document.body && document.body.innerHTML || "").slice(0, 1800)
    }));
    console.error("SIB_BROWSER_DIAGNOSTIC", JSON.stringify({ name, diagnostic, pageErrors, consoleErrors, failedAssets }));
    throw error;
  }
  await page.waitForFunction(() => document.querySelector("#lgn") && getComputedStyle(document.querySelector("#lgn")).display !== "none", { timeout: 10000 });
  assert.equal(await page.title(), "SIB Gestion", name + ": document title");
  assert.ok(await page.locator("#llg").isVisible(), name + ": login identifier visible");
  assert.ok(await page.locator("#lpw").isVisible(), name + ": password field visible");
  assert.ok(await page.locator("#lbt").isVisible(), name + ": login action visible");
  assert.equal(await page.locator('link[href*="styles/app.css"]').count(), 1, name + ": extracted CSS linked");
  assert.equal(await page.locator('script[src*="legacy-inline/inline-06.js"]').count(), 1, name + ": core app script linked");

  const assets = await page.evaluate(() => {
    const urls = [
      ...Array.from(document.querySelectorAll('link[rel="stylesheet"][href]'), x => x.href),
      ...Array.from(document.querySelectorAll('script[src]'), x => x.src)
    ].filter(url => url.startsWith(location.origin));
    const entries = performance.getEntriesByType("resource");
    return urls.map(url => ({ url, loaded: entries.some(item => item.name === url) }));
  });
  assert.ok(assets.every(item => item.loaded), name + ": all first-party CSS/JS resources loaded");
  assert.equal(failedAssets.length, 0, name + ": first-party resources must not return HTTP errors");

  if (mobile && browserType === chromium) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 384 * 1024 / 8, connectionType: "cellular3g" });
    await page.reload({ waitUntil: "commit", timeout: 30000 });
    await page.waitForSelector("#lbt", { state: "visible", timeout: 30000 });
  }
  await page.locator("#llg").click();
  await page.locator("#llg").fill("smoke@example.invalid");
  await page.locator("#lpw").click();
  await page.locator("#lpw").fill("not-a-real-password");
  await page.waitForTimeout(300);
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    return {
      ttfb: nav ? nav.responseStart - nav.requestStart : null,
      fcp: fcp ? fcp.startTime : null,
      lcp: window.__sibVitals ? window.__sibVitals.lcp : null,
      cls: window.__sibVitals ? window.__sibVitals.cls : null,
      inp: window.__sibVitals ? window.__sibVitals.inp : null,
      domContentLoaded: nav ? nav.domContentLoadedEventEnd : null,
      load: nav ? nav.loadEventEnd : null,
      resources: performance.getEntriesByType("resource").length
    };
  });
  assert.equal(pageErrors.length, 0, name + ": uncaught JavaScript exceptions: " + pageErrors.join(" | "));
  assert.equal(consoleErrors.length, 0, name + ": console errors: " + consoleErrors.join(" | "));
  if (mobile) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, name + ": no horizontal overflow, got " + overflow + "px");
  }
  console.log(JSON.stringify({ browser: name, viewport: mobile ? String(width) + "x844 touch" : (width === 768 ? "768x1024 tablet" : "1365x900 desktop"), metrics, assets: assets.length }));
  } finally {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}

try {
  await runBrowser(chromium, "Chromium desktop");
  await runBrowser(chromium, "Chromium mobile 390", true, 390);
  await runBrowser(chromium, "Chromium mobile 360", true, 360);
  await runBrowser(chromium, "Chromium tablet", false, 768);
  await runBrowser(firefox, "Firefox desktop");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await new Promise(resolveClose => server.close(resolveClose));
}
