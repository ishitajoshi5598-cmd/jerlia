import test from "node:test";
import assert from "node:assert/strict";
import {
  FULFILLMENT_STATUSES,
  adminEmailTypeLabel,
  adminEventActorLabel,
  adminEventTypeLabel,
  buildFulfillmentStepper,
  cancellationReasonLabel,
  defaultNotifyCustomer,
  eventMetadataLines,
  formatCentsForAmountInput,
  formatEventTimeDual,
  formatTrackingDate,
  formatUsdCents,
  fulfillmentStatusLabel,
  isCarrier,
  isValidHttpsUrl,
  isValidProviderReference,
  isValidTrackingNumber,
  matchesOrderNumberConfirmation,
  normalizeOrderNumber,
  parseUsdToCents,
  statusHasCustomerEmail,
  transitionActionLabel,
} from "../src/lib/fulfillment.ts";
import {
  fulfillmentBadgeClass,
  paymentBadgeClass,
  statusBadgeClass,
} from "../src/lib/adminUi.ts";

const summary = (steps) => steps.map((step) => `${step.status}:${step.state}`);

test("stepper marks prior stages done, current stage current, later stages upcoming", () => {
  assert.deepEqual(summary(buildFulfillmentStepper("IN_PRODUCTION", [])), [
    "PLACED:done",
    "ACCEPTED:done",
    "IN_PRODUCTION:current",
    "QUALITY_CHECK:upcoming",
    "READY_TO_SHIP:upcoming",
    "SHIPPED:upcoming",
    "DELIVERED:upcoming",
  ]);
  assert.deepEqual(summary(buildFulfillmentStepper("PLACED")), [
    "PLACED:current",
    "ACCEPTED:upcoming",
    "IN_PRODUCTION:upcoming",
    "QUALITY_CHECK:upcoming",
    "READY_TO_SHIP:upcoming",
    "SHIPPED:upcoming",
    "DELIVERED:upcoming",
  ]);
  // Exception statuses use the reached history instead of a linear index.
  assert.deepEqual(summary(buildFulfillmentStepper("ON_HOLD", ["PLACED", "ACCEPTED"])), [
    "PLACED:done",
    "ACCEPTED:done",
    "IN_PRODUCTION:upcoming",
    "QUALITY_CHECK:upcoming",
    "READY_TO_SHIP:upcoming",
    "SHIPPED:upcoming",
    "DELIVERED:upcoming",
  ]);
  assert.deepEqual(
    summary(
      buildFulfillmentStepper("CANCELLED", ["PLACED", "ACCEPTED", "IN_PRODUCTION", "CANCELLED"])
    ),
    [
      "PLACED:done",
      "ACCEPTED:done",
      "IN_PRODUCTION:done",
      "QUALITY_CHECK:upcoming",
      "READY_TO_SHIP:upcoming",
      "SHIPPED:upcoming",
      "DELIVERED:upcoming",
    ]
  );
  assert.deepEqual(summary(buildFulfillmentStepper(null, [])).every((s) => s.endsWith(":upcoming")), true);
});

