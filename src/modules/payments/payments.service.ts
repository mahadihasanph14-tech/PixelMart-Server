import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { stripe } from "../../config/stripe";
import { randomUUID } from "node:crypto";

import type { Order } from "../orders/orders.model";
import { createOrder } from "../orders/orders.service";

import {
  Cart,
  CART_COLLECTION,
} from "../cart/cart.model";

import {
  Product,
  PRODUCT_COLLECTION,
} from "../products/products.model";

import {
  Coupon,
  COUPON_COLLECTION,
} from "../admin/admin-coupons.model";

import type {
  ShippingAddress,
  OrderPayment,
} from "../orders/orders.model";

import {
  safeCreateNotificationOnce,
} from "../notifications/notifications.service";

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

function throwError(
  message: string,
  statusCode = 400,
): never {
  throw Object.assign(new Error(message), {
    statusCode,
  });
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

  if (
    coupon.usageLimit > 0 &&
    coupon.usageCount >= coupon.usageLimit
  ) {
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
    discountAmount = Math.min(
      discountAmount,
      coupon.maxDiscount,
    );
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

  const cart = await getCartCollection().findOne({
    buyerId,
  });

  if (!cart || cart.items.length === 0) {
    throwError("Your cart is empty");
  }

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

    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1
    ) {
      throwError(`Invalid quantity for ${product.name}`);
    }

    if (product.stock < item.quantity) {
      throwError(
        `Insufficient stock for ${product.name}`,
      );
    }

    products.push(product);
  }

  const subtotal = products.reduce((total, product) => {
    const cartItem = cart.items.find(
      (item) =>
        item.productId === product._id!.toString(),
    );

    return (
      total +
      product.price * (cartItem?.quantity || 0)
    );
  }, 0);

  const {
    couponCode: validatedCouponCode,
    discountAmount,
  } = await calculateCouponDiscount(
    couponCode,
    subtotal,
  );

  const shippingCost = 0;

  const totalAmount = Math.max(
    0,
    Math.round(
      (subtotal + shippingCost - discountAmount) * 100,
    ) / 100,
  );

  if (totalAmount <= 0) {
    throwError(
      "Checkout amount must be greater than zero",
    );
  }

  const orderItems = products.map((product) => {
    const cartItem = cart.items.find(
      (item) =>
        item.productId === product._id!.toString(),
    );

    return {
      productId: product._id!.toString(),
      quantity: cartItem!.quantity,
    };
  });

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
    const now = new Date();

    const lineItems = products.map((product) => {
      const cartItem = cart.items.find(
        (item) =>
          item.productId === product._id!.toString(),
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
          unit_amount: Math.round(
            product.price * 100,
          ),
        },
        quantity: cartItem!.quantity,
      };
    });

    let stripeCouponId: string | undefined;

    if (discountAmount > 0) {
      const stripeCoupon = await stripe.coupons.create({
        amount_off: Math.round(
          discountAmount * 100,
        ),
        currency: "usd",
        duration: "once",
        name:
          validatedCouponCode ||
          "PixelMart Discount",
      });

      stripeCouponId = stripeCoupon.id;
    }

    const baseUrl = (
      process.env.CLIENT_URL ||
      "http://localhost:3000"
    ).replace(/\/$/, "");

    const session =
      await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        line_items: lineItems,

        ...(stripeCouponId
          ? {
              discounts: [
                {
                  coupon: stripeCouponId,
                },
              ],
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
      throw new Error(
        "Unable to create Stripe checkout URL",
      );
    }

    const payment: OrderPayment = {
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

    const updateResult =
      await getOrderCollection().updateOne(
        {
          _id: order._id,
          buyerId,
          paymentStatus: "Pending",
        },
        {
          $set: {
            subtotal,
            shippingCost,
            discountAmount,
            couponCode: validatedCouponCode,
            totalAmount,
            paymentMethod: "Stripe",
            payment,
            updatedAt: now,
          },
        },
      );

    if (updateResult.modifiedCount === 0) {
      throw new Error(
        "Unable to attach payment information to order",
      );
    }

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
    if (stripeSessionId) {
      try {
        await stripe.checkout.sessions.expire(
          stripeSessionId,
        );
      } catch (expireError) {
        console.error(
          "Stripe session expiration failed:",
          expireError,
        );
      }
    }

    await getOrderCollection().deleteOne({
      _id: order._id,
      buyerId,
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
  const orderCollection = getOrderCollection();

  const order = await orderCollection.findOne({
    "payment.stripeSessionId": sessionId,
  });

  if (!order || !order._id || !order.payment) {
    throw new Error("Payment record not found");
  }

  const orderId = order._id;
  const paymentMarker = orderId.toString();

  if (order.payment.status === "Refunded") {
    throw new Error(
      "Cannot complete a refunded payment",
    );
  }

  if (
    eventId &&
    order.payment.processedWebhookEventIds?.includes(
      eventId,
    ) &&
    order.payment.fulfillmentStatus === "Completed"
  ) {
    return order.payment;
  }

  const now = new Date();
  const lockId = randomUUID();
  const lockUntil = new Date(
    now.getTime() + 5 * 60 * 1000,
  );

  const lockResult = await orderCollection.updateOne(
    {
      _id: orderId,
      "payment.status": {
        $in: ["Pending", "Paid", "Failed"],
      },
      "payment.fulfillmentStatus": {
        $ne: "Completed",
      },
      $or: [
        {
          "payment.fulfillmentLockUntil": {
            $exists: false,
          },
        },
        {
          "payment.fulfillmentLockUntil": {
            $lte: now,
          },
        },
      ],
    },
    {
      $set: {
        "payment.status": "Paid",
        "payment.stripePaymentIntentId":
          paymentIntentId ||
          order.payment.stripePaymentIntentId,
        "payment.fulfillmentStatus": "Processing",
        "payment.fulfillmentLockId": lockId,
        "payment.fulfillmentLockUntil": lockUntil,
        "payment.updatedAt": now,
      },
      ...(eventId
        ? {
            $addToSet: {
              "payment.processedWebhookEventIds":
                eventId,
            },
          }
        : {}),
    },
  );

  if (lockResult.modifiedCount === 0) {
    const latestOrder = await orderCollection.findOne({
      _id: orderId,
    });

    if (!latestOrder?.payment) {
      throw new Error("Payment record not found");
    }

    if (
      latestOrder.payment.fulfillmentStatus ===
      "Completed"
    ) {
      return latestOrder.payment;
    }

    if (latestOrder.payment.status === "Failed") {
      throw new Error("Payment is marked as failed");
    }

    throw new Error(
      "Payment fulfillment is already processing",
    );
  }

  try {
    const lockedOrder = await orderCollection.findOne({
      _id: orderId,
      "payment.fulfillmentLockId": lockId,
    });

    if (!lockedOrder?.payment) {
      throw new Error(
        "Unable to acquire payment fulfillment lock",
      );
    }

    const payment = lockedOrder.payment;

    await orderCollection.updateOne(
      {
        _id: orderId,
        paymentStatus: {
          $in: ["Pending", "Failed"],
        },
      },
      {
        $set: {
          paymentStatus: "Paid",
          paymentId:
            paymentIntentId || sessionId,
          updatedAt: new Date(),
        },
      },
    );

    // Fulfill products exactly once
    const fulfilledProductIds =
      payment.fulfilledProductIds || [];

    for (const item of lockedOrder.items) {
      if (
        fulfilledProductIds.includes(item.productId)
      ) {
        continue;
      }

      if (!ObjectId.isValid(item.productId)) {
        throw new Error(
          `Invalid product ID: ${item.productId}`,
        );
      }

      const productId = new ObjectId(item.productId);

      const result = await getProductCollection().updateOne(
        {
          _id: productId,
          processedPaymentIds: {
            $ne: paymentMarker,
          },
          stock: {
            $gte: item.quantity,
          },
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
        const existingProduct =
          await getProductCollection().findOne({
            _id: productId,
          });

        if (!existingProduct) {
          throw new Error(
            `Product not found: ${item.productId}`,
          );
        }

        const processedIds = (
          existingProduct as Product & {
            processedPaymentIds?: string[];
          }
        ).processedPaymentIds || [];

        if (!processedIds.includes(paymentMarker)) {
          throw new Error(
            `Unable to fulfill product ${item.productId}: insufficient stock or update conflict`,
          );
        }
      }

      await orderCollection.updateOne(
        {
          _id: orderId,
          "payment.fulfillmentLockId": lockId,
        },
        {
          $addToSet: {
            "payment.fulfilledProductIds":
              item.productId,
          },
          $set: {
            "payment.updatedAt": new Date(),
          },
        },
      );
    }

    // Update coupon usage exactly once
    if (
      lockedOrder.couponCode &&
      !payment.couponUsageApplied
    ) {
      const couponResult =
        await getCouponCollection().updateOne(
          {
            code: lockedOrder.couponCode,
            processedPaymentIds: {
              $ne: paymentMarker,
            },
          },
          {
            $inc: {
              usageCount: 1,
            },
            $addToSet: {
              processedPaymentIds: paymentMarker,
            },
            $set: {
              updatedAt: new Date(),
            },
          },
        );

      if (couponResult.modifiedCount === 0) {
        const coupon =
          await getCouponCollection().findOne({
            code: lockedOrder.couponCode,
          });

        if (!coupon) {
          throw new Error(
            "Coupon not found during payment fulfillment",
          );
        }

        const processedIds = (
          coupon as Coupon & {
            processedPaymentIds?: string[];
          }
        ).processedPaymentIds || [];

        if (!processedIds.includes(paymentMarker)) {
          throw new Error(
            "Unable to update coupon usage",
          );
        }
      }

      await orderCollection.updateOne(
        {
          _id: orderId,
          "payment.fulfillmentLockId": lockId,
        },
        {
          $set: {
            "payment.couponUsageApplied": true,
            "payment.updatedAt": new Date(),
          },
        },
      );
    }

    // Clear purchased products from cart
    if (!payment.cartCleared) {
      await getCartCollection().updateOne(
        {
          buyerId: lockedOrder.buyerId,
        },
        {
          $pull: {
            items: {
              productId: {
                $in: lockedOrder.items.map(
                  (item) => item.productId,
                ),
              },
            },
          },
          $set: {
            updatedAt: new Date(),
          },
        },
      );

      await orderCollection.updateOne(
        {
          _id: orderId,
          "payment.fulfillmentLockId": lockId,
        },
        {
          $set: {
            "payment.cartCleared": true,
            "payment.updatedAt": new Date(),
          },
        },
      );
    }

    // Mark fulfillment completed
    const completed = await orderCollection.updateOne(
      {
        _id: orderId,
        "payment.fulfillmentLockId": lockId,
      },
      {
        $set: {
          "payment.status": "Paid",
          "payment.fulfillmentStatus": "Completed",
          "payment.updatedAt": new Date(),
        },
        $unset: {
          "payment.fulfillmentLockId": "",
          "payment.fulfillmentLockUntil": "",
        },
      },
    );

    if (completed.modifiedCount === 0) {
      throw new Error(
        "Unable to complete payment fulfillment",
      );
    }

    // Buyer notification
    await safeCreateNotificationOnce(
      {
        userId: lockedOrder.buyerId,
        title: "Payment successful",
        message:
          `Your payment for order ${lockedOrder.orderNumber} was successful.`,
        type: "Payment",
        link: "/dashboard/buyer/orders",
      },
      `payment:paid:${paymentMarker}:buyer:${lockedOrder.buyerId}`,
    );

    // Seller notifications
    const sellerIds = [
      ...new Set(
        lockedOrder.items
          .map((item) => item.sellerId)
          .filter((sellerId) => Boolean(sellerId)),
      ),
    ];

    await Promise.all(
      sellerIds.map((sellerId) =>
        safeCreateNotificationOnce(
          {
            userId: sellerId,
            title: "New paid order",
            message:
              `A new paid order ${lockedOrder.orderNumber} includes your product(s).`,
            type: "Order",
            link: "/dashboard/seller/orders",
          },
          `payment:paid:${paymentMarker}:seller:${sellerId}`,
        ),
      ),
    );

    const completedOrder =
      await orderCollection.findOne({
        _id: orderId,
      });

    return completedOrder?.payment;
  } catch (error) {
    await orderCollection.updateOne(
      {
        _id: orderId,
        "payment.fulfillmentLockId": lockId,
      },
      {
        $unset: {
          "payment.fulfillmentLockId": "",
          "payment.fulfillmentLockUntil": "",
        },
        $set: {
          "payment.updatedAt": new Date(),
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
  const orderCollection = getOrderCollection();

  const order = await orderCollection.findOne({
    "payment.stripeSessionId": sessionId,
  });

  if (!order || !order._id || !order.payment) {
    throw new Error("Payment record not found");
  }

  if (
    order.payment.status === "Paid" ||
    order.payment.status === "Refunded"
  ) {
    return order.payment;
  }

  const now = new Date();

  const result = await orderCollection.updateOne(
    {
      _id: order._id,
      "payment.status": "Pending",
    },
    {
      $set: {
        "payment.status": "Failed",
        "payment.updatedAt": now,
        paymentStatus: "Failed",
        updatedAt: now,
      },
      ...(eventId
        ? {
            $addToSet: {
              "payment.processedWebhookEventIds":
                eventId,
            },
          }
        : {}),
    },
  );

  if (result.modifiedCount === 0) {
    const latestOrder = await orderCollection.findOne({
      _id: order._id,
    });

    return latestOrder?.payment;
  }

  await safeCreateNotificationOnce(
    {
      userId: order.buyerId,
      title: "Payment failed",
      message:
        `Payment for order ${order.orderNumber} could not be completed. Please try again.`,
      type: "Payment",
      link: "/dashboard/buyer/orders",
    },
    `payment:failed:${order._id.toString()}:buyer:${order.buyerId}`,
  );

  const updatedOrder = await orderCollection.findOne({
    _id: order._id,
  });

  return updatedOrder?.payment;
}

// Buyer payment history
export async function getBuyerPayments(
  buyerId: string,
) {
  const orders = await getOrderCollection()
    .find({
      buyerId,
      payment: {
        $exists: true,
      },
    })
    .sort({
      createdAt: -1,
    })
    .toArray();

  return orders.map((order) => ({
    _id: order._id,
    orderId: order._id?.toString(),
    orderNumber: order.orderNumber,
    buyerId: order.buyerId,
    buyerEmail: order.buyerEmail,
    totalAmount: order.totalAmount,
    ...order.payment,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  }));
}

// Admin payment history
export async function getAllPayments() {
  const orders = await getOrderCollection()
    .find({
      payment: {
        $exists: true,
      },
    })
    .sort({
      createdAt: -1,
    })
    .toArray();

  return orders.map((order) => ({
    _id: order._id,
    orderId: order._id?.toString(),
    orderNumber: order.orderNumber,
    buyerId: order.buyerId,
    buyerEmail: order.buyerEmail,
    totalAmount: order.totalAmount,
    ...order.payment,
    paymentMethod: order.paymentMethod,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  }));
}

// Verify Stripe Checkout Session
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

  const order = await getOrderCollection().findOne({
    "payment.stripeSessionId": sessionId,
    buyerId,
  });

  if (!order || !order.payment) {
    throwError("Payment record not found", 404);
  }

  const session =
    await stripe.checkout.sessions.retrieve(sessionId);

  if (session.metadata?.buyerId !== buyerId) {
    throwError(
      "Payment session ownership verification failed",
      403,
    );
  }

  const isStripePaid =
    session.payment_status === "paid";

  return {
    success: true,
    payment: {
      orderId: order._id?.toString(),
      orderNumber: order.orderNumber,
      amount: order.payment.amount,
      currency: order.payment.currency,
      status: order.payment.status,
      fulfillmentStatus:
        order.payment.fulfillmentStatus || "Pending",
      stripePaymentStatus: session.payment_status,
      isVerified:
        isStripePaid &&
        order.payment.status === "Paid",
    },
  };
}