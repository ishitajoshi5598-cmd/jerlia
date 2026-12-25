// Full-page screenshots for design review. Headless Chrome over CDP.
// Usage: node frontend/tests/browser/screenshots.mjs [outDir]

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:5173";
const API = process.env.API_URL || "http://localhost:4000";
const OUT = process.argv[2] || join(tmpdir(), "jerlia-shots");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function activeRingSlugs() {
  try {
    const data = await (await fetch(`${API}/api/products?limit=2`)).json();
    return (data.items ?? []).map((item) => item.slug);
  } catch {
    return [];
  }
}

function resolveChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates =
    process.platform === "win32"
      ? [
          join(process.env.PROGRAMFILES || "C:\\Program Files", "Google\\Chrome\\Application\\chrome.exe"),
          join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe"),
        ]
      : ["/usr/bin/google-chrome", "/usr/bin/chromium"];
  return candidates.find((candidate) => candidate && existsSync(candidate)) || "google-chrome";
}

async function shots() {
  const [firstSlug, secondSlug] = await activeRingSlugs();
  return [
  ["home-375", "/", 375, 812, true],
  ["home-768", "/", 768, 1024, true],
  ["home-1024", "/", 1024, 768, false],
  ["home-1440", "/", 1440, 1000, false],
  ["rings-1440", "/rings", 1440, 1000, false],
  ["rings-375", "/rings", 375, 812, true],
  ...(firstSlug
    ? [
        ["ring-1440", `/rings/${firstSlug}`, 1440, 1000, false],
        ["ring-375", `/rings/${firstSlug}`, 375, 812, true],
      ]
    : []),
  ...(secondSlug
    ? [["ring-metal-1440", `/rings/${secondSlug}`, 1440, 1000, false]]
    : []),
  ["track-1440", "/track", 1440, 1000, false],
  ["track-375", "/track", 375, 812, true],
  ["about-1440", "/about", 1440, 1000, false],
  ["about-375", "/about", 375, 812, true],
  ["size-guide-1440", "/ring-size-guide", 1440, 1000, false],
  ["contact-375", "/contact", 375, 812, true],
  ["terms-1440", "/terms", 1440, 1000, false],
  ["404-375", "/not-a-real-page", 375, 812, true],
  ["order-confirmation-1440", "/order-confirmation/JER-0000000000", 1440, 1000, false],
  ["shapes-768", "/shapes", 768, 1024, true],
  ["shapes-1440", "/shapes", 1440, 1000, false],
  ["cart-375", "/cart", 375, 812, true],
  ["checkout-1024", "/checkout", 1024, 768, false],
  ["admin-login-1440", "/admin/login", 1440, 1000, false],
  ];
}

async function run() {
  const SHOTS = await shots();
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "jerlia-shots-chrome-"));
  const port = 9940 + Math.floor(Math.random() * 15);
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
        // starting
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
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        const request = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) request.reject(new Error(JSON.stringify(message.error)));
        else request.resolve(message.result);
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
      return result.result.value;
    };
    await send("Page.enable");
    await send("Runtime.enable");

    for (const [name, path, width, height, mobile] of SHOTS) {
      await send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
      await send("Page.navigate", { url: `${BASE}${path}` });
      for (let attempt = 0; attempt < 80; attempt++) {
        if (await evaluate(`document.readyState === "complete"`)) break;
        await sleep(150);
      }
      await evaluate(`document.fonts.ready.then(() => true)`);
      await sleep(2200);
      const metrics = await send("Page.getLayoutMetrics");
      const content = metrics.cssContentSize ?? metrics.contentSize;
      const shot = await send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
        clip: {
          x: 0,
          y: 0,
          width,
          height: Math.min(content.height, 7000),
          scale: 1,
        },
      });
      const file = join(OUT, `${name}.png`);
      writeFileSync(file, Buffer.from(shot.data, "base64"));
      console.log(`${name}: ${width}x${Math.min(content.height, 7000)} -> ${file}`);
    }
  } finally {
    try {
      ws?.close();
    } catch {
      // closed
    }
    proc.kill();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
