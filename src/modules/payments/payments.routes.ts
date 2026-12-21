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

// Stripe Webhook - Stripe signature verification
router.post("/webhook", handleStripeWebhook);

// Protected Payment Routes
router.post(
  "/checkout-session",
  verifyToken,
  createCheckoutSession
);

router.get(
  "/my",
  verifyToken,
  getBuyerPayments
);

// Buyer Payment Verification
router.get(
  "/verify-session",
  verifyToken,
  verifyCheckoutSessionController
);

// Admin Payment Management
router.get(
  "/admin/all",
  verifyToken,
  getAllPayments
);

export default router;