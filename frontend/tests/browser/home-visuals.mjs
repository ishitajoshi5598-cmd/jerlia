// Real-browser check for the Jerlia Blue storefront.
// Drives headless Chrome over the DevTools protocol at 375/768/1024/1440 and
// checks the shared shell, the six home sections and the product card.
//
// Usage (dev server running):
//   node frontend/tests/browser/home-visuals.mjs
// Set CHROME_PATH if Chrome is not in the default location.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:5173";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function resolveChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates =
    process.platform === "win32"
      ? [
          join(process.env.PROGRAMFILES || "C:\\Program Files", "Google\\Chrome\\Application\\chrome.exe"),
          join(
            process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)",
            "Google\\Chrome\\Application\\chrome.exe"
          ),
          join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe"),
        ]
      : process.platform === "darwin"
        ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
        : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  return candidates.find((candidate) => candidate && existsSync(candidate)) || "google-chrome";
}

const checks = [];
const failures = [];
function check(condition, label, detail) {
  checks.push({ label, pass: Boolean(condition) });
  if (!condition) failures.push({ label, detail });
}

const READ = `(() => {
  const header = document.querySelector("[data-header-bar]");
  const h1 = document.querySelector("h1");
  const footer = document.querySelector("footer");
  const card = document.querySelector(".gallery-card");
  const well = card && card.querySelector(".gallery-card-well");
  const hover = card && card.querySelector(".gallery-card-img-hover");
  const badge = card && card.querySelector(".gallery-card-well > span");
  const shapeLinks = [...document.querySelectorAll('a[href*="/rings?shape="]')].filter(
    (a) => a.closest("section") && a.querySelector("svg")
  );
  const cssColor = (value) => {
    const m = String(value).match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    return m[1].split(/[\\s,\\/]+/).filter(Boolean).map(Number).slice(0, 3).join(",");
  };
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { width: +r.width.toFixed(1), height: +r.height.toFixed(1) };
  };
  return {
    viewport: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    header: rect(header),
    footerBg: footer ? cssColor(getComputedStyle(footer).backgroundColor) : null,
    h1Font: h1 ? getComputedStyle(h1).fontFamily : "",
    bodyFont: getComputedStyle(document.body).fontFamily,
    heroUnderline: !!(h1 && h1.querySelector("svg")),
    archFrames: document.querySelectorAll(".arch-frame").length,
    grain: document.querySelectorAll(".grain-olive").length,
    shapeLinkCount: shapeLinks.length,
    cardWell: rect(well),
    cardWellBg: well ? cssColor(getComputedStyle(well).backgroundColor) : null,
    cardHoverImage: !!hover,
    cardBadgeBorder: badge ? cssColor(getComputedStyle(badge).borderColor) : null,
  };
})()`;

async function run() {
  const profile = mkdtempSync(join(tmpdir(), "jerlia-home-visual-"));
  const port = 9920 + Math.floor(Math.random() * 15);
  const proc = spawn(
    resolveChrome(),
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--hide-scrollbars",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );
  let ws;
  try {
    let wsUrl = null;
    for (let attempt = 0; attempt < 100 && !wsUrl; attempt++) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
        wsUrl = targets.find((target) => target.type === "page")?.webSocketDebuggerUrl ?? null;
      } catch {
        // Chrome is still starting.
      }
      if (!wsUrl) await sleep(200);
    }
    if (!wsUrl) throw new Error("Chrome did not expose a debugging target");
    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });
    let id = 0;
    const pending = new Map();
    const runtimeErrors = [];
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        const request = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) request.reject(new Error(JSON.stringify(message.error)));
        else request.resolve(message.result);
      }
      if (message.method === "Runtime.exceptionThrown") {
        runtimeErrors.push(
          message.params.exceptionDetails.exception?.description ??
            message.params.exceptionDetails.text
        );
      }
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const messageId = ++id;
        pending.set(messageId, { resolve, reject });
        ws.send(JSON.stringify({ id: messageId, method, params }));
      });
    const evaluate = async (expression) => {
      const result = await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    await send("Page.enable");
    await send("Runtime.enable");

    const widths = [
      [375, 812, true],
      [768, 1024, true],
      [1024, 768, false],
      [1440, 1000, false],
    ];
    for (const [width, height, mobile] of widths) {
      await send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
      await send("Page.navigate", { url: `${BASE}/` });
      for (let attempt = 0; attempt < 100; attempt++) {
        if (await evaluate(`document.readyState === "complete" && !!document.querySelector(".gallery-card")`)) {
          break;
        }
        await sleep(150);
      }
      await evaluate(`document.fonts.ready.then(() => true)`);
      await sleep(800);
      const data = await evaluate(READ);
      const tag = `@${width}`;
      check(data.scrollWidth <= width + 1, `${tag} no horizontal page overflow`, data.scrollWidth);
      check(data.header && Math.abs(data.header.height - 72) <= 1, `${tag} header is 72px tall`, data.header);
      check(data.heroUnderline, `${tag} hero heading carries the hand-drawn underline`);
      check(data.archFrames === 0, `${tag} no arch frames remain`);
      check(data.grain === 0, `${tag} no grain texture remains`);
      check(data.shapeLinkCount >= 12, `${tag} shape row shows all twelve cuts`, data.shapeLinkCount);
      check(
        data.cardWell && Math.abs(data.cardWell.width - data.cardWell.height) <= 1,
        `${tag} product card well is square`,
        data.cardWell
      );
      check(data.cardWellBg === "220,230,242", `${tag} product card well is mist`, data.cardWellBg);
      check(data.cardHoverImage, `${tag} product card has a hover image`);
      check(data.cardBadgeBorder === "15,76,129", `${tag} product badge is outlined in blue`, data.cardBadgeBorder);
      check(data.footerBg === "19,41,75", `${tag} footer is midnight`, data.footerBg);
      check(/Fraunces/.test(data.h1Font), `${tag} headings use Fraunces`, data.h1Font);
      check(/Inter/.test(data.bodyFont), `${tag} body uses Inter`, data.bodyFont);
    }

    check(runtimeErrors.length === 0, "no runtime errors while checking the home page", runtimeErrors);
    for (const result of checks) {
      console.log(`${result.pass ? "PASS" : "FAIL"}  ${result.label}`);
    }
    const out = join(tmpdir(), "jerlia-home-visuals.json");
    writeFileSync(out, JSON.stringify({ checks, failures, runtimeErrors }, null, 2));
    console.log(`\n${checks.length - failures.length}/${checks.length} checks passed. Report: ${out}`);
    if (failures.length) process.exitCode = 1;
  } finally {
    try {
      ws?.close();
    } catch {
      // Already closed.
    }
    proc.kill();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
