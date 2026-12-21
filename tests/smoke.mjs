// Headless-browser smoke test. CI-only tooling (puppeteer-core is installed
// with --no-save in CI); the app itself stays zero-dependency.
// Usage: CHROME_PATH=/path/to/chrome node tests/smoke.mjs
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import puppeteer from "puppeteer-core";

// Surface failures as GitHub Actions annotations so CI logs are diagnosable
// from the annotations API alone.
const annotate = (msg) => console.log(`::error::${String(msg).replace(/\n/g, "%0A")}`);
process.on("uncaughtException", (e) => { annotate(e.stack || e); process.exit(1); });
process.on("unhandledRejection", (e) => { annotate(e?.stack || e); process.exit(1); });

const root = new URL("..", import.meta.url).pathname;
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png" };
const server = createServer(async (req, res) => {
  const path = normalize(join(root, req.url === "/" ? "index.html" : req.url.split("?")[0]));
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;

function resolveChrome() {
  const candidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ];

  if (process.env.CHROME_PATH) {
    if (existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
    candidates.unshift(process.env.CHROME_PATH);
  }

  const installed = candidates.find((path) => existsSync(path));
  if (installed) return installed;

  const pathEntries = (process.env.PATH || "").split(":").filter(Boolean);
  const names = [
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
  ];

  for (const name of names) {
    for (const directory of pathEntries) {
      const path = join(directory, name);
      if (existsSync(path)) return path;
    }
  }

  throw new Error(
    `Could not find Chrome or Chromium. Tried: ${[...candidates, ...names].join(", ")}. Set CHROME_PATH to the browser executable.`,
  );
}

const executablePath = resolveChrome();
console.log("Resolved Chrome path:", executablePath);
const browser = await puppeteer.launch({ executablePath, args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--no-first-run", "--disable-extensions"] });
const failures = [];
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); if (!ok) { failures.push(name); annotate(`FAIL ${name}`); } };

try {
  const page = await browser.newPage();
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));

  await page.goto(url, { waitUntil: "networkidle0" });
  check("title", (await page.title()).includes("Deadline Radar"));
  check("sample entries render", await page.$$eval(".entry-card", (els) => els.length) >= 5);
  check("band legend with thresholds", await page.$eval(".band-legend", (el) => el.textContent.includes("≤3 days")));

  // Add an entry through the real form, then reload: localStorage persists.
  const expiry = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  await page.type("#f-name", "Smoke test entry with a very long name that should wrap instead of overflowing the card layout");
  await page.$eval("#f-expiry", (el, v) => { el.value = v; }, expiry);
  await page.click("#submit-btn");
  await page.waitForFunction(() => document.body.textContent.includes("Smoke test entry"));
  check("add entry via form", true);
  await page.reload({ waitUntil: "networkidle0" });
  check("entry persists after reload", await page.evaluate(() => document.body.textContent.includes("Smoke test entry")));

  // Export triggers a download without error.
  let downloadResolve;
  const download = new Promise((resolve) => {
    downloadResolve = resolve;
    setTimeout(() => resolve(null), 5000);
  });

  try {
    const cdp = await page.createCDPSession();
    cdp.on("Browser.downloadWillBegin", (event) => downloadResolve(event));
    cdp.on("Page.downloadWillBegin", (event) => downloadResolve(event));

    try {
      await cdp.send("Browser.setDownloadBehavior", {
        behavior: "allow",
        downloadPath: "/tmp",
      });
    } catch {
      await cdp.send("Page.setDownloadBehavior", {
        behavior: "allow",
        downloadPath: "/tmp",
      });
    }

    await page.click("#export-json");
  } catch {
    downloadResolve(null);
  }

  check("export JSON downloads", Boolean(await download));

  // 390px narrow screen: no horizontal overflow.
  await page.setViewport({ width: 390, height: 844 });
  await page.reload({ waitUntil: "networkidle0" });
  check("no horizontal overflow at 390px", await page.evaluate(() => document.documentElement.scrollWidth <= 390));

  check("no console errors", consoleErrors.length === 0);
  if (consoleErrors.length) console.log("console errors:", consoleErrors);
} finally {
  await browser.close();
  server.close();
}
if (failures.length) { console.error(`Smoke failed: ${failures.join(", ")}`); process.exit(1); }
console.log("Smoke OK");
