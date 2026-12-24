import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import type { Order } from "../orders/orders.model";

const ORDER_COLLECTION = "orders";

function getCollection() {
  return getDb().collection<Order>(ORDER_COLLECTION);
}

export async function getAllPayments(filters: {
  search?: string;
  paymentStatus?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(filters.limit) || 10),
  );

  const query: Record<string, any> = {
    payment: { $exists: true },
  };

  if (
    filters.paymentStatus &&
    filters.paymentStatus !== "All"
  ) {
    query["payment.status"] = filters.paymentStatus;
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim();

    query.$or = [
      { orderNumber: { $regex: search, $options: "i" } },
      { buyerEmail: { $regex: search, $options: "i" } },
      {
        "payment.stripePaymentIntentId": {
          $regex: search,
          $options: "i",
        },
      },
      {
        "payment.stripeSessionId": {
          $regex: search,
          $options: "i",
        },
      },
    ];

    if (ObjectId.isValid(search)) {
      query.$or.push({
        _id: new ObjectId(search),
      });
    }
  }

  const collection = getCollection();

  const [orders, total, summary] = await Promise.all([
    collection
      .find(query)
      .project({
        orderNumber: 1,
        buyerId: 1,
        buyerEmail: 1,
        sellerId: 1,
        items: 1,
        subtotal: 1,
        discountAmount: 1,
        totalAmount: 1,
        paymentStatus: 1,
        paymentMethod: 1,
        payment: 1,
        orderStatus: 1,
        createdAt: 1,
        updatedAt: 1,
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),

    collection.countDocuments(query),

    collection
      .aggregate([
        {
          $match: {
            payment: { $exists: true },
          },
        },
        {
          $group: {
            _id: "$payment.status",
            count: { $sum: 1 },
            amount: { $sum: "$payment.amount" },
          },
        },
      ])
      .toArray(),
  ]);

  const stats = {
    totalPayments: 0,
    paidPayments: 0,
    pendingPayments: 0,
    failedPayments: 0,
    refundedPayments: 0,
    totalRevenue: 0,
  };

  for (const item of summary) {
    const count = Number(item.count || 0);
    const amount = Number(item.amount || 0);

    stats.totalPayments += count;

    switch (item._id) {
      case "Paid":
        stats.paidPayments = count;
        stats.totalRevenue = amount;
        break;

      case "Pending":
        stats.pendingPayments = count;
        break;

      case "Failed":
        stats.failedPayments = count;
        break;

      case "Refunded":
        stats.refundedPayments = count;
        break;
    }
  }

  const payments = orders.map((order) => ({
    _id: order._id,
    orderId: order._id?.toString(),
    orderNumber: order.orderNumber,
    buyerId: order.buyerId,
    buyerEmail: order.buyerEmail,
    sellerId: order.sellerId,
    items: order.items,
    totalAmount: order.totalAmount,
    paymentStatus: order.payment?.status,
    paymentMethod: order.paymentMethod,
    payment: order.payment,
    orderStatus: order.orderStatus,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  }));

  return {
    payments,
    stats,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getPaymentById(paymentId: string) {
  if (!ObjectId.isValid(paymentId)) {
    throw new Error("Invalid payment ID");
  }

  const order = await getCollection().findOne({
    _id: new ObjectId(paymentId),
    payment: { $exists: true },
  });

  if (!order) {
    throw new Error("Payment record not found");
  }

  return {
    ...order,
    paymentStatus: order.payment?.status,
  };
}