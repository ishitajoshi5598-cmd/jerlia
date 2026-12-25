// Responsive audit for every customer page at 375/768/1024/1440.
// Drives headless Chrome over the DevTools protocol (no extra dependencies).
//
// Usage (dev server running):
//   node frontend/tests/browser/responsive-audit.mjs
// Set CHROME_PATH if Chrome is not in the default location.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:5173";
const API = process.env.API_URL || "http://localhost:4000";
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

const AUDIT = `(() => {
  const vw = innerWidth;
  const vh = innerHeight;
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const clipped = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) return true;
    }
    return false;
  };

  // 1. Page overflow and elements sticking out of the viewport.
  const doc = document.documentElement;
  const overflow = { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, bodyScrollWidth: document.body.scrollWidth };
  const overflowing = [];
  const rawOverflowing = [];
  let maxRight = null;
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (!maxRight || r.right > maxRight.right) {
      maxRight = {
        tag: el.tagName.toLowerCase(),
        cls: String(el.className).slice(0, 140),
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        position: getComputedStyle(el).position,
        clipped: clipped(el),
      };
    }
    if (r.right > vw + 1 || r.left < -1) {
      const entry = {
        tag: el.tagName.toLowerCase(),
        cls: String(el.className).slice(0, 140),
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        clipped: clipped(el),
      };
      rawOverflowing.push(entry);
      if (!entry.clipped) overflowing.push(entry);
    }
  }

  // 2. Tap targets. Inline links inside running text are exempt.
  const smallTargets = [];
  for (const el of document.querySelectorAll("a, button, input:not([type=hidden]), select, textarea, summary, [role=button]")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const inline = getComputedStyle(el).display === "inline" && el.closest("p, li, span");
    if (inline) continue;
    if (r.height < 43.5 || r.width < 43.5) {
      smallTargets.push({
        tag: el.tagName.toLowerCase(),
        label: (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "").trim().slice(0, 60),
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
    }
  }

  // 3. Text contrast against the nearest opaque background.
  const parse = (value) => {
    const m = String(value).match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const parts = m[1].split(/[\\s,\\/]+/).filter(Boolean).map(Number);
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  };
  const over = (fg, bg) => ({
    r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
    g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
    b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)),
  });
  const lum = ({ r, g, b }) => {
    const ch = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const background = (el) => {
    let node = el;
    let tint = null;
    while (node) {
      const s = getComputedStyle(node);
      if (s.backgroundImage && s.backgroundImage !== "none") return null;
      const bg = parse(s.backgroundColor);
      if (bg && bg.a > 0) {
        if (bg.a >= 0.999) return tint ? over(tint, bg) : bg;
        if (!tint) tint = bg;
      }
      node = node.parentElement;
    }
    return { r: 244, g: 245, b: 240 };
  };
  const contrastIssues = [];
  const tinyText = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const ownText = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join(" ")
      .trim();
    if (!ownText) continue;
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize);
    if (size < 12) {
      tinyText.push({ tag: el.tagName.toLowerCase(), size, text: ownText.slice(0, 50) });
    }
    const fg = parse(s.color);
    const bg = background(el);
    if (!fg || !bg) continue;
    const solidFg = fg.a < 1 ? over(fg, bg) : fg;
    const value = ratio(solidFg, bg);
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    const min = large ? 3 : 4.5;
    if (value < min - 0.05) {
      contrastIssues.push({
        tag: el.tagName.toLowerCase(),
        text: ownText.slice(0, 50),
        size,
        color: s.color,
        bg: \`rgb(\${bg.r}, \${bg.g}, \${bg.b})\`,
        ratio: +value.toFixed(2),
        min,
      });
    }
  }

  const diagnostics = (() => {
    const before = document.documentElement.scrollWidth;
    const culprits = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!visible(el)) continue;
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1) {
        culprits.push({
          tag: el.tagName.toLowerCase(),
          cls: String(el.className).slice(0, 100),
          clientWidth: el.clientWidth,
          scrollWidth: el.scrollWidth,
        });
      }
    }
    return { before, culprits: culprits.slice(0, 8) };
  })();

  return {
    viewport: { width: vw, height: vh },
    diagnostics,
    overflow,
    overflowing: overflowing.slice(0, 12),
    rawOverflowing: rawOverflowing.slice(0, 30),
    maxRight,
    smallTargets: smallTargets.slice(0, 20),
    smallTargetCount: smallTargets.length,
    contrastIssues: contrastIssues.slice(0, 20),
    contrastCount: contrastIssues.length,
    tinyText: tinyText.slice(0, 20),
    tinyTextCount: tinyText.length,
    title: document.title,
  };
})()`;

