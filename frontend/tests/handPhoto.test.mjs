import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(
  new URL("../src/components/graphics/HandPhoto.tsx", import.meta.url),
  "utf8",
);
const picture = (name) => new URL(`../public/images/hand/${name}.webp`, import.meta.url);

test("every shape and metal on the hand photo has its picture", () => {
  const frames = /const FRAME[^{]*\{([^}]*)\}/.exec(source)[1];
  const shapes = [...frames.matchAll(/([A-Z_]+):/g)].map((match) => match[1]);
  const metals = [...source.matchAll(/file: "(\w+)"/g)].map((match) => match[1]);
  assert.equal(shapes.length, 11);
  assert.deepEqual(metals.sort(), ["rose", "white", "yellow"]);
  assert.ok(existsSync(picture("hand")));
  for (const shape of shapes) {
    for (const metal of metals) {
      const name = `${shape.toLowerCase().replace(/_/g, "-")}-${metal}`;
      assert.ok(existsSync(picture(name)), `${name}.webp is missing`);
    }
  }
});
