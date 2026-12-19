import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { Product, PRODUCT_COLLECTION } from "../products/products.model";
import {
  Order,
  OrderStatus,
  ORDER_COLLECTION,
} from "./orders.model";
import { CreateOrderInput } from "./orders.validation";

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

// Generate unique order number
function generateOrderNumber() {
  return `PM-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

// Create Order - Buyer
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

  // One seller per order for simpler fulfillment management.
  const sellerIds = new Set(orderItems.map((item) => item.sellerId));

  if (sellerIds.size !== 1) {
    throw Object.assign(
      new Error("Please checkout products from one seller at a time"),
      { statusCode: 400 }
    );
  }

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

    sellerId: orderItems[0].sellerId,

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

// Get Buyer's Orders
export async function getBuyerOrders(buyerId: string) {
  return getCollection()
    .find({ buyerId })
    .sort({ createdAt: -1 })
    .toArray();
}

// Get Seller's Orders
export async function getSellerOrders(sellerId: string) {
  return getCollection()
    .find({ sellerId })
    .sort({ createdAt: -1 })
    .toArray();
}

// Get All Orders - Admin
export async function getAllOrders() {
  return getCollection()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}

// Get Single Order
export async function getOrderById(id: string) {
  return getCollection().findOne({
    _id: validateId(id),
  });
}

// Cancel Order - Buyer
export async function cancelBuyerOrder(
  id: string,
  buyerId: string
) {
  const result = await getCollection().updateOne(
    {
      _id: validateId(id),
      buyerId,
      orderStatus: "Pending",
      paymentStatus: "Pending",
    },
    {
      $set: {
        orderStatus: "Cancelled",
        updatedAt: new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    throw Object.assign(
      new Error("Order cannot be cancelled or was not found"),
      { statusCode: 400 }
    );
  }

  return getOrderById(id);
}

// Update Order Status - Seller/Admin
export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  sellerId?: string
) {
  const filter: Record<string, unknown> = {
    _id: validateId(id),
  };

  if (sellerId) {
    filter.sellerId = sellerId;
  }

  if (status !== "Cancelled") {
    filter.paymentStatus = "Paid";
  }

  const result = await getCollection().updateOne(
    filter,
    {
      $set: {
        orderStatus: status,
        updatedAt: new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    throw Object.assign(
      new Error("Order not found or status update not allowed"),
      { statusCode: 400 }
    );
  }

  return getOrderById(id);
}