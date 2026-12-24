import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

const css = read("src/index.css");
const tailwind = read("tailwind.config.js");

function readToken(name) {
  const match = css.match(new RegExp(`--color-${name}:\\s*(\\d+)\\s+(\\d+)\\s+(\\d+);`));
  assert.ok(match, `--color-${name} should be defined as space-separated RGB`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

const tokens = {
  blue: readToken("blue"),
  midnight: readToken("midnight"),
  serenity: readToken("serenity"),
  mist: readToken("mist"),
  champagne: readToken("champagne"),
  paper: readToken("paper"),
  white: readToken("white"),
  line: readToken("line"),
  stone: readToken("stone"),
  field: readToken("field"),
};

function channel(value) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const [high, low] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (high + 0.05) / (low + 0.05);
}

/** Alpha-composite an rgba foreground over an opaque background. */
function overlay(fg, alpha, bg) {
  return fg.map((value, index) => Math.round(value * alpha + bg[index] * (1 - alpha)));
}

const AA = 4.5;

test("Jerlia Blue palette values match the brief in CSS and Tailwind", () => {
  assert.deepEqual(tokens.blue, [15, 76, 129]); // Pantone Classic Blue 19-4052
  assert.deepEqual(tokens.midnight, [19, 41, 75]); // Pantone 2767 C
  assert.deepEqual(tokens.serenity, [146, 168, 209]); // Pantone 15-3919
  assert.deepEqual(tokens.mist, [220, 230, 242]); // Pantone 657 C
  assert.deepEqual(tokens.champagne, [212, 188, 141]); // Pantone 7502 C
  assert.deepEqual(tokens.paper, [244, 245, 240]); // Pantone 11-0601
  assert.deepEqual(tokens.white, [255, 255, 255]);
  assert.deepEqual(tokens.line, [217, 222, 230]);
  assert.deepEqual(tokens.stone, [91, 100, 114]);

  for (const name of [
    "blue",
    "midnight",
    "serenity",
    "mist",
    "champagne",
    "paper",
    "white",
    "line",
    "stone",
    "field",
  ]) {
    assert.match(tailwind, new RegExp(`${name}:`), `tailwind.config.js should expose ${name}`);
  }

  // The old Atelier Brass palette is gone from the token definitions.
  assert.doesNotMatch(css, /--color-brass:\s*\d+\s+\d+\s+\d+;/);
  assert.doesNotMatch(css, /--color-lime:\s*\d+\s+\d+\s+\d+;/);
  assert.doesNotMatch(css, /Atelier Brass palette/);
});

test("every text/background token pair used on the storefront meets WCAG AA", () => {
  const usedPairs = [
    // Light surfaces
    ["blue", "paper", AA],
    ["blue", "mist", AA],
    ["blue", "white", AA],
    ["midnight", "paper", AA],
    ["midnight", "mist", AA],
    ["midnight", "white", AA],
    ["stone", "paper", AA],
    ["stone", "mist", AA],
    ["stone", "white", AA],
    // Blue surfaces
    ["paper", "blue", AA],
    // Midnight surfaces
    ["paper", "midnight", AA],
    ["serenity", "midnight", AA],
    ["champagne", "midnight", AA],
    // Serenity chips and selected states
    ["midnight", "serenity", AA],
  ];

  for (const [fgName, bgName, min] of usedPairs) {
    const ratio = contrast(tokens[fgName], tokens[bgName]);
    assert.ok(
      ratio >= min,
      `${fgName} on ${bgName} should be >= ${min}:1 but was ${ratio.toFixed(2)}:1`
    );
  }
});

test("form borders and focus rings can be seen on every ground they sit on", () => {
  for (const ground of ["white", "paper", "mist"]) {
    assert.ok(contrast(tokens.field, tokens[ground]) >= 3, `field on ${ground}`);
    assert.ok(contrast(tokens.blue, tokens[ground]) >= 3, `focus ring on ${ground}`);
  }
  for (const ground of ["midnight", "blue"]) {
    assert.ok(contrast(tokens.serenity, tokens[ground]) >= 3, `focus ring on ${ground}`);
  }
});

test("translucent text and chip overlays stay legible", () => {
  // Footer links use text-paper/85 on midnight.
  assert.ok(contrast(overlay(tokens.paper, 0.85, tokens.midnight), tokens.midnight) >= AA);
  // Newsletter helper text uses paper/75 on midnight.
  assert.ok(contrast(overlay(tokens.paper, 0.75, tokens.midnight), tokens.midnight) >= AA);
  // Selected quick-strip chip: serenity/40 over paper with midnight text.
  const chipBg = overlay(tokens.serenity, 0.4, tokens.paper);
  assert.ok(contrast(tokens.midnight, chipBg) >= AA);
  // Selected shape filter: serenity/40 over paper.
  assert.ok(contrast(tokens.blue, chipBg) >= AA);
  // Product badges are blue on a near-white pill.
  assert.ok(contrast(tokens.blue, tokens.white) >= AA);
});

test("champagne and serenity are accents, never body text on light surfaces", () => {
  // Both fail AA as small text on paper, which is why the brief limits them
  // to rules, icons and selected-state fills.
  assert.ok(contrast(tokens.champagne, tokens.paper) < AA);
  assert.ok(contrast(tokens.serenity, tokens.paper) < AA);
  assert.ok(contrast(tokens.champagne, tokens.white) < AA);

  // Champagne is used for the hero underline and short price rules.
  assert.match(css, /--color-champagne: 212 188 141/);
  const card = read("src/components/GalleryProductCard.tsx");
  assert.match(card, /after:bg-champagne/);
  const underline = read("src/components/graphics/HeroUnderline.tsx");
  assert.match(underline, /stroke="currentColor"/);
});

test("admin status tints and dashboard alerts keep AA contrast", () => {
  const paidBg = readToken("admin-paid-bg");
  const paidFg = readToken("admin-paid-fg");
  const dangerBg = readToken("admin-danger-bg");
  const dangerFg = readToken("admin-danger-fg");
  const neutralBg = readToken("admin-neutral-bg");
  const neutralFg = readToken("admin-neutral-fg");

  assert.ok(contrast(paidFg, paidBg) >= AA, "paid badge");
  assert.ok(contrast(dangerFg, dangerBg) >= AA, "danger badge");
  assert.ok(contrast(neutralFg, neutralBg) >= AA, "neutral badge");
  assert.ok(contrast(tokens.midnight, [243, 235, 221]) >= AA, "warning banner");
  assert.ok(contrast(tokens.midnight, tokens.mist) >= AA, "info banner");

  // The dashboard uses a solid warm ground with a champagne edge for
  // warnings, soft red for errors and mist for info; no olive or khaki tints.
  const dashboard = read("src/pages/admin/AdminDashboardPage.tsx");
  assert.match(dashboard, /bg-\[#F3EBDD\]/);
  assert.match(dashboard, /border-l-\[#D4BC8D\]/);
  assert.match(dashboard, /bg-mist/);
  assert.match(dashboard, /admin-danger-bg/);
  assert.doesNotMatch(dashboard, /bg-olive|bg-lime|bg-brass|bg-champagne\/30/);
});
