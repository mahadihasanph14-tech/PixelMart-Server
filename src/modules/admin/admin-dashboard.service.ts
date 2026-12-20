import { getDb } from "../../config/db";

export async function getAdminDashboardStats() {
  const db = getDb();

  const users = db.collection("user");
  const products = db.collection("products");
  const orders = db.collection("orders");
  const applications = db.collection("sellerApplications");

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
  ] = await Promise.all([
    users.countDocuments(),

    users.countDocuments({ role: "Buyer" }),

    users.countDocuments({ role: "Seller" }),

    products.countDocuments(),

    products.countDocuments({ status: "Approved" }),

    products.countDocuments({ status: "Pending" }),

    orders.countDocuments(),

    orders.countDocuments({ paymentStatus: "Paid" }),

    applications.countDocuments({ status: "Pending" }),

    orders.aggregate([
      { $match: { paymentStatus: "Paid" } },
      {
        $group: {
          _id: null,
          revenue: { $sum: "$totalAmount" },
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
          status: 1,
          createdAt: 1,
        },
      }
    ).sort({ createdAt: -1 }).limit(7).toArray(),

    orders.aggregate([
      { $match: { paymentStatus: "Paid" } },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          revenue: { $sum: "$totalAmount" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]).toArray(),

    orders.aggregate([
      {
        $group: {
          _id: "$paymentStatus",
          count: { $sum: 1 },
        },
      },
    ]).toArray(),
  ]);

  const revenue = revenueResult[0]?.revenue || 0;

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
  };
}