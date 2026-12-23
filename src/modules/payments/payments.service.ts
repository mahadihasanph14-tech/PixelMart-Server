import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { stripe } from "../../config/stripe";
import { randomUUID } from "node:crypto";

import { Order } from "../orders/orders.model";
import { createOrder } from "../orders/orders.service";

import { Cart, CART_COLLECTION } from "../cart/cart.model";
import { Product, PRODUCT_COLLECTION } from "../products/products.model";

import { Coupon, COUPON_COLLECTION } from "../admin/admin-coupons.model";

import { Payment, PAYMENT_COLLECTION } from "./payments.model";

import type { ShippingAddress } from "../orders/orders.model";
import { safeCreateNotificationOnce } from "../notifications/notifications.service";

function getPaymentCollection() {
  return getDb().collection<Payment>(PAYMENT_COLLECTION);
}

function getOrderCollection() {
  return getDb().collection<Order>("orders");
}

function getCartCollection() {
  return getDb().collection<Cart>(CART_COLLECTION);
}

function getProductCollection() {
  return getDb().collection<Product>(PRODUCT_COLLECTION);
}

function getCouponCollection() {
  return getDb().collection<Coupon>(COUPON_COLLECTION);
}

function throwError(message: string, statusCode = 400): never {
  throw Object.assign(new Error(message), { statusCode });
}

// Coupon validation and discount calculation
async function calculateCouponDiscount(
  code: string | undefined,
  subtotal: number,
) {
  if (!code?.trim()) {
    return {
      couponCode: undefined,
      discountAmount: 0,
    };
  }

  const couponCode = code.trim().toUpperCase();

  const coupon = await getCouponCollection().findOne({
    code: couponCode,
  });

  if (!coupon) {
    throwError("Invalid coupon code");
  }

  const now = new Date();

  if (!coupon.isActive) {
    throwError("This coupon is inactive");
  }

  if (coupon.startsAt && now < new Date(coupon.startsAt)) {
    throwError("This coupon is not active yet");
  }

  if (coupon.expiresAt && now > new Date(coupon.expiresAt)) {
    throwError("This coupon has expired");
  }

  if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) {
    throwError("Coupon usage limit reached");
  }

  if (subtotal < coupon.minOrderAmount) {
    throwError(
      `Minimum order amount for this coupon is $${coupon.minOrderAmount}`,
    );
  }

  let discountAmount =
    coupon.discountType === "Percentage"
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;

  if (coupon.maxDiscount && coupon.maxDiscount > 0) {
    discountAmount = Math.min(discountAmount, coupon.maxDiscount);
  }

  discountAmount = Math.min(
    subtotal,
    Math.round(discountAmount * 100) / 100,
  );

  return {
    couponCode,
    discountAmount,
  };
}

