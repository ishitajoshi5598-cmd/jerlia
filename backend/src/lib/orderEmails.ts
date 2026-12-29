import { OrderEmailStatus, OrderEmailType, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { MailConfigurationError, safeMailError, sendMail } from "./mailer";
import { formatEngravingLabel, formatOrderOptionLine, parseOrderOptionSnapshots } from "./productOptions";
import { isValidHttpsUrl } from "./fulfillmentState";
import { buildTrackingUrl } from "./trackingToken";
import { describeSize } from "./categories";

export const PAID_ORDER_EMAIL_TYPES: OrderEmailType[] = ["ORDER_RECEIPT", "ADMIN_PAID_ALERT"];
export const SHIPPED_ORDER_EMAIL_TYPE: OrderEmailType = "ORDER_SHIPPED";

export type OrderWithItems = Prisma.OrderGetPayload<{ include: { items: true } }>;

export type RenderableOrderEvent = {
  customerNote: string | null;
  metadata: Prisma.JsonValue | null;
  createdAt?: Date;
};

export const orderEmailSelect = {
  id: true,
  type: true,
  status: true,
  orderEventId: true,
  attempts: true,
  lastAttemptAt: true,
  sentAt: true,
  lastError: true,
  createdAt: true,
} satisfies Prisma.OrderEmailSelect;

type OrderEmailRecord = Prisma.OrderEmailGetPayload<{ select: typeof orderEmailSelect }>;
type Tx = Prisma.TransactionClient;

const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function formatUsd(cents: number): string {
  return usdFormatter.format(cents / 100);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return ch;
    }
  });
}

function shippingAddressLines(order: OrderWithItems): string[] {
  return [
    order.customerName,
    order.addressLine1,
    ...(order.addressLine2 ? [order.addressLine2] : []),
    `${order.city}${order.state ? `, ${order.state}` : ""} ${order.postalCode}`,
    order.country,
  ];
}

function orderItemDetailLines(item: OrderWithItems["items"][number]): string[] {
  const engraving = formatEngravingLabel(item.engravingText);
  return [
    ...parseOrderOptionSnapshots(item.selectedOptions).map(formatOrderOptionLine),
    ...(engraving ? [engraving] : []),
  ];
}

function sizeSuffix(item: OrderWithItems["items"][number]): string {
  const described = describeSize(item.sizeType, item.ringSize);
  return described ? ` (${described})` : "";
}

function sizeHtml(item: OrderWithItems["items"][number]): string {
  const described = describeSize(item.sizeType, item.ringSize);
  return described
    ? `<br /><span style="font-size:12px;color:#6b6358;">${escapeHtml(described)}</span>`
    : "";
}

function itemsText(order: OrderWithItems): string {
  return order.items
    .map((item) => {
      const details = orderItemDetailLines(item);
      const detailsText = details.length > 0 ? ` — ${details.join(", ")}` : "";
      return `- ${item.productName}${sizeSuffix(item)}${detailsText} x ${item.quantity}: ${formatUsd(
        item.lineTotalCents
      )}`;
    })
    .join("\n");
}

function totalsText(order: OrderWithItems): string {
  const lines = [`Subtotal: ${formatUsd(order.subtotalCents)}`];
  if (order.shippingCents !== null) lines.push(`Shipping: ${formatUsd(order.shippingCents)}`);
  if (order.importDutyCents !== null) lines.push(`US import duties included: ${formatUsd(order.importDutyCents)}`);
  lines.push(`Total paid: ${formatUsd(order.totalCents)} ${order.currency}`);
  return lines.join("\n");
}

