import type { Request, Response } from "express";
import Stripe from "stripe";
import { stripe } from "../../config/stripe";
import {
  completePayment,
  failPayment,
} from "./payments.service";

export async function handleStripeWebhook(
  req: Request,
  res: Response
) {
  if (!stripe) {
    return res.status(503).json({
      message: "Stripe is not configured",
    });
  }

  const signature = req.headers["stripe-signature"];

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return res.status(400).json({
      message: "Webhook signature or secret missing",
    });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      webhookSecret
    );
  } catch {
    return res.status(400).json({
      message: "Invalid Stripe webhook signature",
    });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        if (session.payment_status === "paid") {
          await completePayment(
            session.id,
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : undefined
          );
        }

        break;
      }

      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;

        await completePayment(
          session.id,
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : undefined
        );

        break;
      }

      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;

        await failPayment(session.id);

        break;
      }
    }

    return res.json({
      received: true,
    });
  } catch (error) {
  console.error("Stripe Webhook Error:", error);

  return res.status(500).json({
    message: "Webhook processing failed",
  });
}
}