test("notify-customer default is on only for the five customer email steps", () => {
  const expectedOn = new Set(["ACCEPTED", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"]);
  for (const status of FULFILLMENT_STATUSES) {
    assert.equal(defaultNotifyCustomer(status), expectedOn.has(status), status);
    assert.equal(statusHasCustomerEmail(status), expectedOn.has(status), status);
  }
});

test("action labels follow the transition context", () => {
  assert.equal(transitionActionLabel("PLACED", "ACCEPTED"), "Accept order");
  assert.equal(transitionActionLabel("ACCEPTED", "IN_PRODUCTION"), "Start production");
  assert.equal(transitionActionLabel("READY_TO_SHIP", "SHIPPED"), "Mark as shipped");
  assert.equal(transitionActionLabel("PLACED", "ON_HOLD"), "Put on hold");
  assert.equal(transitionActionLabel("ON_HOLD", "CANCELLED"), "Cancel order");
  assert.equal(transitionActionLabel("ON_HOLD", "ACCEPTED"), "Resume: Accepted");
  assert.equal(transitionActionLabel("RETURN_REQUESTED", "DELIVERED"), "Withdraw return request");
  assert.equal(transitionActionLabel("DELIVERED", "RETURN_REQUESTED"), "Request return");
  assert.equal(transitionActionLabel("CANCELLED", "REFUNDED"), "Record refund");
});

test("USD amount input parsing and formatting stay in integer cents", () => {
  assert.equal(parseUsdToCents("12.34"), 1234);
  assert.equal(parseUsdToCents("$1,234.5"), 123450);
  assert.equal(parseUsdToCents(" 0.99 "), 99);
  assert.equal(parseUsdToCents("100"), 10000);
  assert.equal(parseUsdToCents("0"), null);
  assert.equal(parseUsdToCents("0.00"), null);
  assert.equal(parseUsdToCents("-5"), null);
  assert.equal(parseUsdToCents("1.234"), null);
  assert.equal(parseUsdToCents("12."), null);
  assert.equal(parseUsdToCents("abc"), null);
  assert.equal(parseUsdToCents(""), null);
  assert.equal(formatCentsForAmountInput(123456), "1234.56");
  assert.equal(formatCentsForAmountInput(-5), "0.00");
  assert.equal(formatUsdCents(123456), "$1,234.56");
});

test("tracking, provider reference and URL validators match the server rules", () => {
  assert.equal(isValidTrackingNumber("1Z999AA1"), true);
  assert.equal(isValidTrackingNumber("A-123"), true);
  assert.equal(isValidTrackingNumber("12345"), true);
  assert.equal(isValidTrackingNumber("1234"), false);
  assert.equal(isValidTrackingNumber("A".repeat(40)), true);
  assert.equal(isValidTrackingNumber("A".repeat(41)), false);
  assert.equal(isValidTrackingNumber("12345 678"), false);
  assert.equal(isValidTrackingNumber("12345_678"), false);

  assert.equal(isValidProviderReference("rfnd_ABC-1"), true);
  assert.equal(isValidProviderReference("abcd"), true);
  assert.equal(isValidProviderReference("abc"), false);
  assert.equal(isValidProviderReference("rfnd.123"), false);
  assert.equal(isValidProviderReference("a".repeat(64)), true);
  assert.equal(isValidProviderReference("a".repeat(65)), false);

  assert.equal(isValidHttpsUrl("https://tools.usps.com/go/TrackConfirmAction?t=1"), true);
  assert.equal(isValidHttpsUrl("http://example.com/track"), false);
  assert.equal(isValidHttpsUrl("javascript:alert(1)"), false);
  assert.equal(isValidHttpsUrl("not a url"), false);

  assert.equal(isCarrier("DHL Express"), true);
  assert.equal(isCarrier("Other"), true);
  assert.equal(isCarrier("Royal Mail"), false);
});

test("order number confirmation is exact after trimming", () => {
  assert.equal(normalizeOrderNumber("  jer-ab12cd34ef "), "JER-AB12CD34EF");
  assert.equal(matchesOrderNumberConfirmation(" JER-AB12CD34EF ", "JER-AB12CD34EF"), true);
  assert.equal(matchesOrderNumberConfirmation("jer-ab12cd34ef", "JER-AB12CD34EF"), false);
  assert.equal(matchesOrderNumberConfirmation("JER-OTHER", "JER-AB12CD34EF"), false);
  assert.equal(matchesOrderNumberConfirmation("", "JER-AB12CD34EF"), false);
});

test("dates format without timezone drift and events show IST and US Eastern", () => {
  assert.equal(formatTrackingDate("2026-12-25"), "Dec 25, 2026");
  assert.equal(formatTrackingDate("2026-01-01"), "Jan 1, 2026");
  assert.equal(formatTrackingDate(null), "");
  assert.equal(formatTrackingDate("not-a-date"), "not-a-date");

  const winter = formatEventTimeDual("2026-01-15T12:00:00.000Z");
  assert.equal(winter.ist, "Jan 15, 2026, 5:30 PM IST");
  assert.equal(winter.eastern, "Jan 15, 2026, 7:00 AM ET");
  const summer = formatEventTimeDual("2026-07-15T12:00:00.000Z");
  assert.equal(summer.ist, "Jul 15, 2026, 5:30 PM IST");
  assert.equal(summer.eastern, "Jul 15, 2026, 8:00 AM ET");
  assert.deepEqual(formatEventTimeDual("bad"), { ist: "", eastern: "" });
});

test("history metadata renders only allow-listed fields and never leaks secrets", () => {
  const lines = eventMetadataLines({
    carrier: "UPS",
    trackingNumber: "1Z999",
    expectedDeliveryDate: "2026-12-25",
    reasonCategory: "CUSTOMER_REQUEST",
    reason: "Customer changed mind",
    amountCents: 1234,
    totalRefundedCents: 5000,
    emailType: "ORDER_ACCEPTED",
    secret: "do-not-show",
    razorpayPaymentId: "pay_123",
    customerEmail: "buyer@example.com",
  });
  assert.deepEqual(lines, [
    "Carrier: UPS",
    "Tracking number: 1Z999",
    "Expected delivery: Dec 25, 2026",
    "Reason category: Customer request",
    "Reason: Customer changed mind",
    "Refund amount: $12.34",
    "Total refunded: $50.00",
    "Email: Customer accepted notification",
  ]);
  const joined = lines.join(" ");
  assert.equal(joined.includes("do-not-show"), false);
  assert.equal(joined.includes("pay_123"), false);
  assert.equal(joined.includes("buyer@example.com"), false);
  assert.deepEqual(eventMetadataLines(null), []);
  assert.deepEqual(eventMetadataLines("string"), []);
  assert.deepEqual(eventMetadataLines([1, 2]), []);
});

test("labels and badges cover all fulfilment statuses and new email types", () => {
  assert.equal(fulfillmentStatusLabel("IN_PRODUCTION"), "In production");
  assert.equal(fulfillmentStatusLabel("RETURN_REQUESTED"), "Return requested");
  assert.equal(fulfillmentStatusLabel(null), "Not placed");
  assert.equal(cancellationReasonLabel("OUT_OF_STOCK"), "Out of stock");
  assert.equal(cancellationReasonLabel("CUSTOM"), "CUSTOM");

  for (const status of FULFILLMENT_STATUSES) {
    assert.ok(fulfillmentBadgeClass(status).length > 0, status);
    assert.notEqual(fulfillmentStatusLabel(status), status);
  }
  assert.notEqual(fulfillmentBadgeClass("DELIVERED"), fulfillmentBadgeClass("REFUNDED"));
  assert.ok(statusBadgeClass("PENDING").length > 0);
  assert.ok(paymentBadgeClass("PAID").length > 0);

  assert.equal(adminEmailTypeLabel("ORDER_ACCEPTED"), "Customer accepted notification");
  assert.equal(adminEmailTypeLabel("ORDER_DELIVERED"), "Customer delivered notification");
  assert.equal(adminEmailTypeLabel("ORDER_CANCELLED"), "Customer cancellation notification");
  assert.equal(adminEmailTypeLabel("REFUND_RECORDED"), "Customer refund notification");
  assert.equal(adminEmailTypeLabel("ORDER_SHIPPED"), "Customer shipped notification");
  assert.equal(adminEmailTypeLabel("SOMETHING_NEW"), "SOMETHING_NEW");

  assert.equal(adminEventTypeLabel("TRACKING_UPDATED"), "Tracking updated");
  assert.equal(adminEventTypeLabel("AUTO_CANCELLED"), "Auto-cancelled");
  assert.equal(adminEventActorLabel("ADMIN", "ops@jerlia.com"), "Admin (ops@jerlia.com)");
  assert.equal(adminEventActorLabel("ADMIN", null), "Admin");
  assert.equal(adminEventActorLabel("SYSTEM"), "System");
  assert.equal(adminEventActorLabel("WEBHOOK"), "Payment webhook");
});
