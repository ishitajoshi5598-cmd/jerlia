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
  brass: readToken("brass"),
  olive: readToken("olive"),
  "olive-deep": readToken("olive-deep"),
  lime: readToken("lime"),
  linen: readToken("linen"),
  parchment: readToken("parchment"),
  champagne: readToken("champagne"),
  hairline: readToken("hairline"),
  stone: readToken("stone"),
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
const AA_LARGE = 3;

test("Atelier Brass palette values match the brief in CSS and Tailwind", () => {
  assert.deepEqual(tokens.brass, [122, 105, 55]);
  assert.deepEqual(tokens.olive, [61, 50, 10]);
  assert.deepEqual(tokens.lime, [212, 208, 138]);
  assert.deepEqual(tokens.linen, [250, 247, 240]);
  assert.deepEqual(tokens.parchment, [243, 238, 227]);
  assert.deepEqual(tokens.champagne, [217, 201, 160]);
  assert.deepEqual(tokens.hairline, [228, 220, 203]);
  assert.deepEqual(tokens.stone, [111, 104, 83]);

  for (const name of [
    "brass",
    "olive",
    "lime",
    "linen",
    "parchment",
    "champagne",
    "hairline",
    "stone",
  ]) {
    assert.match(tailwind, new RegExp(`${name}:`), `tailwind.config.js should expose ${name}`);
  }
});

test("every text/background token pair used on the storefront meets WCAG AA", () => {
  const usedPairs = [
    // Light surfaces
    ["brass", "linen", AA],
    ["brass", "parchment", AA],
    ["olive", "linen", AA],
    ["olive", "parchment", AA],
    ["stone", "linen", AA],
    ["stone", "parchment", AA],
    // Brass surfaces
    ["linen", "brass", AA],
    ["olive", "linen", AA],
    // Olive / olive-deep dark surfaces
    ["lime", "olive", AA],
    ["linen", "olive", AA],
    ["lime", "olive-deep", AA],
    ["linen", "olive-deep", AA],
    // Lime surfaces (badges, primary button on dark)
    ["olive", "lime", AA],
  ];

  for (const [fgName, bgName, min] of usedPairs) {
    const ratio = contrast(tokens[fgName], tokens[bgName]);
    assert.ok(
      ratio >= min,
      `${fgName} on ${bgName} should be >= ${min}:1 but was ${ratio.toFixed(2)}:1`
    );
  }
});

test("translucent text and chip overlays stay legible", () => {
  // Footer/secondary links use text-linen/85 on olive.
  assert.ok(contrast(overlay(tokens.linen, 0.85, tokens.olive), tokens.olive) >= AA);
  // Engraving helper text uses text-linen/75 on olive-deep.
  assert.ok(contrast(overlay(tokens.linen, 0.75, tokens["olive-deep"]), tokens["olive-deep"]) >= AA);
  // Engraving placeholder uses text-linen/45 on the olive-deep input.
  const inputBg = overlay(tokens["olive-deep"], 0.65, tokens["olive-deep"]);
  assert.ok(
    contrast(overlay(tokens.linen, 0.45, inputBg), inputBg) >= AA_LARGE,
    "engraving placeholder should stay readable"
  );
  // Quick-strip active chip uses text-olive on bg-lime/25 over linen.
  const chipBg = overlay(tokens.lime, 0.25, tokens.linen);
  assert.ok(contrast(tokens.olive, chipBg) >= AA);
  // Olive story/quote overlay: linen and lime text over the 55% olive overlay on any photo
  // worst-case is close to olive-deep, covered above.
  // Selected light chips: brass fill + linen text.
  assert.ok(contrast(tokens.linen, tokens.brass) >= AA);
});

test("lime-gold is never used as text on light or brass surfaces", () => {
  // Lime-gold fails contrast on linen, parchment and brass, which is why the
  // brief forbids it as small text on those surfaces.
  assert.ok(contrast(tokens.lime, tokens.linen) < AA);
  assert.ok(contrast(tokens.lime, tokens.parchment) < AA);
  assert.ok(contrast(tokens.lime, tokens.brass) < AA);
  assert.ok(contrast(tokens.stone, tokens.champagne) < AA);
  assert.ok(contrast(tokens.brass, tokens.hairline) < AA);

  // The shared label helper only switches to lime inside dark containers.
  assert.match(
    css,
    /\.on-dark \.label-caps,[\s\S]*?\.bg-olive \.label-gold,[\s\S]*?\.bg-olive-deep \.label-gold\s*\{\s*color: rgb\(var\(--color-lime\)\);/
  );

  // Buttons follow the surface rules.
  assert.match(css, /\.btn-primary \{\s*@apply border-brass bg-brass text-linen;/);
  assert.match(css, /\.btn-secondary \{\s*@apply border-brass bg-transparent text-brass;/);
  assert.match(css, /\.btn-on-dark \{\s*@apply border-lime bg-lime text-olive;/);
  assert.match(css, /\.btn-outline-dark \{\s*@apply border-lime bg-transparent text-lime;/);
});
