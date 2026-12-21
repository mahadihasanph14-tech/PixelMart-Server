import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { stripe } from "../../config/stripe";

import { Order } from "../orders/orders.model";
import { createOrder } from "../orders/orders.service";

import { Cart, CART_COLLECTION } from "../cart/cart.model";
import { Product, PRODUCT_COLLECTION } from "../products/products.model";

import {
  Coupon,
  COUPON_COLLECTION,
} from "../admin/admin-coupons.model";

import {
  Payment,
  PAYMENT_COLLECTION,
} from "./payments.model";

import type { ShippingAddress } from "../orders/orders.model";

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

// Validate Coupon and Calculate Discount
async function calculateCouponDiscount(
  code: string | undefined,
  subtotal: number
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
      `Minimum order amount for this coupon is $${coupon.minOrderAmount}`
    );
  }

  let discountAmount = 0;

  if (coupon.discountType === "Percentage") {
    discountAmount =
      (subtotal * coupon.discountValue) / 100;
  } else {
    discountAmount = coupon.discountValue;
  }

  if (coupon.maxDiscount && coupon.maxDiscount > 0) {
    discountAmount = Math.min(
      discountAmount,
      coupon.maxDiscount
    );
  }

  discountAmount = Math.min(
    subtotal,
    Math.round(discountAmount * 100) / 100
  );

  return {
    couponCode,
    discountAmount,
  };
}

// Create Stripe Checkout Session from Cart
export async function createCheckoutSession(
  buyerId: string,
  buyerEmail: string,
  shippingAddress: ShippingAddress,
  couponCode?: string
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

  const orderItems: {
    productId: string;
    quantity: number;
  }[] = [];

  const products: Product[] = [];

  // Verify actual products and prices from MongoDB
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
      throwError(`Insufficient stock for ${product.name}`);
    }

    products.push(product);

    orderItems.push({
      productId: item.productId,
      quantity: item.quantity,
    });
  }

  // One seller per order
  const sellerIds = new Set(
    products.map((product) => product.sellerId)
  );

  if (sellerIds.size !== 1) {
    throwError(
      "Please checkout products from one seller at a time"
    );
  }

  // Calculate actual subtotal from database prices
  const subtotal = products.reduce((total, product) => {
    const cartItem = cart.items.find(
      (item) => item.productId === product._id!.toString()
    );

    return (
      total +
      product.price * (cartItem?.quantity || 0)
    );
  }, 0);

  const {
    couponCode: validatedCouponCode,
    discountAmount,
  } = await calculateCouponDiscount(couponCode, subtotal);

  const shippingCost = 0;

  const totalAmount = Math.max(
    0,
    Math.round(
      (subtotal + shippingCost - discountAmount) * 100
    ) / 100
  );

  if (totalAmount <= 0) {
    throwError("Checkout amount must be greater than zero");
  }

  // Create Pending Order
  const order = await createOrder(
    {
      items: orderItems,
      shippingAddress,
      paymentMethod: "Stripe",
    },
    buyerId,
    buyerEmail
  );

  try {
    // Save coupon discount in order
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
      }
    );

    const lineItems = products.map((product) => {
      const cartItem = cart.items.find(
        (item) => item.productId === product._id!.toString()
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

    // Create Stripe Coupon for server-calculated discount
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

    const baseUrl =
      process.env.CLIENT_URL || "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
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
        `${baseUrl}/dashboard/buyer/orders` +
        `?payment=success&session_id={CHECKOUT_SESSION_ID}`,

      cancel_url:
        `${baseUrl}/dashboard/buyer/orders?payment=cancelled`,
    });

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
    // Remove order if Stripe session creation fails
    await getOrderCollection().deleteOne({
      _id: order._id,
      paymentStatus: "Pending",
    });

    throw error;
  }
}

// Complete Payment - Stripe Webhook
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

  // Atomic update prevents duplicate webhook processing
  const paymentResult = await getPaymentCollection().updateOne(
    {
      stripeSessionId: sessionId,
      status: "Pending",
    },
    {
      $set: {
        status: "Paid",
        stripePaymentIntentId: paymentIntentId,
        updatedAt: now,
      },
    }
  );

  if (paymentResult.modifiedCount === 0) {
    return getPaymentCollection().findOne({
      stripeSessionId: sessionId,
    });
  }

  const order = await getOrderCollection().findOne({
    _id: new ObjectId(payment.orderId),
    buyerId: payment.buyerId,
  });

  if (!order) {
    throw new Error("Related order not found");
  }

  await getOrderCollection().updateOne(
    {
      _id: order._id,
      paymentStatus: "Pending",
    },
    {
      $set: {
        paymentStatus: "Paid",
        paymentId: paymentIntentId || sessionId,
        updatedAt: now,
      },
    }
  );

  // Reduce stock and update product sales
  for (const item of order.items) {
    await getProductCollection().updateOne(
      {
        _id: new ObjectId(item.productId),
      },
      {
        $inc: {
          stock: -item.quantity,
          totalSales: item.quantity,
        },
        $set: {
          updatedAt: now,
        },
      }
    );
  }

  // Increment coupon usage after successful payment
  if (order.couponCode) {
    await getCouponCollection().updateOne(
      {
        code: order.couponCode,
      },
      {
        $inc: {
          usageCount: 1,
        },
        $set: {
          updatedAt: now,
        },
      }
    );
  }

  // Clear buyer cart after successful payment
  await getCartCollection().updateOne(
    {
      buyerId: payment.buyerId,
    },
    {
      $set: {
        items: [],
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
    {
      stripeSessionId: sessionId,
      status: "Pending",
    },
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