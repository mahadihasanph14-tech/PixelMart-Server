import { getDb } from "../../config/db";
import { PRODUCT_COLLECTION } from "../products/products.model";

import {
  sellerMonthlySalesPipeline,
  sellerTopProductsPipeline,
  sellerOrderStatusPipeline,
} from "./pipelines/seller-dashboard.pipeline";

export async function getSellerAnalytics(sellerId: string) {
  const db = getDb();

  const products = db.collection(PRODUCT_COLLECTION);
  const orders = db.collection("orders");

  const [
    totalProducts,
    approvedProducts,
    pendingProducts,
    totalOrders,
    paidOrders,
    revenueResult,
    monthlySales,
    topProducts,
    orderStatuses,
  ] = await Promise.all([
    products.countDocuments({ sellerId }),

    products.countDocuments({
      sellerId,
      status: "Approved",
    }),

    products.countDocuments({
      sellerId,
      status: "Pending",
    }),

    orders.countDocuments({ sellerId }),

    orders.countDocuments({
      sellerId,
      paymentStatus: "Paid",
    }),

    orders.aggregate([
      {
        $match: {
          sellerId,
          paymentStatus: "Paid",
        },
      },
      { $unwind: "$items" },
      {
        $match: {
          "items.sellerId": sellerId,
        },
      },
      {
        $group: {
          _id: null,
          revenue: {
            $sum: {
              $multiply: [
                "$items.price",
                "$items.quantity",
              ],
            },
          },
          unitsSold: {
            $sum: "$items.quantity",
          },
        },
      },
    ]).toArray(),

    orders.aggregate(
      sellerMonthlySalesPipeline(sellerId)
    ).toArray(),

    orders.aggregate(
      sellerTopProductsPipeline(sellerId)
    ).toArray(),

    orders.aggregate(
      sellerOrderStatusPipeline(sellerId)
    ).toArray(),
  ]);

  const grossRevenue = revenueResult[0]?.revenue || 0;
  const unitsSold = revenueResult[0]?.unitsSold || 0;

  // PixelMart platform commission: 10%
  const platformCommission = grossRevenue * 0.1;
  const estimatedEarnings = grossRevenue - platformCommission;

  return {
    stats: {
      totalProducts,
      approvedProducts,
      pendingProducts,
      totalOrders,
      paidOrders,
      unitsSold,
      grossRevenue,
      platformCommission,
      estimatedEarnings,
    },

    monthlySales: monthlySales.map((item) => ({
      month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
      revenue: item.revenue,
      orders: item.orders,
      unitsSold: item.unitsSold,
    })),

    topProducts,

    orderStatuses: orderStatuses.map((item) => ({
      status: item._id || "Unknown",
      count: item.count,
    })),
  };
}