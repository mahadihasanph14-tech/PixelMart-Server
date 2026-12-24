import type { Document } from "mongodb";

const paidOrderMatch: Document = {
  $match: {
    $or: [
      { paymentStatus: "Paid" },
      { "payment.status": "Paid" },
    ],
  },
};

export const adminMonthlySalesPipeline: Document[] = [
  paidOrderMatch,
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
  {
    $sort: {
      "_id.year": 1,
      "_id.month": 1,
    },
  },
];

export const adminOrderStatusPipeline: Document[] = [
  {
    $group: {
      _id: "$orderStatus",
      count: { $sum: 1 },
    },
  },
  {
    $sort: {
      count: -1,
    },
  },
];

export const adminTopProductsPipeline: Document[] = [
  paidOrderMatch,
  {
    $unwind: "$items",
  },
  {
    $group: {
      _id: "$items.productId",
      productName: { $first: "$items.name" },
      totalSales: {
        $sum: "$items.quantity",
      },
      revenue: {
        $sum: {
          $multiply: ["$items.price", "$items.quantity"],
        },
      },
    },
  },
  {
    $sort: {
      totalSales: -1,
    },
  },
  {
    $limit: 5,
  },
];

export const adminCategorySalesPipeline: Document[] = [
  paidOrderMatch,
  {
    $unwind: "$items",
  },
  {
    $lookup: {
      from: "products",
      let: {
        productId: "$items.productId",
      },
      pipeline: [
        {
          $match: {
            $expr: {
              $eq: [
                { $toString: "$_id" },
                "$$productId",
              ],
            },
          },
        },
        {
          $project: {
            category: 1,
          },
        },
      ],
      as: "product",
    },
  },
  {
    $unwind: {
      path: "$product",
      preserveNullAndEmptyArrays: true,
    },
  },
  {
    $group: {
      _id: {
        $ifNull: ["$product.category", "Unknown"],
      },
      totalSales: {
        $sum: "$items.quantity",
      },
      revenue: {
        $sum: {
          $multiply: ["$items.price", "$items.quantity"],
        },
      },
    },
  },
  {
    $sort: {
      revenue: -1,
    },
  },
];