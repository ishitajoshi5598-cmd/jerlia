import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseDemoMode } from "../src/lib/seo.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("parses the DEMO_MODE flag from the settings payload", () => {
  assert.equal(parseDemoMode({ settings: { demoMode: true } }), true);
  assert.equal(parseDemoMode({ settings: { demoMode: false } }), false);
  assert.equal(parseDemoMode({ settings: { demoMode: "yes" } }), null);
  assert.equal(parseDemoMode(null), null);
  assert.equal(parseDemoMode({}), null);
});

test("the demo bar only renders when DEMO_MODE is on", () => {
  const layout = read("src/components/Layout.tsx");
  assert.match(layout, /useDemoMode\(\)/);
  assert.match(layout, /\{demoMode \? \(/);
  assert.match(layout, /Demo site\. Products are not for sale/);

  const store = read("src/lib/siteIndexable.ts");
  // The flag comes from the public settings endpoint, defaults to off.
  assert.match(store, /parseDemoMode/);
  assert.match(store, /api\/settings/);
  assert.match(store, /let demoMode = false;/);
});
