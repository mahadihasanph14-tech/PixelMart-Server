import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  createCheckoutSession,
  getBuyerPayments,
  getAllPayments,
  verifyCheckoutSessionController,
} from "./payments.controller";

import { handleStripeWebhook } from "./payments.webhook";

const router = Router();

// Stripe webhook
router.post("/webhook", handleStripeWebhook);

// Checkout
router.post(
  "/checkout-session",
  verifyToken,
  createCheckoutSession,
);

// Buyer payment history
router.get("/my", verifyToken, getBuyerPayments);

// Verify checkout session
router.get(
  "/verify-session",
  verifyToken,
  verifyCheckoutSessionController,
);

// Admin payment history
router.get(
  "/admin/all",
  verifyToken,
  getAllPayments,
);

export default router;