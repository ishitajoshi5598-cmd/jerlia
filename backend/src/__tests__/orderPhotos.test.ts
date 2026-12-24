import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import type { FulfillmentStatus } from "@prisma/client";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetAdminActionRateLimit } from "../lib/adminActionRateLimit";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { MAX_PHOTOS_PER_ORDER } from "../lib/orderPhotos";
import { createTrackingToken } from "../lib/trackingToken";

const EMAIL = "admin@example.com";
const PASSWORD = "TestAdminPass123!";
let app: import("express").Express;
let admin: { cookie: string; csrf: string };
let jpeg: Buffer;
let counter = 0;

async function makeOrder(
  fulfillmentStatus: FulfillmentStatus | null = "IN_PRODUCTION",
  createdAt = new Date()
) {
  counter += 1;
  const variant = await prisma.productVariant.findFirstOrThrow({
    where: { sku: "TEST-ALPHA-6" },
    include: { product: true },
  });
  return prisma.order.create({
    data: {
      orderNumber: `JER-PHOTOTEST${String(counter).padStart(3, "0")}`,
      idempotencyKey: `photo-test-${counter}`,
      paymentMethod: "RAZORPAY",
      paymentStatus: fulfillmentStatus ? "PAID" : "AWAITING_PAYMENT",
      fulfillmentStatus,
      createdAt,
      customerName: "Jane Buyer",
      email: "jane@example.com",
      phone: "+15550001111",
      addressLine1: "123 Main St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      country: "United States",
      subtotalCents: 100000,
      totalCents: 100000,
      items: {
        create: {
          productId: variant.productId,
          variantId: variant.id,
          productName: variant.product.name,
          ringSize: "6",
          unitPriceCents: 100000,
          quantity: 1,
          lineTotalCents: 100000,
          engravingText: "J & A",
        },
      },
    },
  });
}

function upload(orderNumber: string, file: Buffer, caption = "") {
  return request(app)
    .post(`/api/admin/orders/${orderNumber}/photos`)
    .set("Cookie", admin.cookie)
    .set("X-CSRF-Token", admin.csrf)
    .field("caption", caption)
    .attach("photo", file, "photo.jpg");
}

