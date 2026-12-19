import test from "node:test";
import assert from "node:assert/strict";
import { fromPriceCents, configuredPriceCents } from "../src/lib/productPrice.ts";
import {
  addBusinessDays,
  formatShipsByDate,
  shipsByLabel,
} from "../src/lib/shipsBy.ts";

test("fromPriceCents adds the cheapest enabled option per group", () => {
  const product = {
    basePrice: 120000,
    variants: [{ priceAdjustment: 5000 }, { priceAdjustment: 0 }],
    optionGroups: [
      {
        kind: "METAL_COLOUR",
        options: [
          { value: "YELLOW_GOLD", priceAdjustment: 0, enabled: true },
          { value: "PLATINUM", priceAdjustment: 30000, enabled: true },
          { value: "ROSE_GOLD", priceAdjustment: -9000, enabled: false },
        ],
      },
      {
        kind: "CARAT",
        options: [
          { value: "1", priceAdjustment: 40000, enabled: true },
          { value: "1.5", priceAdjustment: 90000, enabled: true },
        ],
      },
    ],
  };
  // 120000 + 0 (yellow gold) + 40000 (cheapest enabled carat) + 0 (cheapest variant)
  assert.equal(fromPriceCents(product), 160000);
});

test("fromPriceCents skips disabled options, handles missing data and never goes negative", () => {
  assert.equal(fromPriceCents({ basePrice: 99000 }), 99000);
  assert.equal(
    fromPriceCents({
      basePrice: 5000,
      optionGroups: [
        { options: [{ priceAdjustment: -20000, enabled: false }] },
        { options: [{ priceAdjustment: 2000 }] },
      ],
      variants: [{ priceAdjustment: -4000 }],
    }),
    3000
  );
  assert.equal(
    fromPriceCents({
      basePrice: 1000,
      variants: [{ priceAdjustment: -5000 }],
      optionGroups: [],
    }),
    0
  );
});

test("configuredPriceCents sums base and selected adjustments", () => {
  assert.equal(configuredPriceCents(120000, [5000, 20000]), 145000);
  assert.equal(configuredPriceCents(1000, [-5000]), 0);
});

test("addBusinessDays skips weekends and does not count the start day", () => {
  // Thursday Dec 17 2026 + 1 business day -> Friday Dec 18
  assert.equal(
    addBusinessDays(new Date(2026, 11, 17, 12), 1).toDateString(),
    new Date(2026, 11, 18, 12).toDateString()
  );
  // Friday Dec 18 2026 + 1 business day -> Monday Dec 21
  assert.equal(
    addBusinessDays(new Date(2026, 11, 18, 12), 1).toDateString(),
    new Date(2026, 11, 21, 12).toDateString()
  );
  // Saturday Dec 19 2026 + 1 business day -> Monday Dec 21
  assert.equal(
    addBusinessDays(new Date(2026, 11, 19, 12), 1).toDateString(),
    new Date(2026, 11, 21, 12).toDateString()
  );
  // Monday + 5 business days -> next Monday
  assert.equal(
    addBusinessDays(new Date(2026, 11, 14, 12), 5).toDateString(),
    new Date(2026, 11, 21, 12).toDateString()
  );
  // 0 days stays put
  assert.equal(
    addBusinessDays(new Date(2026, 11, 19, 12), 0).toDateString(),
    new Date(2026, 11, 19, 12).toDateString()
  );
});

test("shipsByLabel formats the business-day dispatch date", () => {
  const friday = new Date(2026, 11, 18, 10);
  assert.equal(
    shipsByLabel(1, friday),
    `Order today, ships by ${formatShipsByDate(new Date(2026, 11, 21, 10))}`
  );
  assert.match(shipsByLabel(15, friday), /^Order today, ships by [A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/);
  assert.match(shipsByLabel(NaN, friday), /^Order today, ships by /);
});
