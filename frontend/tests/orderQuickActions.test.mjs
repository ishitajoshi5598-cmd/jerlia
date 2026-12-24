import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { quickOrderActions } from "../src/lib/orderQuickActions.ts";

const at = (fulfillmentStatus) => quickOrderActions({ fulfillmentStatus });

test("a new order can be accepted, held or cancelled from the list", () => {
  assert.deepEqual(at("PLACED"), ["ACCEPTED", "ON_HOLD", "CANCELLED"]);
});

test("finished and unknown orders have no quick buttons", () => {
  for (const status of ["SHIPPED", "DELIVERED", "CANCELLED", "RETURNED", "REFUNDED", null]) {
    assert.deepEqual(at(status), []);
  }
});

test("every quick button is a change the server allows", () => {
  const source = readFileSync(
    new URL("../../backend/src/lib/fulfillmentState.ts", import.meta.url),
    "utf8",
  );
  for (const status of ["PLACED", "ACCEPTED", "IN_PRODUCTION", "QUALITY_CHECK", "READY_TO_SHIP"]) {
    const allowed = source.match(new RegExp(`^  ${status}: \\[(.*)\\],$`, "m"))[1];
    for (const action of at(status))
      assert.ok(allowed.includes(`"${action}"`), `${status} to ${action}`);
  }
});
