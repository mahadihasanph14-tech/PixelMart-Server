import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

const ORDER_COLLECTION = "orders";

const ALLOWED_STATUSES = [
  "Pending",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export async function getAllOrders(filters: {
  search?: string;
  status?: string;
  paymentStatus?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));

  const query: any = {};

  if (filters.status && filters.status !== "All") {
    query.status = filters.status;
  }

  if (filters.paymentStatus && filters.paymentStatus !== "All") {
    query.paymentStatus = filters.paymentStatus;
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim();

    query.$or = [
      { orderNumber: { $regex: search, $options: "i" } },
      { buyerEmail: { $regex: search, $options: "i" } },
    ];

    if (ObjectId.isValid(search)) {
      query.$or.push({ _id: new ObjectId(search) });
    }
  }

  const collection = getDb().collection(ORDER_COLLECTION);

  const [orders, total] = await Promise.all([
    collection
      .find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),

    collection.countDocuments(query),
  ]);

  return {
    orders,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getOrderById(orderId: string) {
  if (!ObjectId.isValid(orderId)) {
    throw new Error("Invalid order ID");
  }

  const order = await getDb()
    .collection(ORDER_COLLECTION)
    .findOne({ _id: new ObjectId(orderId) });

  if (!order) {
    throw new Error("Order not found");
  }

  return order;
}

export async function updateOrderStatus(
  orderId: string,
  status: string
) {
  if (!ObjectId.isValid(orderId)) {
    throw new Error("Invalid order ID");
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    throw new Error("Invalid order status");
  }

  const collection = getDb().collection(ORDER_COLLECTION);

  const order = await collection.findOne({
    _id: new ObjectId(orderId),
  });

  if (!order) {
    throw new Error("Order not found");
  }

  if (
    status !== "Cancelled" &&
    order.paymentStatus !== "Paid"
  ) {
    throw new Error("Only paid orders can be processed");
  }

  await collection.updateOne(
    { _id: new ObjectId(orderId) },
    {
      $set: {
        status,
        updatedAt: new Date(),
      },
    }
  );

  return {
    message: "Order status updated successfully",
    status,
  };
}