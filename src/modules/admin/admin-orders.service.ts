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

  const conditions: any[] = [];

  if (filters.status && filters.status !== "All") {
    conditions.push({
      $or: [
        { orderStatus: filters.status },
        { status: filters.status },
      ],
    });
  }

  if (filters.paymentStatus && filters.paymentStatus !== "All") {
    conditions.push({
      $or: [
        { paymentStatus: filters.paymentStatus },
        { "payment.status": filters.paymentStatus },
      ],
    });
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim();

    const searchConditions: any[] = [
      { orderNumber: { $regex: search, $options: "i" } },
      { buyerEmail: { $regex: search, $options: "i" } },
    ];

    if (ObjectId.isValid(search)) {
      searchConditions.push({ _id: new ObjectId(search) });
    }

    conditions.push({ $or: searchConditions });
  }

  const query = conditions.length > 0
    ? { $and: conditions }
    : {};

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
  const objectId = new ObjectId(orderId);

  const order = await collection.findOne({
    _id: objectId,
  });

  if (!order) {
    throw new Error("Order not found");
  }

  const isPaid =
    order.paymentStatus === "Paid" ||
    (order.payment as { status?: string } | undefined)?.status === "Paid";

  if (status !== "Cancelled" && !isPaid) {
    throw new Error("Only paid orders can be processed");
  }

  const updateFields: Record<string, unknown> = {
    orderStatus: status,
    updatedAt: new Date(),
  };

  await collection.updateOne(
    { _id: objectId },
    {
      $set: {
        ...updateFields,
        "items.$[].status": status,
      },
    }
  );

  return {
    message: "Order status updated successfully",
    orderStatus: status,
    status,
  };
}