function emailFrame(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px;background:#fcfaf6;color:#1c1a17;font-family:'Hanken Grotesk','Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #ddd6c9;padding:32px;">
    <p style="margin:0 0 24px;font-size:22px;letter-spacing:0.08em;">JERLIA</p>
    ${bodyHtml}
    <p style="margin:32px 0 0;font-size:12px;color:#6b6358;border-top:1px solid #ddd6c9;padding-top:16px;">Jerlia · Prices in USD</p>
  </div>
</body>
</html>`;
}

function renderReceipt(order: OrderWithItems): { subject: string; text: string; html: string } {
  const address = shippingAddressLines(order);
  const paymentLine = order.razorpayPaymentId ? `Payment reference: ${order.razorpayPaymentId}` : "";
  const text = [
    `Thank you for your order, ${order.customerName}.`,
    "",
    `Order number: ${order.orderNumber}`,
    `Payment status: PAID`,
    paymentLine,
    "",
    "Items:",
    itemsText(order),
    "",
    totalsText(order),
    "",
    "Shipping address:",
    ...address,
    "",
    "We will email you again when your order ships.",
  ]
    .filter((line, index, lines) => !(line === "" && lines[index - 1] === ""))
    .join("\n");

  const rows = order.items
    .map((item) => {
      const details = orderItemDetailLines(item);
      const detailsHtml =
        details.length > 0
          ? `<br /><span style="font-size:12px;color:#6b6358;">${details.map(escapeHtml).join("<br />")}</span>`
          : "";
      return `<tr>
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;">${escapeHtml(item.productName)}${sizeHtml(item)}${detailsHtml}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;text-align:right;">${item.quantity}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;text-align:right;">${formatUsd(item.lineTotalCents)}</td>
      </tr>`;
    })
    .join("");

  const html = emailFrame(
    `Receipt for order ${order.orderNumber}`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">Your order is confirmed</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Thank you for your order, ${escapeHtml(order.customerName)}.</p>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;"><strong>Order number:</strong> ${escapeHtml(order.orderNumber)}<br />
    <strong>Payment status:</strong> PAID${order.razorpayPaymentId ? `<br /><strong>Payment reference:</strong> ${escapeHtml(order.razorpayPaymentId)}` : ""}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin:0 0 16px;">${rows}</table>
    <div style="font-size:14px;line-height:1.8;">
      <div>Subtotal: ${formatUsd(order.subtotalCents)}</div>
      ${order.shippingCents !== null ? `<div>Shipping: ${formatUsd(order.shippingCents)}</div>` : ""}
      ${order.importDutyCents !== null ? `<div>US import duties included: ${formatUsd(order.importDutyCents)}</div>` : ""}
      <div style="border-top:1px solid #1c1a17;margin-top:6px;padding-top:6px;"><strong>Total paid: ${formatUsd(order.totalCents)} ${escapeHtml(order.currency)}</strong></div>
    </div>
    <p style="margin:20px 0 4px;font-size:14px;"><strong>Shipping address</strong></p>
    <p style="margin:0;font-size:14px;line-height:1.6;">${address.map(escapeHtml).join("<br />")}</p>
    <p style="margin:20px 0 0;font-size:14px;line-height:1.6;">We will email you again when your order ships.</p>`
  );

  return { subject: `Your Jerlia receipt for order ${order.orderNumber}`, text, html };
}

