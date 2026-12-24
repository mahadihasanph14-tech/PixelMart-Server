import { ObjectId, type Document } from "mongodb";
import { getDb } from "../../config/db";
import type { Cart, CartItem } from "./cart.model";
import { Product, PRODUCT_COLLECTION } from "../products/products.model";
import { createOrder } from "../orders/orders.service";
import type { ShippingAddress } from "../orders/orders.model";

const USER_COLLECTION = "user";
const CART_FIELD = "cartItems";

interface UserCartDocument extends Document {
  cartItems?: CartItem[];
  createdAt?: Date;
  updatedAt?: Date;
}

function getUserCollection() {
  return getDb().collection<UserCartDocument>(USER_COLLECTION);
}

function getProductCollection() {
  return getDb().collection<Product>(PRODUCT_COLLECTION);
}

function validateProductId(id: string) {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

function validateBuyerId(id: string) {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid buyer ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

// Find or Initialize Cart
async function getOrCreateCart(buyerId: string): Promise<Cart> {
  const user = await getUserCollection().findOne(
    { _id: validateBuyerId(buyerId) },
    {
      projection: {
        cartItems: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    },
  );

  if (!user) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  const now = new Date();

  return {
    buyerId,
    items: Array.isArray(user.cartItems) ? user.cartItems : [],
    createdAt: user.createdAt || now,
    updatedAt: user.updatedAt || now,
  };
}

// Save Cart
async function saveCart(buyerId: string, items: CartItem[]) {
  const result = await getUserCollection().updateOne(
    { _id: validateBuyerId(buyerId) },
    {
      $set: {
        [CART_FIELD]: items,
        updatedAt: new Date(),
      },
    } as any,
  );

  if (result.matchedCount === 0) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }
}

// Get Cart
export async function getCart(buyerId: string) {
  const cart = await getOrCreateCart(buyerId);

  const items = await Promise.all(
    cart.items.map(async (item) => {
      const product = await getProductCollection().findOne({
        _id: validateProductId(item.productId),
      });

      return {
        productId: item.productId,
        quantity: item.quantity,
        product: product
          ? {
              name: product.name,
              image: product.image || "",
              price: product.price,
              stock: product.stock,
              status: product.status,
              sellerId: product.sellerId,
            }
          : null,
        available: Boolean(
          product &&
          product.status === "Approved" &&
          product.stock >= item.quantity,
        ),
        itemTotal: product
          ? product.price * item.quantity
          : 0,
      };
    }),
  );

  const subtotal = items.reduce(
    (total, item) => total + item.itemTotal,
    0,
  );

  const totalItems = items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  return {
    buyerId,
    items,
    subtotal,
    totalItems,
    itemCount: items.length,
  };
}

// Add Product to Cart
export async function addToCart(
  buyerId: string,
  productId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw Object.assign(new Error("Invalid quantity"), {
      statusCode: 400,
    });
  }

  const id = validateProductId(productId);

  const product = await getProductCollection().findOne({
    _id: id,
    status: "Approved",
  });

  if (!product) {
    throw Object.assign(new Error("Product not found or unavailable"), {
      statusCode: 404,
    });
  }

  const cart = await getOrCreateCart(buyerId);

  const existingItem = cart.items.find(
    (item) => item.productId === productId,
  );

  const newQuantity = existingItem
    ? existingItem.quantity + quantity
    : quantity;

  if (newQuantity > product.stock) {
    throw Object.assign(
      new Error(`Only ${product.stock} items are available`),
      { statusCode: 400 },
    );
  }

  if (existingItem) {
    existingItem.quantity = newQuantity;
  } else {
    cart.items.push({ productId, quantity });
  }

  await saveCart(buyerId, cart.items);

  return getCart(buyerId);
}

// Update Cart Quantity
export async function updateCartQuantity(
  buyerId: string,
  productId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw Object.assign(new Error("Invalid quantity"), {
      statusCode: 400,
    });
  }

  const id = validateProductId(productId);

  const product = await getProductCollection().findOne({
    _id: id,
    status: "Approved",
  });

  if (!product) {
    throw Object.assign(new Error("Product is unavailable"), {
      statusCode: 404,
    });
  }

  if (quantity > product.stock) {
    throw Object.assign(
      new Error(`Only ${product.stock} items are available`),
      { statusCode: 400 },
    );
  }

  const cart = await getOrCreateCart(buyerId);

  const item = cart.items.find(
    (entry) => entry.productId === productId,
  );

  if (!item) {
    throw Object.assign(new Error("Cart item not found"), {
      statusCode: 404,
    });
  }

  item.quantity = quantity;

  await saveCart(buyerId, cart.items);

  return getCart(buyerId);
}

// Remove Product from Cart
export async function removeFromCart(
  buyerId: string,
  productId: string,
) {
  validateProductId(productId);

  const cart = await getOrCreateCart(buyerId);

  const updatedItems = cart.items.filter(
    (item) => item.productId !== productId,
  );

  if (updatedItems.length === cart.items.length) {
    throw Object.assign(new Error("Cart item not found"), {
      statusCode: 404,
    });
  }

  await saveCart(buyerId, updatedItems);

  return getCart(buyerId);
}

// Clear Cart
export async function clearCart(buyerId: string) {
  await saveCart(buyerId, []);
  return true;
}

// Checkout
export async function checkout(
  buyerId: string,
  buyerEmail: string,
  shippingAddress: ShippingAddress,
  paymentMethod: string,
) {
  const cart = await getOrCreateCart(buyerId);

  if (cart.items.length === 0) {
    throw Object.assign(new Error("Your cart is empty"), {
      statusCode: 400,
    });
  }

  const orderItems: {
    productId: string;
    quantity: number;
  }[] = [];

  for (const item of cart.items) {
    const product = await getProductCollection().findOne({
      _id: validateProductId(item.productId),
      status: "Approved",
    });

    if (!product) {
      throw Object.assign(
        new Error("One or more products are unavailable"),
        { statusCode: 400 },
      );
    }

    if (product.stock < item.quantity) {
      throw Object.assign(
        new Error(`Insufficient stock for ${product.name}`),
        { statusCode: 400 },
      );
    }

    orderItems.push({
      productId: item.productId,
      quantity: item.quantity,
    });
  }

  const order = await createOrder(
    {
      items: orderItems,
      shippingAddress,
      paymentMethod,
    },
    buyerId,
    buyerEmail,
  );

  const updatedProducts: typeof orderItems = [];

  try {
    for (const item of orderItems) {
      const result = await getProductCollection().updateOne(
        {
          _id: validateProductId(item.productId),
          status: "Approved",
          stock: { $gte: item.quantity },
        },
        {
          $inc: {
            stock: -item.quantity,
          },
          $set: {
            updatedAt: new Date(),
          },
        },
      );

      if (result.modifiedCount !== 1) {
        throw new Error(
          `Stock is no longer available for product ${item.productId}`,
        );
      }

      updatedProducts.push(item);
    }
  } catch (error) {
    for (const item of updatedProducts) {
      await getProductCollection().updateOne(
        {
          _id: validateProductId(item.productId),
        },
        {
          $inc: {
            stock: item.quantity,
          },
          $set: {
            updatedAt: new Date(),
          },
        },
      );
    }

    if (order._id) {
      await getDb().collection("orders").updateOne(
        { _id: order._id },
        {
          $set: {
            orderStatus: "Cancelled",
            paymentStatus: "Failed",
            "items.$[].status": "Cancelled",
            updatedAt: new Date(),
          },
        },
      );
    }

    throw error;
  }

  await clearCart(buyerId);

  return order;
}