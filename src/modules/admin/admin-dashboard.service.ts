import { getDb } from "../../config/db";

import {
  adminMonthlySalesPipeline,
  adminOrderStatusPipeline,
  adminTopProductsPipeline,
  adminCategorySalesPipeline,
} from "../analytics/pipelines/admin-dashboard.pipeline";

export async function getAdminDashboardStats() {
  const db = getDb();

  const users = db.collection("user");
  const products = db.collection("products");
  const orders = db.collection("orders");
  const applications = db.collection("sellerApplications");

  const paidOrderFilter = {
    $or: [
      { paymentStatus: "Paid" },
      { "payment.status": "Paid" },
    ],
  };

  const [
    totalUsers,
    totalBuyers,
    totalSellers,
    totalProducts,
    approvedProducts,
    pendingProducts,
    totalOrders,
    paidOrders,
    pendingApplications,
    revenueResult,
    recentUsers,
    recentOrders,
    monthlySales,
    orderStatusResult,
    topProducts,
    categorySales,
  ] = await Promise.all([
    users.countDocuments(),

    users.countDocuments({ role: "Buyer" }),

    users.countDocuments({ role: "Seller" }),

    products.countDocuments(),

    products.countDocuments({ status: "Approved" }),

    products.countDocuments({ status: "Pending" }),

    orders.countDocuments(),

    orders.countDocuments(paidOrderFilter),

    applications.countDocuments({ status: "Pending" }),

    orders.aggregate([
      {
        $match: paidOrderFilter,
      },
      {
        $group: {
          _id: null,
          revenue: {
            $sum: "$totalAmount",
          },
        },
      },
    ]).toArray(),

    users.find(
      {},
      {
        projection: {
          name: 1,
          email: 1,
          role: 1,
          createdAt: 1,
        },
      }
    ).sort({ createdAt: -1 }).limit(5).toArray(),

    orders.find(
      {},
      {
        projection: {
          orderNumber: 1,
          buyerEmail: 1,
          totalAmount: 1,
          paymentStatus: 1,
          "payment.status": 1,
          orderStatus: 1,
          createdAt: 1,
        },
      }
    ).sort({ createdAt: -1 }).limit(7).toArray(),

    orders.aggregate(adminMonthlySalesPipeline).toArray(),

    orders.aggregate(adminOrderStatusPipeline).toArray(),

    orders.aggregate(adminTopProductsPipeline).toArray(),

    orders.aggregate(adminCategorySalesPipeline).toArray(),
  ]);

  const revenue = Number(revenueResult[0]?.revenue || 0);

  const monthlySalesData = monthlySales.map((item) => ({
    month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
    revenue: item.revenue,
    orders: item.orders,
  }));

  const orderStatuses = orderStatusResult.map((item) => ({
    status: item._id || "Unknown",
    count: item.count,
  }));

  return {
    stats: {
      totalUsers,
      totalBuyers,
      totalSellers,
      totalProducts,
      approvedProducts,
      pendingProducts,
      totalOrders,
      paidOrders,
      pendingApplications,
      totalRevenue: revenue,
    },

    recentUsers,
    recentOrders,
    monthlySales: monthlySalesData,
    orderStatuses,
    topProducts,

    categorySales: categorySales.map((item) => ({
      category: item._id,
      totalSales: item.totalSales,
      revenue: item.revenue,
    })),
  };
}