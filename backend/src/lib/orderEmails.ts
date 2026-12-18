import { OrderEmailStatus, OrderEmailType, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { MailConfigurationError, safeMailError, sendMail } from "./mailer";
import { formatEngravingLabel, formatOrderOptionLine, parseOrderOptionSnapshots } from "./productOptions";

export const PAID_ORDER_EMAIL_TYPES: OrderEmailType[] = ["ORDER_RECEIPT", "ADMIN_PAID_ALERT"];
export const SHIPPED_ORDER_EMAIL_TYPE: OrderEmailType = "ORDER_SHIPPED";

export type OrderWithItems = Prisma.OrderGetPayload<{ include: { items: true } }>;

export const orderEmailSelect = {
  id: true,
  type: true,
  status: true,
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

function itemsText(order: OrderWithItems): string {
  return order.items
    .map((item) => {
      const details = orderItemDetailLines(item);
      const detailsText = details.length > 0 ? ` — ${details.join(", ")}` : "";
      return `- ${item.productName} (size ${item.ringSize})${detailsText} x ${item.quantity}: ${formatUsd(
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
<body style="margin:0;padding:24px;background:#fcfaf6;color:#1c1a17;font-family:Georgia,'Times New Roman',serif;">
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
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;">${escapeHtml(item.productName)}<br /><span style="font-size:12px;color:#6b6358;">Size ${escapeHtml(item.ringSize)}</span>${detailsHtml}</td>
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
        <td style="padding:8px 6px;border-bottom:1px solid #e7e1d6;">${escapeHtml(item.productName)} (size ${escapeHtml(item.ringSize)})${detailsHtml}</td>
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

function renderShipped(order: OrderWithItems): { subject: string; text: string; html: string } {
  const address = shippingAddressLines(order);
  const trackingParts: string[] = [];
  if (order.carrier) trackingParts.push(`Carrier: ${order.carrier}`);
  if (order.trackingNumber) trackingParts.push(`Tracking number: ${order.trackingNumber}`);
  const trackingText = trackingParts.join("\n");
  const trackingHtml = trackingParts.map(escapeHtml).join("<br />");

  const text = [
    `Hello ${order.customerName},`,
    "",
    `Your Jerlia order ${order.orderNumber} has shipped.`,
    trackingText,
    "",
    "Items:",
    itemsText(order),
    "",
    "Shipping address:",
    ...address,
  ]
    .filter((line) => line !== "")
    .join("\n");

  const html = emailFrame(
    `Your order ${order.orderNumber} has shipped`,
    `<h1 style="margin:0 0 12px;font-size:24px;font-weight:normal;">Your order has shipped</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Hello ${escapeHtml(order.customerName)}, your Jerlia order <strong>${escapeHtml(order.orderNumber)}</strong> has shipped.</p>
    ${trackingHtml ? `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;">${trackingHtml}</p>` : ""}
    <p style="margin:0 0 4px;font-size:14px;"><strong>Items</strong></p>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.7;">${order.items
      .map((item) => {
        const details = orderItemDetailLines(item);
        const detailsHtml =
          details.length > 0 ? ` — ${details.map(escapeHtml).join(", ")}` : "";
        return `${escapeHtml(item.productName)} (size ${escapeHtml(item.ringSize)})${detailsHtml} x ${item.quantity}`;
      })
      .join("<br />")}</p>
    <p style="margin:0 0 4px;font-size:14px;"><strong>Shipping address</strong></p>
    <p style="margin:0;font-size:14px;line-height:1.6;">${address.map(escapeHtml).join("<br />")}</p>`
  );

  return { subject: `Your Jerlia order ${order.orderNumber} has shipped`, text, html };
}

export function renderOrderEmail(
  type: OrderEmailType,
  order: OrderWithItems
): { subject: string; text: string; html: string } {
  switch (type) {
    case "ORDER_RECEIPT":
      return renderReceipt(order);
    case "ADMIN_PAID_ALERT":
      return renderAdminPaidAlert(order);
    case "ORDER_SHIPPED":
      return renderShipped(order);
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
  types: OrderEmailType[]
): Promise<void> {
  await tx.orderEmail.createMany({
    data: types.map((type) => ({ orderId, type })),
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

  try {
    const record = await prisma.orderEmail.findUnique({
      where: { id: emailId },
      select: {
        type: true,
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

    const recipient = resolveRecipient(record.type, record.order);
    const message = renderOrderEmail(record.type, record.order);
    await sendMail({ to: recipient, ...message });

    await prisma.orderEmail.update({
      where: { id: emailId },
      data: { status: "SENT", sentAt: new Date(), lastError: null },
    });
  } catch (err) {
    try {
      await prisma.orderEmail.update({
        where: { id: emailId },
        data: { status: "FAILED", lastError: safeMailError(err) },
      });
    } catch {
      // Never surface email bookkeeping failures to payment or status routes.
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