beforeAll(async () => {
  await resetAndSeedTestDb();
  await prisma.adminUser.create({
    data: { email: EMAIL, passwordHash: bcrypt.hashSync(PASSWORD, 4) },
  });
  resetLoginRateLimit();
  app = (await import("../app")).createApp();
  const login = await request(app)
    .post("/api/admin/auth/login")
    .send({ email: EMAIL, password: PASSWORD })
    .expect(200);
  admin = {
    cookie: String(login.headers["set-cookie"][0]).split(";")[0],
    csrf: login.body.csrfToken,
  };
  // Lies on its side, with a camera name and a place hidden in the file.
  jpeg = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#92A8D1" } })
    .withExif({ IFD0: { Make: "SecretCam" }, IFD3: { GPSLatitudeRef: "N" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
});

beforeEach(() => resetAdminActionRateLimit());

afterAll(async () => {
  await disconnectTestDb();
});

describe("bench photos", () => {
  it("needs an admin session and a CSRF token", async () => {
    const order = await makeOrder();
    const url = `/api/admin/orders/${order.orderNumber}/photos`;
    await request(app).post(url).attach("photo", jpeg, "a.jpg").expect(401);
    await request(app).get(`${url}/1`).expect(401);
    await request(app)
      .post(url)
      .set("Cookie", admin.cookie)
      .attach("photo", jpeg, "a.jpg")
      .expect(403);
    await request(app).delete(`${url}/1`).set("Cookie", admin.cookie).expect(403);
    expect(await prisma.orderPhoto.count({ where: { orderId: order.id } })).toBe(0);
  });

  it("turns, shrinks and cleans the photo, and records it in the history", async () => {
    const order = await makeOrder();
    const res = await upload(order.orderNumber, jpeg, "  Setting the stone ").expect(201);
    expect(res.body.photo).toMatchObject({
      caption: "Setting the stone",
      stage: "IN_PRODUCTION",
      width: 800,
      height: 1600,
    });
    expect(res.body.photo.data).toBeUndefined();

    const file = await request(app)
      .get(`/api/admin/orders/${order.orderNumber}/photos/${res.body.photo.id}`)
      .set("Cookie", admin.cookie)
      .expect(200)
      .expect("Content-Type", /image\/jpeg/);
    const meta = await sharp(file.body).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
    expect(file.body.includes(Buffer.from("SecretCam"))).toBe(false);

    const detail = await request(app)
      .get(`/api/admin/orders/${order.orderNumber}`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(detail.body.order.photos).toHaveLength(1);
    expect(detail.body.order.items[0].product).toMatchObject({ shape: "ROUND", stone: "DIAMOND" });
    expect(detail.body.order.events[0]).toMatchObject({
      type: "PHOTO_ADDED",
      actorEmail: EMAIL,
      internalNote: "Setting the stone",
    });
  });

  it("rejects files that are not photos, long captions and closed orders", async () => {
    const order = await makeOrder();
    await upload(order.orderNumber, Buffer.from("<svg onload=alert(1)>")).expect(400);
    await upload(order.orderNumber, Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01])).expect(400);
    await upload(order.orderNumber, jpeg, "x".repeat(141)).expect(400);
    const tooBig = await upload(order.orderNumber, Buffer.alloc(10 * 1024 * 1024 + 1)).expect(413);
    expect(tooBig.body.error).toBe("Photo must be 10 MB or smaller");
    for (const status of [null, "CANCELLED", "REFUNDED"] as const) {
      await upload((await makeOrder(status)).orderNumber, jpeg).expect(409);
    }
    await upload("JER-DOESNOTEXIST", jpeg).expect(404);
  });

  it("stops at the limit, even when uploads arrive together", async () => {
    const order = await makeOrder();
    await prisma.orderPhoto.createMany({
      data: Array.from({ length: MAX_PHOTOS_PER_ORDER - 1 }, () => ({
        orderId: order.id,
        data: Buffer.from([1]),
        width: 1,
        height: 1,
        stage: "IN_PRODUCTION" as const,
      })),
    });
    const results = await Promise.all([
      upload(order.orderNumber, jpeg),
      upload(order.orderNumber, jpeg),
    ]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
  });

  it("shows a customer only the photos of their own order", async () => {
    const mine = await makeOrder();
    const other = await makeOrder();
    await upload(mine.orderNumber, jpeg, "Your ring").expect(201);
    const theirs = await upload(other.orderNumber, jpeg, "Not yours").expect(201);

    const lookup = await request(app)
      .post("/api/track/lookup")
      .send({ orderNumber: mine.orderNumber, email: "jane@example.com" })
      .expect(200);
    const [photo] = lookup.body.order.photos;
    expect(lookup.body.order.photos).toHaveLength(1);
    expect(Object.keys(photo).sort()).toEqual(["caption", "date", "height", "url", "width"]);
    // Photo events are for staff and stay out of the customer's timeline.
    expect(lookup.body.order.timeline).toEqual([]);

    const image = await request(app).get(photo.url).expect(200);
    expect(image.headers["content-type"]).toMatch(/image\/jpeg/);
    expect(image.headers["cache-control"]).toBe("no-store");

    const myToken = createTrackingToken(mine.id);
    await request(app).get(`/api/track/${myToken}/photos/${theirs.body.photo.id}`).expect(404);
    const old = createTrackingToken(mine.id, new Date(Date.now() - 7200_000), 3600);
    await request(app).get(`/api/track/${old}/photos/${theirs.body.photo.id}`).expect(401);
    await request(app).get(`/api/track/${myToken}/photos/abc`).expect(401);
  });

  it("removes a photo from its own order only", async () => {
    const order = await makeOrder();
    const other = await makeOrder();
    const { body } = await upload(order.orderNumber, jpeg).expect(201);
    const remove = (orderNumber: string) =>
      request(app)
        .delete(`/api/admin/orders/${orderNumber}/photos/${body.photo.id}`)
        .set("Cookie", admin.cookie)
        .set("X-CSRF-Token", admin.csrf);
    await remove(other.orderNumber).expect(404);
    await remove(order.orderNumber).expect(204);
    await remove(order.orderNumber).expect(404);
    const events = await prisma.orderEvent.findMany({ where: { orderId: order.id } });
    expect(events.map((event) => event.type).sort()).toEqual(["PHOTO_ADDED", "PHOTO_REMOVED"]);
  });
});

describe("workshop board", () => {
  it("lists open paid orders, the most urgent first, without customer details", async () => {
    await request(app).get("/api/admin/workshop").expect(401);
    const late = await makeOrder("QUALITY_CHECK", new Date("2026-01-05T10:00:00Z"));
    const ready = await makeOrder("READY_TO_SHIP");
    const shipped = await makeOrder("SHIPPED");
    const res = await request(app)
      .get("/api/admin/workshop")
      .set("Cookie", admin.cookie)
      .expect(200);
    const numbers = res.body.orders.map((o: { orderNumber: string }) => o.orderNumber);
    expect(numbers[0]).toBe(late.orderNumber);
    expect(numbers).toContain(ready.orderNumber);
    expect(numbers).not.toContain(shipped.orderNumber);
    expect(res.body.orders[0]).toMatchObject({
      isLate: true,
      nextStatus: "READY_TO_SHIP",
      items: [{ ringSize: "6", engravingText: "J & A" }],
    });
    expect(
      res.body.orders.find((o: { orderNumber: string }) => o.orderNumber === ready.orderNumber)
        .nextStatus
    ).toBeNull();
    expect(JSON.stringify(res.body)).not.toMatch(/jane@example|Main St|5550001111|Jane Buyer/);
  });
});
