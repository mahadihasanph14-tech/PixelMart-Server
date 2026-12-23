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
    throw Object.assign(
      new Error("Duplicate products are not allowed"),
      { statusCode: 400 }
    );
  }

  const products = await getDb()
    .collection<Product>(PRODUCT_COLLECTION)
    .find({
      _id: { $in: productIds },
      status: "Approved",
    })
    .toArray();

  if (products.length !== data.items.length) {
    throw Object.assign(
      new Error("One or more products are unavailable"),
      { statusCode: 400 }
    );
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
      ...new Set(
        order.items
          .map((item) => item.sellerId)
          .filter((sellerId) => Boolean(sellerId))
      ),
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

  const filter: Record<string, unknown> = {
    _id: orderId,
  };

  if (sellerId) {
    filter["items.sellerId"] = sellerId;
  }

  if (status !== "Cancelled") {
    filter.paymentStatus = "Paid";
  }

  const result = await getCollection().updateOne(
    filter,
    {
      $set: {
        orderStatus: status,
        updatedAt: now,
      },
    }
  );

  if (result.matchedCount === 0) {
    throw Object.assign(
      new Error("Order not found or status update not allowed"),
      { statusCode: 400 }
    );
  }

  const order = await getOrderById(id);

  if (order) {
    await safeCreateNotificationOnce(
      {
        userId: order.buyerId,
        title: "Order status updated",
        message: `Your order ${order.orderNumber} status has been updated to ${status}.`,
        type: "Order",
        link: "/dashboard/buyer/orders",
      },
      `order:status:${order._id!.toString()}:${status}:${now.getTime()}:${order.buyerId}`
    );
  }

  return order;
}