function renderAdminPaidAlert(order: OrderWithItems): { subject: string; text: string; html: string } {
  const address = shippingAddressLines(order);
  const text = [
    `A new order has been paid: ${order.orderNumber}`,
    "",
    `Customer: ${order.customerName}`,
    `Email: ${order.email}`,
    `Phone: ${order.phone}`,
    order.razorpayPaymentId ? `Payment reference: ${order.razorpayPaymentId}` : "",
    "",
    "Items:",
    itemsText(order),
    "",
    totalsText(order),
    "",
    "Shipping address:",
    ...address,
  ]
    .filter((line) => line !== "")
    .join("\n");

  const rows = order.items
    .map((item) => {
      const details = orderItemDetailLines(item);
      const detailsHtml =
        details.length > 0
          ? `<br /><span style="font-size:12px;color:#6b6358;">${details.map(escapeHtml).join("<br />")}</span>`
          : "";
      return `<tr>
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;">${escapeHtml(item.productName)}${sizeSuffix(item)}${detailsHtml}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;text-align:right;">${item.quantity}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;text-align:right;">${formatUsd(item.lineTotalCents)}</td>
      </tr>`;
    })
    .join("");

  const html = emailFrame(
    `New paid order ${order.orderNumber}`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">New paid order</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;"><strong>${escapeHtml(order.orderNumber)}</strong> · ${formatUsd(order.totalCents)} ${escapeHtml(order.currency)}</p>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">${escapeHtml(order.customerName)}<br />${escapeHtml(order.email)}<br />${escapeHtml(order.phone)}${order.razorpayPaymentId ? `<br /><strong>Payment reference:</strong> ${escapeHtml(order.razorpayPaymentId)}` : ""}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin:0 0 16px;">${rows}</table>
    <p style="margin:0 0 4px;font-size:14px;"><strong>Shipping address</strong></p>
    <p style="margin:0;font-size:14px;line-height:1.6;">${address.map(escapeHtml).join("<br />")}</p>`
  );

  return { subject: `New paid order ${order.orderNumber}`, text, html };
}

function metadataRecord(event: RenderableOrderEvent | null | undefined): Record<string, unknown> {
  if (!event || !event.metadata || typeof event.metadata !== "object" || Array.isArray(event.metadata)) {
    return {};
  }
  return event.metadata as Record<string, unknown>;
}

function refundAmountCents(event: RenderableOrderEvent | null | undefined): number | null {
  const value = metadataRecord(event).amountCents;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function customerNoteTextLines(event: RenderableOrderEvent | null | undefined): string[] {
  const note = event?.customerNote?.trim();
  if (!note) return [];
  return ["", `Message from Jerlia: ${note}`];
}

function customerNoteHtml(event: RenderableOrderEvent | null | undefined): string {
  const note = event?.customerNote?.trim();
  if (!note) return "";
  return `<div style="margin:0 0 16px;padding:12px 14px;border-left:3px solid #7a6937;background:#faf7f0;font-size:14px;line-height:1.6;"><strong>Message from Jerlia</strong><br />${escapeHtml(
    note
  ).replace(/\r?\n/g, "<br />")}</div>`;
}

function trackOrderUrl(order: OrderWithItems): string | null {
  return buildTrackingUrl(order.id);
}

function trackOrderTextLines(order: OrderWithItems): string[] {
  const url = trackOrderUrl(order);
  return url ? ["", `Track your order: ${url}`] : [];
}

function trackOrderButtonHtml(order: OrderWithItems): string {
  const url = trackOrderUrl(order);
  if (!url) return "";
  return `<p style="margin:20px 0 8px;font-size:14px;"><a href="${escapeHtml(
    url
  )}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;background:#2f2607;color:#faf7f0;text-decoration:none;border:1px solid #7a6937;letter-spacing:0.12em;text-transform:uppercase;font-size:12px;font-weight:bold;">Track your order</a></p>`;
}

function externalTrackingUrl(order: OrderWithItems): string | null {
  const url = order.trackingUrl?.trim();
  return url && isValidHttpsUrl(url) ? url : null;
}

function externalTrackingButtonHtml(order: OrderWithItems): string {
  const url = externalTrackingUrl(order);
  if (!url) return "";
  return `<p style="margin:12px 0 8px;font-size:14px;"><a href="${escapeHtml(
    url
  )}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 18px;background:#7a6937;color:#faf7f0;text-decoration:none;border:1px solid #3d320a;letter-spacing:0.12em;text-transform:uppercase;font-size:12px;font-weight:bold;">Track shipment</a></p>`;
}

