// Real-browser visual check for two Atelier Brass home-page sections.
// It drives headless Chrome over the DevTools protocol, saves screenshots of
// the quote band and engraving preview at 375/768/1024/1440px, and inspects
// pixels to prove:
//   - the quote photo and olive overlay paint behind lime text, with no gaps;
//   - engraving lettering sits on the band and differs from the pixels behind
//     it, while the empty-input placeholder stays faint.
//
// Usage (host machine with Chrome installed and the dev server running):
//   CHROME_PATH="/path/to/chrome" BASE_URL="http://localhost:5173" \
//     node frontend/tests/browser/home-visuals.mjs
// Screenshots and summary.json are written to VISUAL_CHECK_OUT or the OS temp
// directory.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:5173";
const OUT = process.env.VISUAL_CHECK_OUT || join(tmpdir(), "jerlia-home-visual-check");
const LIME = [212, 208, 138];
const OLIVE = [61, 50, 10];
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

const nearRgb = (actual, expected, tolerance = 20) =>
  Array.isArray(actual) &&
  actual.length === 3 &&
  actual.every((value, index) => Math.abs(value - expected[index]) <= tolerance);

// Runs inside every new document before app scripts.
const PIXEL_HELPERS = `(() => {
  const load = (b64) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("screenshot decode failed"));
    img.src = "data:image/png;base64," + b64;
  });
  const pixels = async (b64, rect) => {
    const img = await load(b64);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const x = Math.max(0, Math.round(rect.left));
    const y = Math.max(0, Math.round(rect.top));
    const w = Math.min(canvas.width - x, Math.round(rect.width));
    const h = Math.min(canvas.height - y, Math.round(rect.height));
    return { data: ctx.getImageData(x, y, w, h), w, h, canvas, x, y };
  };
  window.__cropShot = async (b64, rect) => {
    const shot = await pixels(b64, rect);
    const out = document.createElement("canvas");
    out.width = shot.w;
    out.height = shot.h;
    out.getContext("2d").drawImage(shot.canvas, shot.x, shot.y, shot.w, shot.h, 0, 0, shot.w, shot.h);
    return out.toDataURL("image/png").split(",")[1];
  };
  const luminance = ([r, g, b]) => {
    const channel = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const contrast = (a, b) => {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  window.__diffShots = async (visibleB64, hiddenB64, rect, mode) => {
    const visible = await pixels(visibleB64, rect);
    const hidden = await pixels(hiddenB64, rect);
    const w = visible.w;
    const h = visible.h;
    const A = visible.data.data;
    const B = hidden.data.data;
    let changed = 0, inside = 0, sumR = 0, sumG = 0, sumB = 0, bgR = 0, bgG = 0, bgB = 0;
    let maxDiff = 0;
    let best = null;
    const contrasts = [];
    const sx = visible.w / rect.vbW;
    const sy = visible.h / rect.vbH;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const diff = Math.max(
          Math.abs(A[i] - B[i]),
          Math.abs(A[i + 1] - B[i + 1]),
          Math.abs(A[i + 2] - B[i + 2])
        );
        if (diff <= 24) continue;
        changed++;
        const fg = [A[i], A[i + 1], A[i + 2]];
        const bg = [B[i], B[i + 1], B[i + 2]];
        sumR += fg[0]; sumG += fg[1]; sumB += fg[2];
        bgR += bg[0]; bgG += bg[1]; bgB += bg[2];
        if (diff > maxDiff) maxDiff = diff;
        if (mode === "engraving") {
          const u = (x + 0.5) / sx;
          const v = (y + 0.5) / sy;
          const outer = ((u - 260) / 226) ** 2 + ((v - 160) / 134) ** 2;
          const inner = ((u - 260) / 190) ** 2 + ((v - 160) / 98) ** 2;
          if (outer <= 1.03 && inner >= 0.97) inside++;
        }
        if (diff > 40) {
          const value = contrast(fg, bg);
          contrasts.push(value);
          if (!best || diff > best.diff) best = { diff, visible: fg, behind: bg, contrast: value };
        }
      }
    }
    contrasts.sort((a, b) => a - b);
    const pct = (p) =>
      contrasts.length ? contrasts[Math.min(contrasts.length - 1, Math.floor(p * contrasts.length))] : 0;
    const result = {
      changed,
      maxDiff,
      insideBandFraction: mode === "engraving" && changed ? inside / changed : null,
      meanVisible: changed ? [sumR / changed, sumG / changed, sumB / changed].map(Math.round) : [],
      meanBehind: changed ? [bgR / changed, bgG / changed, bgB / changed].map(Math.round) : [],
      best: best
        ? {
            diff: best.diff,
            visible: best.visible,
            behind: best.behind,
            contrast: +best.contrast.toFixed(2),
          }
        : null,
      contrast: {
        samples: contrasts.length,
        median: +pct(0.5).toFixed(2),
        p90: +pct(0.9).toFixed(2),
        max: +pct(0.999).toFixed(2),
      },
    };
    if (mode === "quote") {
      const stats = (x0, x1, y0, y1) => {
        const values = [];
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * w + x) * 4;
            values.push(0.2126 * B[i] + 0.7152 * B[i + 1] + 0.0722 * B[i + 2]);
          }
        }
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
        return { mean: +mean.toFixed(1), std: +Math.sqrt(variance).toFixed(1) };
      };
      result.background = {
        whole: stats(0, w, 0, h),
        topRows: stats(0, w, 0, Math.min(h, 12)),
        bottomRows: stats(0, w, Math.max(0, h - 12), h),
      };
    }
    return result;
  };
  return true;
})()`;