async function firstRingSlug() {
  try {
    const data = await (await fetch(`${API}/api/products?limit=1`)).json();
    return data.items?.[0]?.slug ?? null;
  } catch {
    return null;
  }
}

async function run() {
  const slug = await firstRingSlug();
  const pages = [
    ["/", "Home"],
    ["/rings", "Rings"],
    ...(slug ? [[`/rings/${slug}`, "Ring detail"]] : []),
    ["/shapes", "Shapes"],
    ["/cart", "Cart"],
    ["/checkout", "Checkout"],
    ["/order-confirmation/JER-0000000000", "Order confirmation"],
    ["/contact", "Contact"],
    ["/shipping", "Shipping"],
    ["/returns", "Returns"],
    ["/terms", "Terms"],
    ["/privacy", "Privacy"],
    ["/ring-size-guide", "Size guide"],
    ["/about", "About"],
    ["/track", "Track"],
    ["/not-a-real-page", "404"],
    ...(process.env.EXTRA_PATHS || "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((path) => [path, path]),
  ];

  const profile = mkdtempSync(join(tmpdir(), "jerlia-audit-chrome-"));
  const port = 9960 + Math.floor(Math.random() * 15);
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

    let messageId = 0;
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
        const id = ++messageId;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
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
    const waitFor = async (expression, timeout = 12000) => {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        try {
          if (await evaluate(expression)) return true;
        } catch {
          // Not ready yet.
        }
        await sleep(150);
      }
      return false;
    };

    await send("Page.enable");
    await send("Runtime.enable");

    const widths = [
      [375, 812, true],
      [768, 1024, true],
      [1024, 768, false],
      [1440, 1000, false],
    ];
    const results = [];
    const wantedWidths = (process.env.ONLY_WIDTHS || "")
      .split(",")
      .map((part) => Number(part.trim()))
      .filter(Boolean);
    for (const [width, height, mobile] of widths) {
      if (wantedWidths.length && !wantedWidths.includes(width)) continue;
      await send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
      for (const [path, name] of pages) {
        const only = process.env.ONLY_PATHS;
        if (only && !only.split(",").some((part) => path === part || name === part)) continue;
        await send("Page.navigate", { url: `${BASE}${path}` });
        await waitFor(`document.readyState === "complete"`);
        await evaluate(`document.fonts.ready.then(() => true)`);
        await sleep(1600);
        const audit = await evaluate(AUDIT);
        results.push({ width, path, name, ...audit });
        const overflow =
          audit.overflow.scrollWidth > width + 1 || audit.overflow.bodyScrollWidth > width + 1;
        const flag =
          overflow || audit.smallTargetCount || audit.contrastCount || audit.tinyTextCount
            ? "  <-- check"
            : "";
        console.log(
          `${String(width).padEnd(4)} ${name.padEnd(20)} overflow:${overflow ? "YES" : "no "} out:${String(
            audit.overflowing.length
          ).padStart(2)} targets:${String(audit.smallTargetCount).padStart(2)} contrast:${String(
            audit.contrastCount
          ).padStart(2)} tiny:${String(audit.tinyTextCount).padStart(2)}${flag}`
        );
      }
    }

    const out = join(tmpdir(), "jerlia-responsive-audit.json");
    writeFileSync(out, JSON.stringify({ results, runtimeErrors }, null, 2));
    console.log(`\nFull report: ${out}`);
    if (runtimeErrors.length) {
      console.log("Runtime errors:");
      for (const error of runtimeErrors.slice(0, 10)) console.log(" -", error);
    }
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