// Create Stripe Checkout Session
export async function createCheckoutSession(
  buyerId: string,
  buyerEmail: string,
  shippingAddress: ShippingAddress,
  couponCode?: string,
) {
  if (!stripe) {
    throwError("Stripe is not configured", 503);
  }

  const cart = await getCartCollection().findOne({ buyerId });

  if (!cart || cart.items.length === 0) {
    throwError("Your cart is empty");
  }

  const orderItems: {
    productId: string;
    quantity: number;
  }[] = [];

  const products: Product[] = [];

  for (const item of cart.items) {
    if (!ObjectId.isValid(item.productId)) {
      throwError("Invalid product in cart");
    }

    const product = await getProductCollection().findOne({
      _id: new ObjectId(item.productId),
      status: "Approved",
    });

    if (!product) {
      throwError("One or more products are unavailable");
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throwError(`Invalid quantity for ${product.name}`);
    }

    if (product.stock < item.quantity) {
      throwError(`Insufficient stock for ${product.name}`);
    }

    products.push(product);

    orderItems.push({
      productId: item.productId,
      quantity: item.quantity,
    });
  }

  const subtotal = products.reduce((total, product) => {
    const cartItem = cart.items.find(
      (item) => item.productId === product._id!.toString(),
    );

    return total + product.price * (cartItem?.quantity || 0);
  }, 0);

  const {
    couponCode: validatedCouponCode,
    discountAmount,
  } = await calculateCouponDiscount(couponCode, subtotal);

  const shippingCost = 0;

  const totalAmount = Math.max(
    0,
    Math.round((subtotal + shippingCost - discountAmount) * 100) / 100,
  );

  if (totalAmount <= 0) {
    throwError("Checkout amount must be greater than zero");
  }

  const order = await createOrder(
    {
      items: orderItems,
      shippingAddress,
      paymentMethod: "Stripe",
    },
    buyerId,
    buyerEmail,
  );

  let stripeSessionId: string | undefined;

  try {
    await getOrderCollection().updateOne(
      { _id: order._id },
      {
        $set: {
          subtotal,
          shippingCost,
          discountAmount,
          couponCode: validatedCouponCode,
          totalAmount,
          paymentMethod: "Stripe",
          updatedAt: new Date(),
        },
      },
    );

    const lineItems = products.map((product) => {
      const cartItem = cart.items.find(
        (item) => item.productId === product._id!.toString(),
      );

      return {
        price_data: {
          currency: "usd",
          product_data: {
            name: product.name,
            images: product.image?.startsWith("https://")
              ? [product.image]
              : [],
          },
          unit_amount: Math.round(product.price * 100),
        },
        quantity: cartItem!.quantity,
      };
    });

    let stripeCouponId: string | undefined;

    if (discountAmount > 0) {
      const stripeCoupon = await stripe.coupons.create({
        amount_off: Math.round(discountAmount * 100),
        currency: "usd",
        duration: "once",
        name: validatedCouponCode || "PixelMart Discount",
      });

      stripeCouponId = stripeCoupon.id;
    }

    const baseUrl = (
      process.env.CLIENT_URL || "http://localhost:3000"
    ).replace(/\/$/, "");

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: lineItems,

      ...(stripeCouponId
        ? {
            discounts: [{ coupon: stripeCouponId }],
          }
        : {}),

      customer_email: buyerEmail,

      metadata: {
        orderId: order._id!.toString(),
        buyerId,
        couponCode: validatedCouponCode || "",
      },

      success_url:
        `${baseUrl}/checkout/success` +
        `?session_id={CHECKOUT_SESSION_ID}`,

      cancel_url: `${baseUrl}/checkout/cancel`,
    });

    stripeSessionId = session.id;

    if (!session.url) {
      throw new Error("Unable to create Stripe checkout URL");
    }

    const now = new Date();

    const payment: Payment = {
      orderId: order._id!.toString(),
      orderNumber: order.orderNumber,
      buyerId,
      buyerEmail,
      stripeSessionId: session.id,
      amount: totalAmount,
      currency: "usd",
      status: "Pending",
      processedWebhookEventIds: [],
      fulfillmentStatus: "Pending",
      fulfilledProductIds: [],
      couponUsageApplied: false,
      cartCleared: false,
      createdAt: now,
      updatedAt: now,
    };

    await getPaymentCollection().insertOne(payment);

    return {
      orderId: order._id!.toString(),
      orderNumber: order.orderNumber,
      sessionId: session.id,
      checkoutUrl: session.url,
      subtotal,
      discountAmount,
      totalAmount,
      couponCode: validatedCouponCode,
    };
  } catch (error) {
    if (stripeSessionId && stripe) {
      try {
        await stripe.checkout.sessions.expire(stripeSessionId);
      } catch (expireError) {
        console.error(
          "Stripe session expiration failed:",
          expireError,
        );
      }
    }

    await getOrderCollection().deleteOne({
      _id: order._id,
      paymentStatus: "Pending",
    });

    throw error;
  }
}

