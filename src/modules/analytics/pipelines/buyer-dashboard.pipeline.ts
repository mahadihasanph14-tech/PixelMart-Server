import type { Document } from "mongodb";

const paidOrderMatch = (buyerId: string): Document => ({
  $match: {
    buyerId,
    $or: [
      { paymentStatus: "Paid" },
      { "payment.status": "Paid" },
    ],
  },
});

export const buyerMonthlySpendingPipeline = (
  buyerId: string
): Document[] => [
  paidOrderMatch(buyerId),
  {
    $group: {
      _id: {
        year: { $year: "$createdAt" },
        month: { $month: "$createdAt" },
      },
      spending: { $sum: "$totalAmount" },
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

export const buyerOrderStatusPipeline = (
  buyerId: string
): Document[] => [
  {
    $match: {
      buyerId,
    },
  },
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

export const buyerCategorySpendingPipeline = (
  buyerId: string
): Document[] => [
  paidOrderMatch(buyerId),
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
      spending: {
        $sum: {
          $multiply: [
            "$items.price",
            "$items.quantity",
          ],
        },
      },
      items: {
        $sum: "$items.quantity",
      },
    },
  },
  {
    $sort: {
      spending: -1,
    },
  },
];