import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("admin API client exposes the fulfilment, refund and dashboard endpoints with CSRF", () => {
  const api = read("src/lib/adminApi.ts");
  assert.match(api, /\/api\/admin\/orders\/dashboard/);
  assert.match(api, /\/fulfillment`/);
  assert.match(api, /\/refunds`/);
  assert.match(api, /method: "POST", csrfToken, body: input/);
  assert.match(api, /export type AdminFulfillmentTransitionInput/);
  assert.match(api, /notifyCustomer\?: boolean/);
  assert.match(api, /confirmOrderNumber\?: string/);
  assert.match(api, /amountCents: number/);
  assert.match(api, /providerReference: string/);
  assert.match(api, /allowedFulfillmentTransitions: AdminFulfillmentStatus\[\]/);
  assert.match(api, /events: AdminOrderEvent\[\]/);
  assert.match(api, /refunds: AdminOrderRefund\[\]/);
  assert.match(api, /filter\?: "" \| "LATE" \| "REFUND_DUE"/);
  assert.match(api, /dashboard: AdminOrderDashboard/);
});

test("admin orders list has status chips with counts, search, dispatch-by and alert badges", () => {
  const page = read("src/pages/admin/AdminOrdersPage.tsx");
  assert.match(page, /buildAdminOrderListQuery/);
  assert.match(page, /FULFILLMENT_STATUSES\.map/);
  assert.match(page, /type="button"[\s\S]*?aria-pressed=\{active\}/);
  assert.match(page, /chipCount\(chip\)/);
  assert.match(page, /counts\[chip\.filter\.status\]/);
  assert.match(page, /dashboard\?\.late/);
  assert.match(page, /dashboard\?\.refundDue/);
  assert.match(page, /placeholder="Order number or customer email…"/);
  assert.match(page, /Dispatch by/);
  assert.match(page, /LATE_BADGE_CLASS/);
  assert.match(page, /REFUND_DUE_BADGE_CLASS/);
  assert.match(page, /PARTIALLY_REFUNDED_BADGE_CLASS/);
  assert.match(page, /fulfillmentBadgeClass\(order\.fulfillmentStatus\)/);
  assert.match(page, /No orders found/);
  assert.doesNotMatch(page, /dangerouslySetInnerHTML/);
});