function renderShipped(order: OrderWithItems, event?: RenderableOrderEvent | null): { subject: string; text: string; html: string } {
  const address = shippingAddressLines(order);
  const trackingParts: string[] = [];
  if (order.carrier) trackingParts.push(`Carrier: ${order.carrier}`);
  if (order.trackingNumber) trackingParts.push(`Tracking number: ${order.trackingNumber}`);
  const trackingUrl = externalTrackingUrl(order);
  if (trackingUrl) trackingParts.push(`Track shipment: ${trackingUrl}`);
  const trackingText = trackingParts.join("\n");
  const trackingHtml = trackingParts
    .filter((part) => !part.startsWith("Track shipment:"))
    .map(escapeHtml)
    .join("<br />");

  const text = [
    `Hello ${order.customerName},`,
    "",
    `Your Jerlia order ${order.orderNumber} has shipped.`,
    trackingText,
    ...customerNoteTextLines(event),
    "",
    "Items:",
    itemsText(order),
    "",
    "Shipping address:",
    ...address,
    ...trackOrderTextLines(order),
  ]
    .filter((line, index, lines) => !(line === "" && lines[index - 1] === ""))
    .join("\n");

  const html = emailFrame(
    `Your order ${order.orderNumber} has shipped`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">Your order has shipped</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Hello ${escapeHtml(order.customerName)}, your Jerlia order <strong>${escapeHtml(order.orderNumber)}</strong> has shipped.</p>
    ${trackingHtml ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;">${trackingHtml}</p>` : ""}
    ${externalTrackingButtonHtml(order)}
    ${customerNoteHtml(event)}
    <p style="margin:0 0 4px;font-size:14px;"><strong>Items</strong></p>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.7;">${order.items
      .map((item) => {
        const details = orderItemDetailLines(item);
        const detailsHtml =
          details.length > 0 ? ` — ${details.map(escapeHtml).join(", ")}` : "";
        return `${escapeHtml(item.productName)}${sizeSuffix(item)}${detailsHtml} x ${item.quantity}`;
      })
      .join("<br />")}</p>
    <p style="margin:0 0 4px;font-size:14px;"><strong>Shipping address</strong></p>
    <p style="margin:0;font-size:14px;line-height:1.6;">${address.map(escapeHtml).join("<br />")}</p>
    ${trackOrderButtonHtml(order)}`
  );

  return { subject: `Your Jerlia order ${order.orderNumber} has shipped`, text, html };
}

function renderAccepted(order: OrderWithItems, event?: RenderableOrderEvent | null): { subject: string; text: string; html: string } {
  const text = [
    `Hello ${order.customerName},`,
    "",
    `Good news — your Jerlia order ${order.orderNumber} has been accepted and is now being prepared.`,
    ...customerNoteTextLines(event),
    ...trackOrderTextLines(order),
  ]
    .filter((line, index, lines) => !(line === "" && lines[index - 1] === ""))
    .join("\n");

  const html = emailFrame(
    `Your order ${order.orderNumber} has been accepted`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">Your order has been accepted</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Hello ${escapeHtml(order.customerName)}, good news — your Jerlia order <strong>${escapeHtml(order.orderNumber)}</strong> has been accepted and is now being prepared.</p>
    ${customerNoteHtml(event)}
    ${trackOrderButtonHtml(order)}`
  );

  return { subject: `Your Jerlia order ${order.orderNumber} has been accepted`, text, html };
}

