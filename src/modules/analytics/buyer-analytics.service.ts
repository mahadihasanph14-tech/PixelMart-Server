import { getDb } from "../../config/db";

import {
  buyerMonthlySpendingPipeline,
  buyerOrderStatusPipeline,
  buyerCategorySpendingPipeline,
} from "./pipelines/buyer-dashboard.pipeline";

export async function getBuyerAnalytics(buyerId: string) {
  const db = getDb();
  const orders = db.collection("orders");

  const [
    totalOrders,
    paidOrders,
    pendingOrders,
    cancelledOrders,
    spendingResult,
    monthlySpending,
    orderStatuses,
    categorySpending,
    recentOrders,
  ] = await Promise.all([
    orders.countDocuments({ buyerId }),

    orders.countDocuments({
      buyerId,
      paymentStatus: "Paid",
    }),

    orders.countDocuments({
      buyerId,
      orderStatus: "Pending",
    }),

    orders.countDocuments({
      buyerId,
      orderStatus: "Cancelled",
    }),

    orders.aggregate([
      {
        $match: {
          buyerId,
          paymentStatus: "Paid",
        },
      },
      {
        $group: {
          _id: null,
          totalSpending: {
            $sum: "$totalAmount",
          },
        },
      },
    ]).toArray(),

    orders.aggregate(
      buyerMonthlySpendingPipeline(buyerId)
    ).toArray(),

    orders.aggregate(
      buyerOrderStatusPipeline(buyerId)
    ).toArray(),

    orders.aggregate(
      buyerCategorySpendingPipeline(buyerId)
    ).toArray(),

    orders.find(
      { buyerId },
      {
        projection: {
          orderNumber: 1,
          totalAmount: 1,
          orderStatus: 1,
          paymentStatus: 1,
          createdAt: 1,
        },
      }
    ).sort({ createdAt: -1 }).limit(5).toArray(),
  ]);

  return {
    stats: {
      totalOrders,
      paidOrders,
      pendingOrders,
      cancelledOrders,
      totalSpending: spendingResult[0]?.totalSpending || 0,
    },

    monthlySpending: monthlySpending.map((item) => ({
      month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
      spending: item.spending,
      orders: item.orders,
    })),

    orderStatuses: orderStatuses.map((item) => ({
      status: item._id || "Unknown",
      count: item.count,
    })),

    categorySpending: categorySpending.map((item) => ({
      category: item._id,
      spending: item.spending,
      items: item.items,
    })),

    recentOrders,
  };
}