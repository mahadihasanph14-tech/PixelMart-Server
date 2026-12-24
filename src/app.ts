import express from "express";
import cors from "cors";

import { env } from "./config/env";

import healthRoutes from "./modules/health/health.routes";
import productRoutes from "./modules/products/products.routes";
import aiRoutes from "./modules/ai/ai.routes";
import paymentRoutes from "./modules/payments/payments.routes";
import orderRoutes from "./modules/orders/orders.routes";
import cartRoutes from "./modules/cart/cart.routes";
import wishlistRoutes from "./modules/wishlist/wishlist.routes";
import usersRoutes from "./modules/users/users.routes";
import { errorHandler } from "./middleware/error-handler";
import reviewsRoutes from "./modules/reviews/reviews.routes";
import comparisonRoutes from "./modules/comparison/comparison.routes";
import downloadsRoutes from "./modules/downloads/downloads.routes";
import adminUsersRoutes from "./modules/admin/admin-users.routes";
import adminProductsRoutes from "./modules/admin/admin-products.routes";
import adminOrdersRoutes from "./modules/admin/admin-orders.routes";
import sellerApplicationRoutes from "./modules/seller-applications/seller-applications.routes";
import adminDashboardRoutes from "./modules/admin/admin-dashboard.routes";
import adminPaymentsRoutes from "./modules/admin/admin-payments.routes";
import adminCouponsRoutes from "./modules/admin/admin-coupons.routes";
import adminReviewsRoutes from "./modules/admin/admin-reviews.routes";
import sellerAnalyticsRoutes from "./modules/analytics/seller-analytics.routes";
import buyerAnalyticsRoutes from "./modules/analytics/buyer-analytics.routes";
import couponsRoutes from "./modules/coupons/coupons.routes";
import categoriesRoutes from "./modules/categories/categories.routes";
import notificationsRoutes from "./modules/notifications/notifications.routes";

export const app = express();

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Stripe webhook needs the original raw request body.
app.use(
  "/api/payments/webhook",
  express.raw({ type: "application/json" })
);

// Parse normal JSON requests before API routes.
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({
    service: "PixelMart API",
    docs: "See README.md",
  });
});

// API Routes
app.use("/api/categories", categoriesRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/seller-applications", sellerApplicationRoutes);
app.use("/api/reviews", reviewsRoutes);

app.use("/api/analytics", sellerAnalyticsRoutes);
app.use("/api/analytics", buyerAnalyticsRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/admin/payments", adminPaymentsRoutes);
app.use("/api/coupons", couponsRoutes);
app.use("/api/admin/coupons", adminCouponsRoutes);
app.use("/api/admin/reviews", adminReviewsRoutes);
app.use("/api/admin/orders", adminOrdersRoutes);
app.use("/api/admin/products", adminProductsRoutes);
app.use("/api/admin/users", adminUsersRoutes);
app.use("/api/downloads", downloadsRoutes);
app.use("/api/admin", adminDashboardRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/comparison", comparisonRoutes);

// 404 Handler
app.use((_req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

// Global Error Handler
app.use(errorHandler);