function renderDelivered(order: OrderWithItems, event?: RenderableOrderEvent | null): { subject: string; text: string; html: string } {
  const text = [
    `Hello ${order.customerName},`,
    "",
    `Your Jerlia order ${order.orderNumber} has been delivered.`,
    ...customerNoteTextLines(event),
    ...trackOrderTextLines(order),
  ]
    .filter((line, index, lines) => !(line === "" && lines[index - 1] === ""))
    .join("\n");

  const html = emailFrame(
    `Your order ${order.orderNumber} has been delivered`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">Your order has been delivered</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Hello ${escapeHtml(order.customerName)}, your Jerlia order <strong>${escapeHtml(order.orderNumber)}</strong> has been delivered.</p>
    ${customerNoteHtml(event)}
    ${trackOrderButtonHtml(order)}`
  );

  return { subject: `Your Jerlia order ${order.orderNumber} has been delivered`, text, html };
}

function renderCancelled(order: OrderWithItems, event?: RenderableOrderEvent | null): { subject: string; text: string; html: string } {
  const visibleReason = event?.customerNote?.trim() || null;
  const refundLine =
    order.paymentStatus === "PAID"
      ? "This order was paid. Your refund will follow separately."
      : null;
  const text = [
    `Hello ${order.customerName},`,
    "",
    `Your Jerlia order ${order.orderNumber} has been cancelled.`,
    visibleReason ? `Reason: ${visibleReason}` : "",
    refundLine ?? "",
    ...trackOrderTextLines(order),
  ]
    .filter((line, index, lines) => !(line === "" && lines[index - 1] === ""))
    .join("\n");

  const html = emailFrame(
    `Your order ${order.orderNumber} has been cancelled`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">Your order has been cancelled</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Hello ${escapeHtml(order.customerName)}, your Jerlia order <strong>${escapeHtml(order.orderNumber)}</strong> has been cancelled.</p>
    ${
      visibleReason
        ? `<div style="margin:0 0 16px;padding:12px 14px;border-left:3px solid #7a6937;background:#faf7f0;font-size:14px;line-height:1.6;"><strong>Reason</strong><br />${escapeHtml(
            visibleReason
          ).replace(/\r?\n/g, "<br />")}</div>`
        : ""
    }
    ${refundLine ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;">${escapeHtml(refundLine)}</p>` : ""}
    ${trackOrderButtonHtml(order)}`
  );

  return { subject: `Your Jerlia order ${order.orderNumber} has been cancelled`, text, html };
}

function renderRefundRecorded(order: OrderWithItems, event?: RenderableOrderEvent | null): { subject: string; text: string; html: string } {
  const amountCents = refundAmountCents(event);
  const amountLine =
    amountCents !== null
      ? `A refund of ${formatUsd(amountCents)} has been recorded for your Jerlia order ${order.orderNumber}.`
      : `A refund has been recorded for your Jerlia order ${order.orderNumber}.`;
  const amountHtml =
    amountCents !== null
      ? `A refund of <strong>${escapeHtml(formatUsd(amountCents))}</strong> has been recorded for your Jerlia order <strong>${escapeHtml(order.orderNumber)}</strong>.`
      : `A refund has been recorded for your Jerlia order <strong>${escapeHtml(order.orderNumber)}</strong>.`;
  const text = [
    `Hello ${order.customerName},`,
    "",
    amountLine,
    ...customerNoteTextLines(event),
    ...trackOrderTextLines(order),
  ]
    .filter((line, index, lines) => !(line === "" && lines[index - 1] === ""))
    .join("\n");

  const html = emailFrame(
    `Refund recorded for order ${order.orderNumber}`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">Refund recorded</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Hello ${escapeHtml(order.customerName)}, ${amountHtml}</p>
    ${customerNoteHtml(event)}
    ${trackOrderButtonHtml(order)}`
  );

  return { subject: `Refund recorded for order ${order.orderNumber}`, text, html };
}

export function renderOrderEmail(
  type: OrderEmailType,
  order: OrderWithItems,
  event?: RenderableOrderEvent | null
): { subject: string; text: string; html: string } {
  switch (type) {
    case "ORDER_RECEIPT":
      return renderReceipt(order);
    case "ADMIN_PAID_ALERT":
      return renderAdminPaidAlert(order);
    case "ORDER_SHIPPED":
      return renderShipped(order, event);
    case "ORDER_ACCEPTED":
      return renderAccepted(order, event);
    case "ORDER_DELIVERED":
      return renderDelivered(order, event);
    case "ORDER_CANCELLED":
      return renderCancelled(order, event);
    case "REFUND_RECORDED":
      return renderRefundRecorded(order, event);
  }
}

function resolveRecipient(type: OrderEmailType, order: OrderWithItems): string {
  if (type === "ADMIN_PAID_ALERT") {
    const alertEmail = process.env.STORE_ALERT_EMAIL?.trim() ?? "";
    if (!alertEmail) throw new MailConfigurationError("STORE_ALERT_EMAIL is not configured");
    return alertEmail;
  }
  const customerEmail = order.email.trim();
  if (!customerEmail) throw new MailConfigurationError("Customer email is missing");
  return customerEmail;
}

export async function queueOrderEmailsInTx(
  tx: Tx,
  orderId: number,
  types: OrderEmailType[],
  orderEventId?: number | null
): Promise<void> {
  await tx.orderEmail.createMany({
    data: types.map((type) => ({ orderId, type, orderEventId: orderEventId ?? null })),
    skipDuplicates: true,
  });
}

