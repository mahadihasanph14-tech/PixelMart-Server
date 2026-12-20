import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

const ORDER_COLLECTION = "orders";

export async function getAllPayments(filters: {
  search?: string;
  paymentStatus?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));

  const query: any = {
    paymentStatus: { $exists: true },
  };

  if (filters.paymentStatus && filters.paymentStatus !== "All") {
    query.paymentStatus = filters.paymentStatus;
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim();

    query.$or = [
      { orderNumber: { $regex: search, $options: "i" } },
      { buyerEmail: { $regex: search, $options: "i" } },
      { paymentIntentId: { $regex: search, $options: "i" } },
      { stripePaymentIntentId: { $regex: search, $options: "i" } },
      { stripeSessionId: { $regex: search, $options: "i" } },
    ];

    if (ObjectId.isValid(search)) {
      query.$or.push({ _id: new ObjectId(search) });
    }
  }

  const collection = getDb().collection(ORDER_COLLECTION);

  const [payments, total, summary] = await Promise.all([
    collection
      .find(query)
      .project({
        orderNumber: 1,
        buyerId: 1,
        buyerEmail: 1,
        buyerName: 1,
        totalAmount: 1,
        currency: 1,
        paymentStatus: 1,
        paymentIntentId: 1,
        stripePaymentIntentId: 1,
        stripeSessionId: 1,
        paymentMethod: 1,
        status: 1,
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
          $group: {
            _id: "$paymentStatus",
            count: { $sum: 1 },
            amount: { $sum: "$totalAmount" },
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

  const payment = await getDb()
    .collection(ORDER_COLLECTION)
    .findOne({
      _id: new ObjectId(paymentId),
      paymentStatus: { $exists: true },
    });

  if (!payment) {
    throw new Error("Payment record not found");
  }

  return payment;
}