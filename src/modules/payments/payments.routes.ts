import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  createCheckoutSession,
  getBuyerPayments,
  getAllPayments,
} from "./payments.controller";

import { handleStripeWebhook } from "./payments.webhook";

const router = Router();

// Stripe Webhook - No user login required.
// Stripe signature is used for verification.
router.post("/webhook", handleStripeWebhook);

// Protected Payment Routes
router.post("/checkout-session", verifyToken, createCheckoutSession);

router.get("/my", verifyToken, getBuyerPayments);

router.get("/admin/all", verifyToken, getAllPayments);

export default router;