// Complete payment with atomic fulfillment lock
export async function completePayment(
  sessionId: string,
  paymentIntentId?: string,
  eventId?: string,
) {
  const paymentCollection = getPaymentCollection();
  const lockId = randomUUID();
  const now = new Date();
  const lockUntil = new Date(now.getTime() + 5 * 60 * 1000);

  const payment = await paymentCollection.findOne({
    stripeSessionId: sessionId,
  });

  if (!payment) {
    throw new Error("Payment record not found");
  }

  const paymentId = payment._id;

  if (payment.status === "Refunded") {
    throw new Error("Cannot complete a refunded payment");
  }

  if (
    eventId &&
    payment.processedWebhookEventIds?.includes(eventId) &&
    payment.fulfillmentStatus === "Completed"
  ) {
    return payment;
  }

  // Acquire atomic fulfillment lock
  const lockResult = await paymentCollection.updateOne(
    {
      _id: paymentId,
      status: { $in: ["Pending", "Paid", "Failed"] },
      fulfillmentStatus: { $ne: "Completed" },
      $or: [
        { fulfillmentLockUntil: { $exists: false } },
        { fulfillmentLockUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        status: "Paid",
        stripePaymentIntentId:
          paymentIntentId || payment.stripePaymentIntentId,
        fulfillmentStatus: "Processing",
        fulfillmentLockId: lockId,
        fulfillmentLockUntil: lockUntil,
        updatedAt: now,
      },
      ...(eventId
        ? {
            $addToSet: {
              processedWebhookEventIds: eventId,
            },
          }
        : {}),
    },
  );

  if (lockResult.modifiedCount === 0) {
    const latestPayment = await paymentCollection.findOne({
      _id: paymentId,
    });

    if (!latestPayment) {
      throw new Error("Payment record not found");
    }

    if (latestPayment.fulfillmentStatus === "Completed") {
      return latestPayment;
    }

    if (latestPayment.status === "Failed") {
      throw new Error("Payment is marked as failed");
    }

    throw new Error("Payment fulfillment is already processing");
  }

  try {
    const lockedPayment = await paymentCollection.findOne({
      _id: paymentId,
      fulfillmentLockId: lockId,
    });

    if (!lockedPayment) {
      throw new Error("Unable to acquire payment fulfillment lock");
    }

    const order = await getOrderCollection().findOne({
      _id: new ObjectId(lockedPayment.orderId),
      buyerId: lockedPayment.buyerId,
    });

    if (!order) {
      throw new Error("Related order not found");
    }

    // Confirm order payment, including recovery from Failed status
    await getOrderCollection().updateOne(
      {
        _id: order._id,
        paymentStatus: { $in: ["Pending", "Failed"] },
      },
      {
        $set: {
          paymentStatus: "Paid",
          paymentId: paymentIntentId || sessionId,
          updatedAt: new Date(),
        },
      },
    );

    // Process each product exactly once
    const fulfilledProductIds =
      lockedPayment.fulfilledProductIds || [];

    for (const item of order.items) {
      if (fulfilledProductIds.includes(item.productId)) {
        continue;
      }

      const productId = new ObjectId(item.productId);
      const paymentMarker = paymentId!.toString();

      const result = await getProductCollection().updateOne(
        {
          _id: productId,
          processedPaymentIds: { $ne: paymentMarker },
          stock: { $gte: item.quantity },
        },
        {
          $inc: {
            stock: -item.quantity,
            totalSales: item.quantity,
          },
          $addToSet: {
            processedPaymentIds: paymentMarker,
          },
          $set: {
            updatedAt: new Date(),
          },
        },
      );

      if (result.modifiedCount === 0) {
        const existingProduct = await getProductCollection().findOne({
          _id: productId,
        });

        if (!existingProduct) {
          throw new Error(`Product not found: ${item.productId}`);
        }

        const alreadyProcessed =
          Array.isArray(
            (
              existingProduct as Product & {
                processedPaymentIds?: string[];
              }
            ).processedPaymentIds,
          ) &&
          (
            existingProduct as Product & {
              processedPaymentIds?: string[];
            }
          ).processedPaymentIds!.includes(paymentMarker);

        if (!alreadyProcessed) {
          throw new Error(
            `Unable to fulfill product ${item.productId}: insufficient stock or update conflict`,
          );
        }
      }

      await paymentCollection.updateOne(
        {
          _id: paymentId,
          fulfillmentLockId: lockId,
        },
        {
          $addToSet: {
            fulfilledProductIds: item.productId,
          },
          $set: {
            updatedAt: new Date(),
          },
        },
      );
    }

    // Increment coupon usage exactly once
    if (order.couponCode && !lockedPayment.couponUsageApplied) {
      const couponResult = await getCouponCollection().updateOne(
        {
          code: order.couponCode,
          processedPaymentIds: { $ne: paymentId!.toString() },
        },
        {
          $inc: {
            usageCount: 1,
          },
          $addToSet: {
            processedPaymentIds: paymentId!.toString(),
          },
          $set: {
            updatedAt: new Date(),
          },
        },
      );

      if (couponResult.modifiedCount === 0) {
        const coupon = await getCouponCollection().findOne({
          code: order.couponCode,
        });

        if (!coupon) {
          throw new Error(
            "Coupon not found during payment fulfillment",
          );
        }

        const alreadyProcessed = (
          coupon as Coupon & {
            processedPaymentIds?: string[];
          }
        ).processedPaymentIds?.includes(paymentId!.toString());

        if (!alreadyProcessed) {
          throw new Error("Unable to update coupon usage");
        }
      }

      await paymentCollection.updateOne(
        {
          _id: paymentId,
          fulfillmentLockId: lockId,
        },
        {
          $set: {
            couponUsageApplied: true,
            updatedAt: new Date(),
          },
        },
      );
    }

    // Clear purchased products from buyer cart
    if (!lockedPayment.cartCleared) {
      await getCartCollection().updateOne(
        { buyerId: lockedPayment.buyerId },
        {
          $pull: {
            items: {
              productId: {
                $in: order.items.map((item) => item.productId),
              },
            },
          },
          $set: {
            updatedAt: new Date(),
          },
        },
      );

      await paymentCollection.updateOne(
        {
          _id: paymentId,
          fulfillmentLockId: lockId,
        },
        {
          $set: {
            cartCleared: true,
            updatedAt: new Date(),
          },
        },
      );
    }

    // Complete fulfillment and release lock
    const completed = await paymentCollection.updateOne(
      {
        _id: paymentId,
        fulfillmentLockId: lockId,
      },
      {
        $set: {
          status: "Paid",
          fulfillmentStatus: "Completed",
          updatedAt: new Date(),
        },
        $unset: {
          fulfillmentLockId: "",
          fulfillmentLockUntil: "",
        },
      },
    );

    if (completed.modifiedCount === 0) {
      throw new Error("Unable to complete payment fulfillment");
    }

    // Send payment success notification to buyer
    await safeCreateNotificationOnce(
      {
        userId: lockedPayment.buyerId,
        title: "Payment successful",
        message: `Your payment for order ${lockedPayment.orderNumber} was successful.`,
        type: "Payment",
        link: "/dashboard/buyer/orders",
      },
      `payment:paid:${paymentId!.toString()}:buyer:${lockedPayment.buyerId}`,
    );

    // Send new paid order notification to each seller
    const sellerIds = [
      ...new Set(
        order.items
          .map((item) => item.sellerId)
          .filter((sellerId): sellerId is string => Boolean(sellerId)),
      ),
    ];

    await Promise.all(
      sellerIds.map((sellerId) =>
        safeCreateNotificationOnce(
          {
            userId: sellerId,
            title: "New paid order",
            message: `A new paid order ${lockedPayment.orderNumber} includes your product(s).`,
            type: "Order",
            link: "/dashboard/seller/orders",
          },
          `payment:paid:${paymentId!.toString()}:seller:${sellerId}`,
        ),
      ),
    );

    return paymentCollection.findOne({
      _id: paymentId,
    });
  } catch (error) {
    // Release lock after an error so Stripe retry can continue
    await paymentCollection.updateOne(
      {
        _id: paymentId,
        fulfillmentLockId: lockId,
      },
      {
        $unset: {
          fulfillmentLockId: "",
          fulfillmentLockUntil: "",
        },
        $set: {
          updatedAt: new Date(),
        },
      },
    );

    throw error;
  }
}

// Mark payment failed
export async function failPayment(
  sessionId: string,
  eventId?: string,
) {
  const paymentCollection = getPaymentCollection();

  const payment = await paymentCollection.findOne({
    stripeSessionId: sessionId,
  });

  if (!payment) {
    throw new Error("Payment record not found");
  }

  if (
    payment.status === "Paid" ||
    payment.status === "Refunded"
  ) {
    return payment;
  }

  const now = new Date();

  const result = await paymentCollection.updateOne(
    {
      _id: payment._id,
      status: "Pending",
    },
    {
      $set: {
        status: "Failed",
        updatedAt: now,
      },
      ...(eventId
        ? {
            $addToSet: {
              processedWebhookEventIds: eventId,
            },
          }
        : {}),
    },
  );

  if (result.modifiedCount === 0) {
    const latestPayment = await paymentCollection.findOne({
      _id: payment._id,
    });

    if (!latestPayment) {
      throw new Error("Payment record not found");
    }

    return latestPayment;
  }

  await getOrderCollection().updateOne(
    {
      _id: new ObjectId(payment.orderId),
      buyerId: payment.buyerId,
      paymentStatus: "Pending",
    },
    {
      $set: {
        paymentStatus: "Failed",
        updatedAt: now,
      },
    },
  );

  // Notify buyer about failed payment
  await safeCreateNotificationOnce(
    {
      userId: payment.buyerId,
      title: "Payment failed",
      message: `Payment for order ${payment.orderNumber} could not be completed. Please try again.`,
      type: "Payment",
      link: "/dashboard/buyer/orders",
    },
    `payment:failed:${payment._id!.toString()}:buyer:${payment.buyerId}`,
  );

  return paymentCollection.findOne({
    _id: payment._id,
  });
}

// Buyer payment history
export async function getBuyerPayments(buyerId: string) {
  return getPaymentCollection()
    .find({ buyerId })
    .sort({ createdAt: -1 })
    .toArray();
}

// Admin payment history
export async function getAllPayments() {
  return getPaymentCollection()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}

// Verify Stripe Checkout Session for the authenticated buyer
export async function verifyCheckoutSession(
  sessionId: string,
  buyerId: string,
) {
  if (!stripe) {
    throwError("Stripe is not configured", 503);
  }

  if (!sessionId || !sessionId.startsWith("cs_")) {
    throwError("Invalid checkout session ID");
  }

  const payment = await getPaymentCollection().findOne({
    stripeSessionId: sessionId,
    buyerId,
  });

  if (!payment) {
    throwError("Payment record not found", 404);
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);

  // Verify session ownership using Stripe metadata
  if (session.metadata?.buyerId !== buyerId) {
    throwError("Payment session ownership verification failed", 403);
  }

  const isStripePaid = session.payment_status === "paid";

  return {
    success: true,
    payment: {
      orderId: payment.orderId,
      orderNumber: payment.orderNumber,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      fulfillmentStatus: payment.fulfillmentStatus || "Pending",
      stripePaymentStatus: session.payment_status,
      isVerified: isStripePaid && payment.status === "Paid",
    },
  };
}