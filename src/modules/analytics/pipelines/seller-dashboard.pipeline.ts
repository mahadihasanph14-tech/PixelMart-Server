import type { Document } from "mongodb";

export const sellerMonthlySalesPipeline = (
  sellerId: string
): Document[] => [
  {
    $match: {
      $and: [
        {
          $or: [
            { paymentStatus: "Paid" },
            { "payment.status": "Paid" },
          ],
        },
        { "items.sellerId": sellerId },
      ],
    },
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
      _id: {
        year: { $year: "$createdAt" },
        month: { $month: "$createdAt" },
      },
      revenue: {
        $sum: {
          $multiply: [
            "$items.price",
            "$items.quantity",
          ],
        },
      },
      orders: {
        $addToSet: "$_id",
      },
      unitsSold: {
        $sum: "$items.quantity",
      },
    },
  },
  {
    $project: {
      revenue: 1,
      unitsSold: 1,
      orders: { $size: "$orders" },
    },
  },
  {
    $sort: {
      "_id.year": 1,
      "_id.month": 1,
    },
  },
];

export const sellerTopProductsPipeline = (
  sellerId: string
): Document[] => [
  {
    $match: {
      $and: [
        {
          $or: [
            { paymentStatus: "Paid" },
            { "payment.status": "Paid" },
          ],
        },
        { "items.sellerId": sellerId },
      ],
    },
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
      _id: "$items.productId",
      productName: {
        $first: "$items.name",
      },
      totalSales: {
        $sum: "$items.quantity",
      },
      revenue: {
        $sum: {
          $multiply: [
            "$items.price",
            "$items.quantity",
          ],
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

export const sellerOrderStatusPipeline = (
  sellerId: string
): Document[] => [
  {
    $match: {
      "items.sellerId": sellerId,
    },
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
      _id: {
        $ifNull: ["$items.status", "$orderStatus"],
      },
      count: {
        $sum: 1,
      },
    },
  },
  {
    $sort: {
      count: -1,
    },
  },
];