test("admin order detail shows stepper, next-step actions, tracking, refunds, history and emails", () => {
  const page = read("src/pages/admin/AdminOrderDetailPage.tsx");
  assert.match(page, /buildFulfillmentStepper/);
  assert.match(page, /allowedFulfillmentTransitions\.map/);
  assert.match(page, /AdminOrderFulfillmentForm/);
  assert.match(page, /AdminOrderRefundForm/);
  assert.match(page, /transitionActionLabel\(currentStatus, to\)/);
  assert.match(page, /aria-expanded=\{isActive\}/);

  // Tracking card.
  assert.match(page, /order\.carrier/);
  assert.match(page, /order\.trackingNumber/);
  assert.match(page, /isValidHttpsUrl\(order\.trackingUrl\)/);
  assert.match(page, /rel="noopener noreferrer"/);
  assert.match(page, /formatTrackingDate\(order\.expectedDeliveryDate\)/);

  // Refunds card.
  assert.match(page, /Total refunded/);
  assert.match(page, /order\.refunds\.map/);
  assert.match(page, /refund\.providerReference/);
  assert.match(page, /Refund due/);
  assert.match(page, /Partially refunded/);
  assert.match(page, /canRecordStandaloneRefund/);

  // History newest-first from the API with dual time zones and both notes.
  assert.match(page, /order\.events\.map/);
  assert.match(page, /formatEventTimeDual\(event\.createdAt\)/);
  assert.match(page, /event\.internalNote/);
  assert.match(page, /event\.customerNote/);
  assert.match(page, /adminEventActorLabel\(event\.actorType, event\.actorEmail\)/);
  assert.match(page, /eventMetadataLines\(event\.metadata\)/);

  // Emails with retry.
  assert.match(page, /adminEmailTypeLabel\(email\.type\)/);
  assert.match(page, /adminRetryOrderEmail\(order\.orderNumber, email\.id, csrfToken\)/);
  assert.match(page, /Retry email/);

  // Unpaid orders are explained, never offered buttons for a removed route.
  assert.match(page, /<UnpaidOrderNote order=\{order\} \/>/);
  assert.match(page, /cancelled automatically/);
  assert.doesNotMatch(page, /\}\/status`/);

  // Bench photos and the printable job card.
  assert.match(page, /<AdminOrderPhotos/);
  assert.match(page, /\/job-card/);
  assert.doesNotMatch(page, /dangerouslySetInnerHTML/);
});

test("fulfilment transition form collects every per-step required field", () => {
  const form = read("src/pages/admin/AdminOrderFulfillmentForm.tsx");
  assert.match(form, /adminTransitionOrderFulfillment/);
  assert.match(form, /useAdminAuth\(\)/);
  assert.match(form, /version: order\.version/);
  assert.match(form, /notifyCustomer/);
  assert.match(form, /defaultNotifyCustomer\(toStatus\)/);
  assert.match(form, /statusHasCustomerEmail\(toStatus\)/);
  assert.match(form, /maxLength=\{300\}/);
  assert.match(form, /maxLength=\{2000\}/);

  // SHIPPED: carrier list, tracking number pattern, optional dates, Other URL only.
  assert.match(form, /CARRIERS\.map/);
  assert.match(form, /isCarrier\(carrier\)/);
  assert.match(form, /isValidTrackingNumber\(trackingNumber\)/);
  assert.match(form, /carrier === "Other" && !isValidHttpsUrl\(trackingUrl\)/);
  assert.match(form, /if \(carrier === "Other"\) payload\.trackingUrl = trackingUrl\.trim\(\)/);
  assert.match(form, /expectedDeliveryDate < shippedDate/);
  assert.match(form, /payload\.shippedDate = shippedDate/);
  assert.match(form, /payload\.expectedDeliveryDate = expectedDeliveryDate/);

  // CANCELLED: reason 5-500 chars with optional category, plus typed order number.
  assert.match(form, /CANCELLATION_REASON_CATEGORIES\.map/);
  assert.match(form, /trimmedReason\.length < 5/);
  assert.match(form, /toStatus === "CANCELLED"/);
  assert.match(form, /if \(reasonCategory\) payload\.reasonCategory/);
  assert.match(form, /Reason category <span className="font-normal text-stone">\(optional\)<\/span>/);

  // ON_HOLD / RETURN_REQUESTED need a reason.
  assert.match(form, /toStatus === "ON_HOLD" \|\| toStatus === "RETURN_REQUESTED"/);
  assert.match(form, /Reason for hold/);
  assert.match(form, /Reason for return request/);

  // REFUNDED: amount, provider reference, note, typed confirmation.
  assert.match(form, /parseUsdToCents\(amountInput\)/);
  assert.match(form, /isValidProviderReference\(providerReference\)/);
  assert.match(form, /amountCents > remainingCents/);
  assert.match(form, /payload\.refund = \{/);
  assert.match(form, /if \(remainingCents <= 0\)/);

  assert.match(form, /matchesOrderNumberConfirmation\(/);
  assert.match(form, /confirmationMatches/);
  assert.match(form, /disabled=\{submitting \|\| \(needsConfirmation && !confirmationMatches\)\}/);
  assert.match(form, /err instanceof AdminApiError && err\.status === 409/);
  assert.match(form, /onReload/);
  assert.doesNotMatch(form, /dangerouslySetInnerHTML/);
});

test("standalone refund form requires confirmation and supports partial refunds", () => {
  const form = read("src/pages/admin/AdminOrderRefundForm.tsx");
  assert.match(form, /adminRecordOrderRefund/);
  assert.match(form, /remainingCents/);
  assert.match(form, /amountCents > remainingCents/);
  assert.match(form, /isValidProviderReference\(providerReference\)/);
  assert.match(form, /matchesOrderNumberConfirmation/);
  assert.match(form, /confirmOrderNumber: confirmOrderNumber\.trim\(\)/);
  assert.match(form, /version: order\.version/);
  assert.match(form, /notifyCustomer/);
  assert.match(form, /err instanceof AdminApiError && err\.status === 409/);
  assert.match(form, /disabled=\{submitting \|\| !confirmationMatches \|\| remainingCents <= 0\}/);
  assert.doesNotMatch(form, /dangerouslySetInnerHTML/);
});

test("admin dashboard action chips link to filtered order lists and /admin renders it", () => {
  const dashboard = read("src/pages/admin/AdminDashboardPage.tsx");
  assert.match(dashboard, /adminGetOrderDashboard/);
  for (const label of ["Accept orders", "Ship orders", "Late", "Refunds due"]) {
    assert.match(dashboard, new RegExp(`label: "${label}"`));
  }
  assert.match(dashboard, /\/admin\/orders\?fulfillmentStatus=PLACED/);
  assert.match(dashboard, /\/admin\/orders\?fulfillmentStatus=READY_TO_SHIP/);
  assert.match(dashboard, /\/admin\/orders\?filter=LATE/);
  assert.match(dashboard, /\/admin\/orders\?filter=REFUND_DUE/);

  const app = read("src/App.tsx");
  assert.match(app, /const AdminDashboardPage = lazy/);
  assert.match(app, /<Route index element=\{<AdminDashboardPage \/>\} \/>/);
  assert.match(app, /<Route path="\/track" element=\{<TrackPage \/>\} \/>/);
  assert.match(app, /<Route path="\/track\/:token" element=\{<TrackPage \/>\} \/>/);

  const shell = read("src/components/AdminShell.tsx");
  assert.match(shell, /\{ label: "Home", to: "\/admin", icon: "home", end: true \}/);
});

test("/track page is noindex and renders only safe customer-facing fields", () => {
  const page = read("src/pages/TrackPage.tsx");
  const api = read("src/lib/trackingApi.ts");

  assert.match(page, /useDocumentTitle\([\s\S]*?\{ noindex: true \}/);
  assert.match(page, /lookupTrackingOrder/);
  assert.match(page, /fetchTrackingOrderByToken/);
  assert.match(api, /\/api\/track\/lookup/);
  assert.match(api, /\/api\/track\/\$\{encodeURIComponent\(token\)\}/);

  // Lookup form.
  assert.match(page, /Order number/);
  assert.match(page, /Email address/);
  assert.match(page, /normalizeOrderNumber\(orderNumber\)/);
  assert.match(page, /role="alert"/);

  // Vertical timeline with midnight line, blue/serenity current step, customer notes.
  assert.match(page, /border-l border-midnight\/30/);
  assert.match(page, /border-blue bg-serenity/);
  assert.match(page, /aria-current=\{isCurrent \? "step" : undefined\}/);
  assert.match(page, /formatPlacedDate\(entry\.date\)/);
  assert.match(page, /entry\.note/);

  // Items with images and options.
  assert.match(page, /item\.imageUrl/);
  assert.match(page, /item\.productName/);
  assert.match(page, /item\.ringSize/);
  assert.match(page, /parseOrderOptions\(item\.selectedOptions\)/);
  assert.match(page, /item\.engravingText/);

  // Tracking details with a safe external button.
  assert.match(page, /order\.tracking\.carrier/);
  assert.match(page, /order\.tracking\.trackingNumber/);
  assert.match(page, /isValidHttpsUrl\(order\.tracking\.trackingUrl\)/);
  assert.match(page, /formatTrackingDate\(order\.tracking\.expectedDeliveryDate\)/);
  assert.match(page, /target="_blank"/);
  assert.match(page, /rel="noopener noreferrer"/);
  assert.match(page, /Track shipment/);

  // No address, phone, email or payment fields are read or rendered.
  assert.doesNotMatch(page, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(
    page,
    /order\.(email|phone|addressLine1|addressLine2|postalCode|paymentStatus|paidAt|totalCents|razorpay)/
  );
  assert.doesNotMatch(api, /paymentStatus|totalCents|addressLine|postalCode|razorpay/);
  const trackingOrderType = api.match(/export type TrackingOrder = \{([\s\S]*?)\};/);
  assert.ok(trackingOrderType, "TrackingOrder type should be exported");
  assert.deepEqual(
    [...trackingOrderType[1].matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1]),
    [
      "orderNumber",
      "placedAt",
      "currentStatus",
      "currentStatusLabel",
      "items",
      "timeline",
      "photos",
      "tracking",
    ]
  );
});

test("Track your order links exist in the footer, header and order confirmation page", () => {
  const footer = read("src/components/Footer.tsx");
  assert.match(footer, /\{ to: "\/track", label: "Track your order" \}/);

  const header = read("src/components/Header.tsx");
  assert.match(header, /const isTrackActive = pathname === "\/track" \|\| pathname\.startsWith\("\/track\/"\)/);
  assert.match(header, /\{\s*key: "track",\s*label: "Track your order",\s*to: "\/track",/);
  assert.match(header, /\{ label: "Track your order", to: "\/track" \}/);
  assert.match(header, /to="\/track"[\s\S]*?Track order\s*<\/Link>/);

  const confirmation = read("src/pages/OrderConfirmationPage.tsx");
  assert.match(confirmation, /Fulfilment status/);
  assert.match(confirmation, /fulfillmentStatusLabel\(order\.fulfillmentStatus\)/);
  assert.match(confirmation, /<Link to=\{order\.trackingPath \|\| "\/track"\} className="btn-primary">/);
});

test("cart and checkout use actionable empty states and mobile-safe form sizing", () => {
  const cart = read("src/pages/CartPage.tsx");
  assert.match(cart, /Your bag is empty/);
  assert.match(cart, /Browse by shape/);

  const checkout = read("src/pages/CheckoutPage.tsx");
  assert.match(checkout, /Add a ring before checkout/);
  assert.match(checkout, /View bag/);

  const css = read("src/index.css");
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /scroll-margin-top:\s*6rem/);
});
