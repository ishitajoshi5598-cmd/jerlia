import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRingDetailHref,
  productMatchesCarat,
  productMatchesMetal,
} from "../src/lib/productFilterRules.ts";

const metalGroup = (values, disabled = []) => ({
  kind: "METAL_COLOUR",
  options: values.map((value) => ({ value, enabled: !disabled.includes(value) })),
});
const caratGroup = (values, disabled = []) => ({
  kind: "CARAT",
  options: values.map((value) => ({ value, enabled: !disabled.includes(value) })),
});

test("metal filter matches primary metal or an enabled METAL_COLOUR option", () => {
  const product = {
    metal: "YELLOW_GOLD",
    optionGroups: [metalGroup(["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD"], ["ROSE_GOLD"])],
  };
  assert.equal(productMatchesMetal(product, "YELLOW_GOLD"), true);
  assert.equal(productMatchesMetal(product, "WHITE_GOLD"), true);
  assert.equal(productMatchesMetal(product, "ROSE_GOLD"), false);
  assert.equal(productMatchesMetal({ metal: "PLATINUM" }, "WHITE_GOLD"), false);
  assert.equal(
    productMatchesMetal({ metal: "ROSE_GOLD", optionGroups: [] }, "ROSE_GOLD"),
    true
  );
});

test("carat filter matches only enabled CARAT options", () => {
  const product = {
    metal: "WHITE_GOLD",
    optionGroups: [caratGroup(["1ct", "2ct", "3ct"], ["3ct"])],
  };
  assert.equal(productMatchesCarat(product, "1ct"), true);
  assert.equal(productMatchesCarat(product, "2ct"), true);
  assert.equal(productMatchesCarat(product, "3ct"), false);
  assert.equal(productMatchesCarat({ metal: "WHITE_GOLD" }, "2ct"), false);
});

test("ring detail links carry the metal and carat filters through", () => {
  assert.equal(
    buildRingDetailHref("noor-emerald-solitaire", { metal: "WHITE_GOLD", carat: "2ct" }),
    "/rings/noor-emerald-solitaire?metal=WHITE_GOLD&carat=2ct"
  );
  assert.equal(buildRingDetailHref("noor-emerald-solitaire", { metal: "" }), "/rings/noor-emerald-solitaire");
  assert.equal(buildRingDetailHref("a b", { carat: "1.5ct" }), "/rings/a%20b?carat=1.5ct");
});
