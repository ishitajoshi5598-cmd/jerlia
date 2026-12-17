import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { healthRouter } from "./routes/health";
import { productsRouter } from "./routes/products";
import { cartRouter } from "./routes/cart";
import { ordersRouter } from "./routes/orders";
import { adminAuthRouter } from "./routes/adminAuth";
import { adminProductsRouter } from "./routes/adminProducts";
import { adminOrdersRouter } from "./routes/adminOrders";
import { adminUploadsRouter } from "./routes/adminUploads";
import { requireAdmin } from "./lib/adminAuth";
import { getUploadDir } from "./lib/uploads";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

  if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }

  app.use(cors({ origin: frontendUrl, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use("/uploads", express.static(getUploadDir()));

  app.use("/api", healthRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/cart", cartRouter);
  app.use("/api/orders", ordersRouter);

  app.use("/api/admin/auth", adminAuthRouter);
  app.use("/api/admin/products", requireAdmin, adminProductsRouter);
  app.use("/api/admin/orders", requireAdmin, adminOrdersRouter);
  app.use("/api/admin/uploads", requireAdmin, adminUploadsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