const checks = [];
const failures = [];
function check(condition, label, detail) {
  checks.push({ label, pass: Boolean(condition), detail });
  if (!condition) failures.push({ label, detail });
}

async function run() {
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "jerlia-visual-chrome-"));
  const port = 9980 + Math.floor(Math.random() * 15);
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
        // Transient failure; retry until the deadline.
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
        runtimeErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
      }
      if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
        runtimeErrors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(" "));
      }
    });
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++messageId;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    const evaluate = async (expression) => {
      const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    const waitFor = async (expression, timeout = 12000) => {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        try {
          if (await evaluate(expression)) return true;
        } catch {
          // Not ready yet; keep polling until the timeout.
        }
        await sleep(200);
      }
      return false;
    };
    const screenshot = async () => {
      const { data } = await send("Page.captureScreenshot", { format: "png", fromSurface: true });
      return data;
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");
    await send("Page.addScriptToEvaluateOnNewDocument", { source: PIXEL_HELPERS });

    const summary = { base: BASE, output: OUT, widths: {}, pixels: {}, runtimeErrors };
    const widths = [
      [375, 812, true],
      [768, 1024, true],
      [1024, 768, false],
      [1440, 1000, false],
    ];

    for (const [width, height, mobile] of widths) {
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
      await send("Page.navigate", { url: `${BASE}/` });
      await waitFor(`document.readyState === "complete"`);
      await waitFor(
        `!!document.getElementById("product-tabs-heading") && document.querySelectorAll(".gallery-card").length > 0`
      );
      await evaluate(`document.fonts.ready.then(() => true)`);
      await sleep(600);

      // ---------- 1. Quote band ----------
      await evaluate(
        `(() => { document.querySelector('section[aria-label="From the atelier"]').scrollIntoView({ block: "center", behavior: "instant" }); return true; })()`
      );
      await waitFor(
        `(() => { const img = document.querySelector('section[aria-label="From the atelier"] img'); return !!img && img.complete && img.naturalWidth > 0; })()`,
        8000
      );
      await sleep(800);

      const quote = await evaluate(`(() => {
        const section = document.querySelector('section[aria-label="From the atelier"]');
        const img = section.querySelector("img");
        const overlay = section.querySelector('div[aria-hidden="true"]');
        const content = section.querySelector(".container-page");
        const figure = section.querySelector("figure");
        const paragraph = section.querySelector("blockquote p");
        const box = (el) => { const r = el.getBoundingClientRect(); return { left: +r.left.toFixed(2), top: +r.top.toFixed(2), right: +r.right.toFixed(2), bottom: +r.bottom.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2) }; };
        const sectionRect = box(section), imgRect = box(img), overlayRect = box(overlay), contentRect = box(content), figureRect = box(figure);
        const imageStyle = getComputedStyle(img), overlayStyle = getComputedStyle(overlay), contentStyle = getComputedStyle(content), paragraphStyle = getComputedStyle(paragraph);
        const rgba = (overlayStyle.backgroundColor.match(/rgba?\\(([^)]+)\\)/) || ["", ""])[1].split(",").map((value) => Number(value.trim()));
        const centerTarget = document.elementFromPoint(contentRect.left + contentRect.width / 2, contentRect.top + contentRect.height / 2);
        return {
          viewport: { width: innerWidth, height: innerHeight },
          scrollY: Math.round(scrollY),
          section: { ...sectionRect, overflow: getComputedStyle(section).overflow, position: getComputedStyle(section).position },
          image: { ...imgRect, position: imageStyle.position, zIndex: Number(imageStyle.zIndex), objectFit: imageStyle.objectFit, loaded: img.complete && img.naturalWidth > 0 },
          overlay: { ...overlayRect, position: overlayStyle.position, zIndex: Number(overlayStyle.zIndex), rgba },
          content: { ...contentRect, position: contentStyle.position, zIndex: Number(contentStyle.zIndex) },
          figure: { ...figureRect, maxWidth: getComputedStyle(figure).maxWidth },
          text: { value: paragraph.textContent.trim(), color: paragraphStyle.color, fontFamily: paragraphStyle.fontFamily, fontStyle: paragraphStyle.fontStyle, textAlign: getComputedStyle(content).textAlign },
          centerOnContent: centerTarget === content || content.contains(centerTarget),
        };
      })()`);

      const quoteRect = { left: quote.section.left, top: quote.section.top, width: quote.section.width, height: quote.section.height };
      await screenshot();
      const parallax = [];
      for (const delta of [-height, -Math.round(height * 0.4), 0, Math.round(height * 0.4), height]) {
        await evaluate(`window.scrollTo(0, ${Math.round(quote.scrollY + delta)})`);
        await sleep(350);
        parallax.push(
          await evaluate(`(() => {
            const section = document.querySelector('section[aria-label="From the atelier"]');
            const img = section.querySelector("img");
            const s = section.getBoundingClientRect(), i = img.getBoundingClientRect();
            return { transform: getComputedStyle(img).transform, covers: i.top <= s.top + 0.5 && i.bottom >= s.bottom - 0.5 && i.left <= s.left + 0.5 && i.right >= s.right - 0.5 };
          })()`)
        );
      }
      await evaluate(`window.scrollTo(0, ${quote.scrollY})`);
      await sleep(500);
      const quoteVisibleFinal = await screenshot();
      await evaluate(`document.querySelector('section[aria-label="From the atelier"] .container-page').style.visibility = "hidden"`);
      await sleep(120);
      const quoteHidden = await screenshot();
      await evaluate(`document.querySelector('section[aria-label="From the atelier"] .container-page').style.visibility = ""`);
      const quotePixels = await evaluate(
        `window.__diffShots(${JSON.stringify(quoteVisibleFinal)}, ${JSON.stringify(quoteHidden)}, ${JSON.stringify(quoteRect)}, "quote")`
      );
      const quoteCrop = await evaluate(
        `window.__cropShot(${JSON.stringify(quoteVisibleFinal)}, ${JSON.stringify(quoteRect)})`
      );
      writeFileSync(join(OUT, `quote-${width}.png`), Buffer.from(quoteCrop, "base64"));

      const expectedHeight = Math.min(760, Math.max(420, 0.7 * height));
      const tag = `quote@${width}`;
      check(Math.abs(quote.section.height - expectedHeight) <= 1.5, `${tag} height is 70vh clamped 420-760`, { actual: quote.section.height, expected: +expectedHeight.toFixed(2) });
      check(quote.section.overflow === "hidden", `${tag} section clips overflow`, quote.section.overflow);
      check(quote.image.position === "absolute" && quote.image.zIndex < 0, `${tag} image is absolutely behind content`, { position: quote.image.position, zIndex: quote.image.zIndex });
      check(quote.image.objectFit === "cover" && quote.image.loaded, `${tag} image covers and is loaded`, { objectFit: quote.image.objectFit, loaded: quote.image.loaded });
      check(quote.overlay.position === "absolute" && quote.overlay.zIndex === quote.image.zIndex, `${tag} overlay is absolutely behind content`, { position: quote.overlay.position, zIndex: quote.overlay.zIndex });
      check(
        Math.abs((quote.overlay.rgba[3] ?? 0) - 0.55) <= 0.01 &&
          Math.abs(quote.overlay.rgba[0] - OLIVE[0]) <= 2 &&
          Math.abs(quote.overlay.rgba[1] - OLIVE[1]) <= 2 &&
          Math.abs(quote.overlay.rgba[2] - OLIVE[2]) <= 2,
        `${tag} overlay is olive-night at 55%`,
        quote.overlay.rgba
      );
      check(
        quote.image.top <= quote.section.top && quote.image.bottom >= quote.section.bottom && quote.image.left <= quote.section.left && quote.image.right >= quote.section.right && quote.image.height > quote.section.height,
        `${tag} image is taller than the section and covers it`,
        { image: { top: quote.image.top, bottom: quote.image.bottom, height: quote.image.height }, section: { top: quote.section.top, bottom: quote.section.bottom, height: quote.section.height } }
      );
      check(
        Math.abs(quote.overlay.top - quote.section.top) <= 0.6 && Math.abs(quote.overlay.bottom - quote.section.bottom) <= 0.6,
        `${tag} overlay fills the section`,
        { overlay: { top: quote.overlay.top, bottom: quote.overlay.bottom } }
      );
      check(quote.content.zIndex > 0 && quote.content.zIndex > quote.image.zIndex && quote.centerOnContent, `${tag} text content paints above image and overlay`, { contentZ: quote.content.zIndex, centerOnContent: quote.centerOnContent });
      check(quotePixels.changed > 200, `${tag} quote glyph pixels visible over the photo`, quotePixels.changed);
      check(quotePixels.best && quotePixels.best.diff > 90 && nearRgb(quotePixels.best.visible, LIME) && quotePixels.best.contrast >= 4, `${tag} quote text pixels are lime-gold over the image`, quotePixels.best);
      check(
        quotePixels.background.whole.std > 5 && quotePixels.background.topRows.std > 2 && quotePixels.background.bottomRows.std > 2,
        `${tag} photo shows through overlay with no flat empty strip`,
        quotePixels.background
      );
      check(quote.text.color === "rgb(212, 208, 138)" && /Cormorant Garamond/.test(quote.text.fontFamily) && quote.text.fontStyle === "italic" && quote.text.textAlign === "center", `${tag} quote is lime Cormorant italic and centred`, quote.text);
      check(quote.figure.width <= 900.5 && quote.figure.maxWidth === "900px" && quote.figure.width >= Math.min(300, quote.content.width), `${tag} quote column is full width up to ~900px`, { width: quote.figure.width, maxWidth: quote.figure.maxWidth, contentWidth: quote.content.width });
      check(parallax.every((state) => state.covers), `${tag} parallax keeps image covering the section at scroll extremes`, parallax);
      check(quote.text.value.includes("Some things are meant to be kept."), `${tag} default quote text renders`, quote.text.value);

      // ---------- 2. Engraving preview ----------
      await evaluate(
        `(() => { document.querySelector('#engraving svg[role="img"]').scrollIntoView({ block: "center", behavior: "instant" }); return true; })()`
      );
      await waitFor(`document.querySelector("#engraving svg[role='img']") !== null`, 5000);
      await sleep(300);

      const readEngraving = async (slug) => {
        const meta = await evaluate(`(() => {
          const svg = document.querySelector("#engraving svg[role=\\"img\\"]");
          const input = document.getElementById("home-engraving-input");
          const group = svg.querySelector(".engraving-preview-text");
          const texts = [...svg.querySelectorAll("text")];
          const arc = svg.querySelector("#home-engraving-arc");
          const clip = svg.querySelector("#home-engraving-band-clip");
          const band = svg.querySelector("ellipse");
          const rect = svg.getBoundingClientRect();
          const total = arc.getTotalLength();
          const mid = arc.getPointAtLength(total / 2);
          return {
            inputValue: input.value,
            ariaLabel: svg.getAttribute("aria-label"),
            state: group.getAttribute("data-engraving-state"),
            opacityAttr: group.getAttribute("opacity"),
            opacity: getComputedStyle(group).opacity,
            texts: texts.map((text) => ({ fill: text.getAttribute("fill"), clipPath: text.getAttribute("clip-path") || getComputedStyle(text).clipPath, text: text.textContent.trim(), fontSize: text.getAttribute("font-size") })),
            arc: { d: arc.getAttribute("d"), mid: { x: +mid.x.toFixed(1), y: +mid.y.toFixed(1) } },
            clipId: clip ? clip.id : null,
            bandStrokeWidth: Number(band.getAttribute("stroke-width")),
            rect: { left: +rect.left.toFixed(2), top: +rect.top.toFixed(2), width: +rect.width.toFixed(2), height: +rect.height.toFixed(2) },
          };
        })()`);
        const rect = { ...meta.rect, vbW: 520, vbH: 300 };
        const visibleShot = await screenshot();
        await evaluate(`document.querySelector("#engraving .engraving-preview-text").style.visibility = "hidden"`);
        await sleep(120);
        const hiddenShot = await screenshot();
        await evaluate(`document.querySelector("#engraving .engraving-preview-text").style.visibility = ""`);
        await sleep(80);
        const pixels = await evaluate(
          `window.__diffShots(${JSON.stringify(visibleShot)}, ${JSON.stringify(hiddenShot)}, ${JSON.stringify(rect)}, "engraving")`
        );
        const cropRect = { left: meta.rect.left, top: meta.rect.top, width: meta.rect.width, height: meta.rect.height };
        const crop = await evaluate(`window.__cropShot(${JSON.stringify(visibleShot)}, ${JSON.stringify(cropRect)})`);
        writeFileSync(join(OUT, `engraving-${width}-${slug}.png`), Buffer.from(crop, "base64"));
        return { meta, pixels };
      };

      const setEngraving = async (value) => {
        await evaluate(`(() => {
          const input = document.getElementById("home-engraving-input");
          input.focus();
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
          setter.call(input, ${JSON.stringify(value)});
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.blur();
          return true;
        })()`);
        await waitFor(`document.getElementById("home-engraving-input").value === ${JSON.stringify(value)}`);
        await sleep(250);
      };

      const placeholder = await readEngraving("placeholder");
      await setEngraving("Forever & Always 27");
      const typedLong = await readEngraving("typed-long");
      await setEngraving("J & A");
      const typedShort = await readEngraving("typed-short");
      await setEngraving("");

      const engTag = `engraving@${width}`;
      const baseEngravingChecks = (state, label) => {
        const { meta, pixels } = state;
        const prefix = `${engTag} ${label}`;
        check(meta.texts.length === 2 && meta.texts[0].fill === "#D4D08A" && meta.texts[1].fill === "#3D320A", `${prefix} has lime fallback and olive on-band layers`, meta.texts.map((text) => text.fill));
        check(meta.texts[1].clipPath.includes("home-engraving-band-clip") && meta.clipId === "home-engraving-band-clip", `${prefix} olive lettering is clipped to the band annulus`, meta.texts[1].clipPath);
        check(meta.arc.d === "M 52 160 A 208 106 0 0 1 468 160" && meta.arc.mid.x === 260 && meta.arc.mid.y > 26 && meta.arc.mid.y < 62, `${prefix} text path follows the band upper arc`, meta.arc);
        check(pixels.changed > 100, `${prefix} rendered glyph pixels visible`, pixels.changed);
        check(pixels.insideBandFraction !== null && pixels.insideBandFraction >= 0.99, `${prefix} glyph pixels sit on the band`, pixels.insideBandFraction);
        check(pixels.best && pixels.best.diff > 50 && pixels.best.contrast > 1.5, `${prefix} text colour differs from pixels behind it`, pixels.best);
      };

      baseEngravingChecks(placeholder, "placeholder");
      check(placeholder.meta.inputValue === "" && placeholder.meta.state === "placeholder" && placeholder.meta.opacityAttr === "0.6" && Number(placeholder.meta.opacity) === 0.6, `${engTag} empty input uses faint placeholder state`, { state: placeholder.meta.state, opacity: placeholder.meta.opacityAttr });
      check(placeholder.meta.texts.every((text) => text.text === "J & A 2027") && placeholder.meta.ariaLabel.includes("placeholder J & A 2027"), `${engTag} placeholder text is J & A 2027`, placeholder.meta.texts.map((text) => text.text));
      check(placeholder.pixels.contrast.max >= 2.5 && placeholder.pixels.contrast.max < typedLong.pixels.contrast.max, `${engTag} placeholder is faint but readable`, { placeholder: placeholder.pixels.contrast, typed: typedLong.pixels.contrast });

      for (const [state, label, expectedText, expectedSize] of [
        [typedLong, "long value", "Forever & Always 27", "22"],
        [typedShort, "short value", "J & A", "34"],
      ]) {
        baseEngravingChecks(state, label);
        check(state.meta.state === "value" && state.meta.opacityAttr === "1" && state.meta.texts.every((text) => text.text === expectedText && text.fontSize === expectedSize), `${engTag} ${label} renders fully on the arc`, { state: state.meta.state, text: state.meta.texts.map((text) => text.text), fontSize: state.meta.texts.map((text) => text.fontSize) });
        check(state.pixels.best && state.pixels.best.diff > 120 && state.pixels.best.contrast >= 5 && nearRgb(state.pixels.best.visible, OLIVE, 14), `${engTag} ${label} pixel colour is olive-night against the band`, state.pixels.best);
        check(state.pixels.contrast.p90 >= 6, `${engTag} ${label} glyph pixels are clearly readable`, state.pixels.contrast);
      }

      summary.widths[width] = { viewport: { width, height }, quote, parallax };
      summary.pixels[width] = { quote: quotePixels, engraving: { placeholder: placeholder.pixels, typedLong: typedLong.pixels, typedShort: typedShort.pixels } };
      console.log(
        `w=${width} quote: h=${quote.section.height}px imgZ=${quote.image.zIndex} ovZ=${quote.overlay.zIndex} alpha=${quote.overlay.rgba[3]} textPx=${quotePixels.changed} core=${JSON.stringify(quotePixels.best?.visible)} textContrast=${quotePixels.best?.contrast} | engraving: placeholderPx=${placeholder.pixels.changed} (opacity ${placeholder.meta.opacityAttr}, contrast ${placeholder.pixels.contrast.max}), longPx=${typedLong.pixels.changed} (contrast ${typedLong.pixels.contrast.p90}), shortPx=${typedShort.pixels.changed}, onBand=${typedLong.pixels.insideBandFraction}`
      );
    }

    check(runtimeErrors.length === 0, "no browser runtime errors", runtimeErrors);
    summary.runtimeErrors = [...new Set(runtimeErrors)];
    summary.checks = checks;
    summary.failures = failures;
    writeFileSync(join(OUT, "summary.json"), JSON.stringify(summary, null, 1));
    console.log(`screenshots and summary: ${OUT}`);
    console.log(`checks: ${checks.length - failures.length}/${checks.length} passed`);
    if (failures.length) {
      for (const failure of failures) console.error(`FAIL: ${failure.label} -> ${JSON.stringify(failure.detail)}`);
      process.exitCode = 1;
    }
  } finally {
    if (ws) ws.close();
    proc.kill();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
