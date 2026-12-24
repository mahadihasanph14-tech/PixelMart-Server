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

  const sellerOrderFilter = {
    $or: [
      { sellerId },
      { "items.sellerId": sellerId },
    ],
  };

  const paidSellerOrderFilter = {
    $and: [
      sellerOrderFilter,
      {
        $or: [
          { paymentStatus: "Paid" },
          { "payment.status": "Paid" },
        ],
      },
    ],
  };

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

    orders.countDocuments(sellerOrderFilter),

    orders.countDocuments(paidSellerOrderFilter),

    orders.aggregate([
      {
        $match: paidSellerOrderFilter,
      },
      {
        $unwind: "$items",
      },
      {
        $match: {
          "items.sellerId": sellerId,
        },
      },
      {
        $group: {
          _id: null,
          grossRevenue: {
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

  const grossRevenue = Number(
    revenueResult[0]?.grossRevenue || 0
  );

  const unitsSold = Number(
    revenueResult[0]?.unitsSold || 0
  );

  const commissionRate = 10;

  const commissionAmount =
    grossRevenue * (commissionRate / 100);

  const estimatedEarnings =
    grossRevenue - commissionAmount;

  return {
    stats: {
      totalProducts,
      approvedProducts,
      pendingProducts,
      totalOrders,
      paidOrders,
      unitsSold,
      grossRevenue,
      commissionRate,
      commissionAmount,
      estimatedEarnings,
    },

    monthlySales,
    topProducts,
    orderStatuses,
  };
}