import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { Product, PRODUCT_COLLECTION } from "../products/products.model";
import {
  Order,
  OrderStatus,
  ORDER_COLLECTION,
} from "./orders.model";
import { CreateOrderInput } from "./orders.validation";
import { safeCreateNotificationOnce } from "../notifications/notifications.service";

function getCollection() {
  return getDb().collection<Order>(ORDER_COLLECTION);
}

function validateId(id: string) {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid order ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

function generateOrderNumber() {
  return `PM-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function calculateOverallStatus(items: Order["items"]): OrderStatus {
  const statuses = items.map((item) => item.status || "Pending");

  if (statuses.every((status) => status === "Cancelled")) {
    return "Cancelled";
  }

  if (statuses.every((status) => status === "Delivered")) {
    return "Delivered";
  }

  if (statuses.some((status) => status === "Shipped")) {
    return "Shipped";
  }

  if (statuses.some((status) => status === "Processing" || status === "Delivered")) {
    return "Processing";
  }

  return "Pending";
}

export async function createOrder(
  data: CreateOrderInput,
  buyerId: string,
  buyerEmail: string
) {
  const productIds = data.items.map(
    (item) => new ObjectId(item.productId)
  );

  const uniqueIds = new Set(data.items.map((item) => item.productId));

  if (uniqueIds.size !== data.items.length) {
    throw Object.assign(new Error("Duplicate products are not allowed"), {
      statusCode: 400,
    });
  }

  const products = await getDb()
    .collection<Product>(PRODUCT_COLLECTION)
    .find({
      _id: { $in: productIds },
      status: "Approved",
    })
    .toArray();

  if (products.length !== data.items.length) {
    throw Object.assign(new Error("One or more products are unavailable"), {
      statusCode: 400,
    });
  }

  const orderItems = data.items.map((item) => {
    const product = products.find(
      (p) => p._id?.toString() === item.productId
    );

    if (!product) {
      throw Object.assign(new Error("Product not found"), {
        statusCode: 404,
      });
    }

    if (product.stock < item.quantity) {
      throw Object.assign(
        new Error(`Insufficient stock for ${product.name}`),
        { statusCode: 400 }
      );
    }

    return {
      productId: product._id!.toString(),
      name: product.name,
      image: product.image || "",
      price: product.price,
      quantity: item.quantity,
      sellerId: product.sellerId,
      status: "Pending" as OrderStatus,
    };
  });

  const sellerIds = [
    ...new Set(orderItems.map((item) => item.sellerId)),
  ];

  const subtotal = orderItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const shippingCost = 0;
  const now = new Date();

  const order: Order = {
    orderNumber: generateOrderNumber(),
    buyerId,
    buyerEmail,
    sellerId: sellerIds.length === 1 ? sellerIds[0] : "MULTI",
    items: orderItems,
    shippingAddress: data.shippingAddress,
    subtotal,
    shippingCost,
    totalAmount: subtotal + shippingCost,
    orderStatus: "Pending",
    paymentStatus: "Pending",
    paymentMethod: data.paymentMethod,
    createdAt: now,
    updatedAt: now,
  };

  const result = await getCollection().insertOne(order);

  return {
    ...order,
    _id: result.insertedId,
  };
}

export async function getBuyerOrders(buyerId: string) {
  return getCollection()
    .find({ buyerId })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function getSellerOrders(sellerId: string) {
  const orders = await getCollection()
    .find({ "items.sellerId": sellerId })
    .sort({ createdAt: -1 })
    .toArray();

  return orders.map((order) => ({
    ...order,
    items: order.items.filter(
      (item) => item.sellerId === sellerId
    ),
  }));
}

export async function getAllOrders() {
  return getCollection()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}

export async function getOrderById(id: string) {
  return getCollection().findOne({
    _id: validateId(id),
  });
}

export async function cancelBuyerOrder(
  id: string,
  buyerId: string
) {
  const orderId = validateId(id);
  const now = new Date();

  const result = await getCollection().updateOne(
    {
      _id: orderId,
      buyerId,
      orderStatus: "Pending",
      paymentStatus: "Pending",
    },
    {
      $set: {
        orderStatus: "Cancelled",
        "items.$[].status": "Cancelled",
        updatedAt: now,
      },
    }
  );

  if (result.matchedCount === 0) {
    throw Object.assign(
      new Error("Order cannot be cancelled or was not found"),
      { statusCode: 400 }
    );
  }

  const order = await getOrderById(id);

  if (order) {
    const sellerIds = [
      ...new Set(order.items.map((item) => item.sellerId)),
    ];

    await Promise.all(
      sellerIds.map((sellerId) =>
        safeCreateNotificationOnce(
          {
            userId: sellerId,
            title: "Order cancelled",
            message: `Order ${order.orderNumber} has been cancelled by the buyer.`,
            type: "Order",
            link: "/dashboard/seller/orders",
          },
          `order:cancelled:${order._id!.toString()}:seller:${sellerId}`
        )
      )
    );
  }

  return order;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  sellerId?: string
) {
  const orderId = validateId(id);
  const now = new Date();

  if (![
    "Pending",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
  ].includes(status)) {
    throw Object.assign(new Error("Invalid order status"), {
      statusCode: 400,
    });
  }

  const order = await getOrderById(id);

  if (!order) {
    throw Object.assign(new Error("Order not found"), {
      statusCode: 404,
    });
  }

  const isPaid =
    order.paymentStatus === "Paid" ||
    order.payment?.status === "Paid";

  if (!isPaid && status !== "Cancelled") {
    throw Object.assign(new Error("Only paid orders can be updated"), {
      statusCode: 400,
    });
  }

  if (sellerId) {
    const sellerItems = order.items.filter(
      (item) => item.sellerId === sellerId
    );

    if (sellerItems.length === 0) {
      throw Object.assign(new Error("You cannot update this order"), {
        statusCode: 403,
      });
    }

    const result = await getCollection().updateOne(
      {
        _id: orderId,
        "items.sellerId": sellerId,
      },
      {
        $set: {
          "items.$[item].status": status,
          updatedAt: now,
        },
      },
      {
        arrayFilters: [
          { "item.sellerId": sellerId },
        ],
      }
    );

    if (result.matchedCount === 0) {
      throw Object.assign(new Error("Order status update failed"), {
        statusCode: 400,
      });
    }
  } else {
    await getCollection().updateOne(
      { _id: orderId },
      {
        $set: {
          "items.$[].status": status,
          updatedAt: now,
        },
      }
    );
  }

  const updatedOrder = await getOrderById(id);

  if (!updatedOrder) {
    throw Object.assign(new Error("Order not found"), {
      statusCode: 404,
    });
  }

  const overallStatus = calculateOverallStatus(updatedOrder.items);

  await getCollection().updateOne(
    { _id: orderId },
    {
      $set: {
        orderStatus: overallStatus,
        updatedAt: now,
      },
    }
  );

  await safeCreateNotificationOnce(
    {
      userId: updatedOrder.buyerId,
      title: "Order status updated",
      message: `Your order ${updatedOrder.orderNumber} status has been updated to ${overallStatus}.`,
      type: "Order",
      link: "/dashboard/buyer/orders",
    },
    `order:status:${updatedOrder._id!.toString()}:${overallStatus}:${now.getTime()}`
  );

  return getOrderById(id);
}