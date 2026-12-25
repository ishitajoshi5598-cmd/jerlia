import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { healthRouter } from "./routes/health";
import { productsRouter } from "./routes/products";

import { cartRouter } from "./routes/cart";
import { ordersRouter } from "./routes/orders";
import { settingsRouter } from "./routes/settings";
import { razorpayWebhookHandler } from "./routes/payments";
import { adminAuthRouter } from "./routes/adminAuth";
import { adminProductsRouter } from "./routes/adminProducts";
import { adminOrdersRouter } from "./routes/adminOrders";
import { adminOrderPhotosRouter } from "./routes/adminOrderPhotos";
import { adminWorkshopRouter } from "./routes/adminWorkshop";
import { adminSettingsRouter } from "./routes/adminSettings";
import { adminPoliciesRouter, policiesRouter } from "./routes/policies";
import { adminCustomPagesRouter, customPagesRouter } from "./routes/customPages";
import { adminUploadsRouter } from "./routes/adminUploads";
import { homeRouter, aboutRouter, shapesRouter } from "./routes/home";
import { newsletterRouter } from "./routes/newsletter";
import { adminHomeRouter } from "./routes/adminHome";
import { adminReviewsRouter } from "./routes/adminReviews";
import { adminNewsletterRouter } from "./routes/adminNewsletter";
import { adminAlertsRouter } from "./routes/adminAlerts";
import { adminSearchRouter } from "./routes/adminSearch";
import { adminCustomersRouter } from "./routes/adminCustomers";
import { trackingRouter } from "./routes/tracking";
import { visitRouter, adminVisitsRouter } from "./routes/visits";
import { adminStonesRouter, stonesRouter } from "./routes/stones";
import { seoRouter } from "./routes/seo";
import { requireAdmin } from "./lib/adminAuth";
import { getUploadDir } from "./lib/uploads";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

  app.disable("x-powered-by");

  if (process.env.NODE_ENV === "production") {
    // The backend port is not published; only the bundled Nginx proxy can reach it.
    // Trust exactly one hop so req.ip is the visitor address Nginx forwards.
    app.set("trust proxy", 1);
  }

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  app.use(cors({ origin: frontendUrl, credentials: true }));

  // Razorpay webhooks must be verified against the exact raw request body, so
  // this route is mounted before the JSON body parser.
  app.post(
    "/api/payments/razorpay/webhook",
    express.raw({ type: "application/json", limit: "1mb" }),
    razorpayWebhookHandler
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use("/uploads", express.static(getUploadDir(), { dotfiles: "deny", index: false }));

  app.use(seoRouter);
  app.use("/api", healthRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/cart", cartRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/policies", policiesRouter);
  app.use("/api/pages", customPagesRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/track", trackingRouter);
  app.use("/api/home", homeRouter);
  app.use("/api/shapes", shapesRouter);
  app.use("/api/stones", stonesRouter);
  app.use("/api/about", aboutRouter);
  app.use("/api/newsletter", newsletterRouter);
  app.use("/api/visit", visitRouter);

  app.use("/api/admin/auth", adminAuthRouter);
  app.use("/api/admin/products", requireAdmin, adminProductsRouter);
  app.use("/api/admin/orders", requireAdmin, adminOrdersRouter);
  app.use("/api/admin/orders", requireAdmin, adminOrderPhotosRouter);
  app.use("/api/admin/workshop", requireAdmin, adminWorkshopRouter);
  app.use("/api/admin/settings", requireAdmin, adminSettingsRouter);
  app.use("/api/admin/policies", requireAdmin, adminPoliciesRouter);
  app.use("/api/admin/stones", requireAdmin, adminStonesRouter);
  app.use("/api/admin/pages", requireAdmin, adminCustomPagesRouter);
  app.use("/api/admin/uploads", requireAdmin, adminUploadsRouter);
  app.use("/api/admin/home", requireAdmin, adminHomeRouter);
  app.use("/api/admin/reviews", requireAdmin, adminReviewsRouter);
  app.use("/api/admin/newsletter", requireAdmin, adminNewsletterRouter);
  app.use("/api/admin/alerts", requireAdmin, adminAlertsRouter);
  app.use("/api/admin/visits", requireAdmin, adminVisitsRouter);
  app.use("/api/admin/search", requireAdmin, adminSearchRouter);
  app.use("/api/admin/customers", requireAdmin, adminCustomersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