function serializeEmail(email: OrderEmailRecord) {
  return {
    id: email.id,
    type: email.type,
    status: email.status,
    attempts: email.attempts,
    lastAttemptAt: email.lastAttemptAt,
    sentAt: email.sentAt,
    lastError: email.lastError,
    createdAt: email.createdAt,
  };
}

export async function findOrderEmail(emailId: number, orderId: number) {
  const email = await prisma.orderEmail.findFirst({
    where: { id: emailId, orderId },
    select: orderEmailSelect,
  });
  return email ? serializeEmail(email) : null;
}

/**
 * Claims a pending/failed delivery record and sends it once. The guarded
 * status change to SENDING means concurrent retries or duplicate triggers
 * cannot send the same email twice. Errors are recorded without customer
 * details or message contents and are never rethrown to payment code.
 */
async function recordEmailOutcomeEvent(
  orderId: number,
  emailId: number,
  emailType: OrderEmailType,
  status: "SENT" | "FAILED"
): Promise<void> {
  try {
    await prisma.orderEvent.create({
      data: {
        orderId,
        type: status === "SENT" ? "EMAIL_SENT" : "EMAIL_FAILED",
        actorType: "SYSTEM",
        metadata: { emailId, emailType, status },
      },
    });
  } catch {
    // Email bookkeeping events must never affect delivery or order state.
  }
}

export async function dispatchOrderEmailById(emailId: number): Promise<void> {
  const claimed = await prisma.orderEmail.updateMany({
    where: { id: emailId, status: { in: ["PENDING", "FAILED"] } },
    data: {
      status: "SENDING",
      attempts: { increment: 1 },
      lastAttemptAt: new Date(),
    },
  });
  if (claimed.count !== 1) return;

  let emailMeta: { orderId: number; type: OrderEmailType } | null = null;
  try {
    const record = await prisma.orderEmail.findUnique({
      where: { id: emailId },
      select: {
        orderId: true,
        type: true,
        orderEventId: true,
        order: { include: { items: true } },
      },
    });
    if (!record) {
      await prisma.orderEmail.update({
        where: { id: emailId },
        data: { status: "FAILED", lastError: "Order email record not found" },
      });
      return;
    }
    emailMeta = { orderId: record.orderId, type: record.type };

    const event = record.orderEventId
      ? await prisma.orderEvent.findUnique({
          where: { id: record.orderEventId },
          select: { customerNote: true, metadata: true, createdAt: true },
        })
      : null;
    const recipient = resolveRecipient(record.type, record.order);
    const message = renderOrderEmail(record.type, record.order, event);
    await sendMail({ to: recipient, ...message });

    await prisma.orderEmail.update({
      where: { id: emailId },
      data: { status: "SENT", sentAt: new Date(), lastError: null },
    });
    await recordEmailOutcomeEvent(record.orderId, emailId, record.type, "SENT");
  } catch (err) {
    try {
      await prisma.orderEmail.update({
        where: { id: emailId },
        data: { status: "FAILED", lastError: safeMailError(err) },
      });
    } catch {
      // Never surface email bookkeeping failures to payment or status routes.
    }
    if (emailMeta) {
      await recordEmailOutcomeEvent(emailMeta.orderId, emailId, emailMeta.type, "FAILED");
    }
  }
}

/** Attempts automatic first delivery for newly queued order events. */
export async function dispatchNewOrderEmails(orderId: number, types: OrderEmailType[]): Promise<void> {
  try {
    const pending = await prisma.orderEmail.findMany({
      where: { orderId, type: { in: types }, status: "PENDING" },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    for (const email of pending) {
      await dispatchOrderEmailById(email.id);
    }
  } catch {
    // Failed email dispatch must never undo or block payment or fulfilment.
  }
}

export async function retryOrderEmail(orderId: number, emailId: number) {
  await dispatchOrderEmailById(emailId);
  const latest = await prisma.orderEmail.findFirst({
    where: { id: emailId, orderId },
    select: orderEmailSelect,
  });
  return latest ? serializeEmail(latest) : null;
}

export function isRetryableEmailStatus(status: OrderEmailStatus): boolean {
  return status === "PENDING" || status === "FAILED";
}
