import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { stripe } from "../../config/stripe";
import { Order } from "../orders/orders.model";
import {
  Payment,
  PAYMENT_COLLECTION,
} from "./payments.model";

function getPaymentCollection() {
  return getDb().collection<Payment>(PAYMENT_COLLECTION);
}

function getOrderCollection() {
  return getDb().collection<Order>("orders");
}

// Create Stripe Checkout Session
export async function createCheckoutSession(
  orderId: string,
  buyerId: string
) {
  if (!stripe) {
    throw Object.assign(
      new Error("Stripe is not configured"),
      { statusCode: 503 }
    );
  }

  if (!ObjectId.isValid(orderId)) {
    throw Object.assign(new Error("Invalid order ID"), {
      statusCode: 400,
    });
  }

  const order = await getOrderCollection().findOne({
    _id: new ObjectId(orderId),
    buyerId,
  });

  if (!order) {
    throw Object.assign(new Error("Order not found"), {
      statusCode: 404,
    });
  }

  if (order.paymentStatus === "Paid") {
    throw Object.assign(new Error("Order is already paid"), {
      statusCode: 400,
    });
  }

  if (order.orderStatus === "Cancelled") {
    throw Object.assign(new Error("Cancelled orders cannot be paid"), {
      statusCode: 400,
    });
  }

  const existingPayment = await getPaymentCollection().findOne({
    orderId,
    status: "Pending",
  });

  if (existingPayment) {
    const existingSession = await stripe.checkout.sessions.retrieve(
      existingPayment.stripeSessionId
    );

    if (existingSession.status === "open" && existingSession.url) {
      return {
        sessionId: existingSession.id,
        checkoutUrl: existingSession.url,
      };
    }
  }

  const lineItems = order.items.map((item) => ({
    price_data: {
      currency: "usd",
      product_data: {
        name: item.name,
        images: item.image?.startsWith("https://")
          ? [item.image]
          : [],
      },
      unit_amount: Math.round(item.price * 100),
    },
    quantity: item.quantity,
  }));

  if (order.shippingCost > 0) {
    lineItems.push({
      price_data: {
        currency: "usd",
        product_data: {
          name: "Shipping",
          images: [],
        },
        unit_amount: Math.round(order.shippingCost * 100),
      },
      quantity: 1,
    });
  }

  const baseUrl = process.env.CLIENT_URL || "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],

    line_items: lineItems,

    customer_email: order.buyerEmail,

    metadata: {
      orderId: order._id!.toString(),
      buyerId,
    },

    success_url: `${baseUrl}/dashboard/buyer/orders?payment=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/dashboard/buyer/orders?payment=cancelled`,
  });

  if (!session.url) {
    throw new Error("Unable to create Stripe checkout URL");
  }

  const now = new Date();

  const payment: Payment = {
    orderId,
    orderNumber: order.orderNumber,
    buyerId,
    buyerEmail: order.buyerEmail,

    stripeSessionId: session.id,

    amount: order.totalAmount,
    currency: "usd",

    status: "Pending",

    createdAt: now,
    updatedAt: now,
  };

  await getPaymentCollection().insertOne(payment);

  return {
    sessionId: session.id,
    checkoutUrl: session.url,
  };
}

// Verify Payment and Update Order
export async function completePayment(
  sessionId: string,
  paymentIntentId?: string
) {
  const payment = await getPaymentCollection().findOne({
    stripeSessionId: sessionId,
  });

  if (!payment) {
    throw new Error("Payment record not found");
  }

  if (payment.status === "Paid") {
    return payment;
  }

  const now = new Date();

  await getPaymentCollection().updateOne(
    { stripeSessionId: sessionId },
    {
      $set: {
        status: "Paid",
        stripePaymentIntentId: paymentIntentId,
        updatedAt: now,
      },
    }
  );

  await getOrderCollection().updateOne(
    {
      _id: new ObjectId(payment.orderId),
      buyerId: payment.buyerId,
    },
    {
      $set: {
        paymentStatus: "Paid",
        updatedAt: now,
      },
    }
  );

  return getPaymentCollection().findOne({
    stripeSessionId: sessionId,
  });
}

// Mark Payment Failed
export async function failPayment(sessionId: string) {
  const payment = await getPaymentCollection().findOne({
    stripeSessionId: sessionId,
  });

  if (!payment || payment.status === "Paid") {
    return;
  }

  await getPaymentCollection().updateOne(
    { stripeSessionId: sessionId },
    {
      $set: {
        status: "Failed",
        updatedAt: new Date(),
      },
    }
  );

  await getOrderCollection().updateOne(
    {
      _id: new ObjectId(payment.orderId),
      buyerId: payment.buyerId,
      paymentStatus: "Pending",
    },
    {
      $set: {
        paymentStatus: "Failed",
        updatedAt: new Date(),
      },
    }
  );
}

// Buyer Payment History
export async function getBuyerPayments(buyerId: string) {
  return getPaymentCollection()
    .find({ buyerId })
    .sort({ createdAt: -1 })
    .toArray();
}

// Admin Payment History
export async function getAllPayments() {
  return getPaymentCollection()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}