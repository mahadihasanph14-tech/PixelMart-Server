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

  if (
    !signature ||
    typeof signature !== "string" ||
    !webhookSecret
  ) {
    return res.status(400).json({
      message: "Webhook signature or secret missing",
    });
  }

  // Stripe requires the original raw request body.
  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).json({
      message: "Invalid Stripe webhook request body",
    });
  }

  let event: Stripe.Event;

  // Verify Stripe webhook signature.
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      webhookSecret
    );
  } catch (error) {
    console.error(
      "Stripe signature verification failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return res.status(400).json({
      message: "Invalid Stripe webhook signature",
    });
  }

  try {
    switch (event.type) {
      // Successful checkout payment
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        if (session.payment_status === "paid") {
          await completePayment(
            session.id,
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : undefined,
            event.id
          );
        }

        break;
      }

      // Successful delayed payment
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;

        await completePayment(
          session.id,
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : undefined,
          event.id
        );

        break;
      }

      // Failed or expired checkout
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;

        await failPayment(session.id);

        break;
      }

      default: {
        console.log(
          `Unhandled Stripe event: ${event.type}`
        );
      }
    }

    return res.status(200).json({
      received: true,
      eventId: event.id,
    });
  } catch (error) {
    console.error(
      "Stripe Webhook Processing Error:",
      error instanceof Error ? error.message : error
    );

    return res.status(500).json({
      message: "Webhook processing failed",
    });
  }
}