import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import {
  Cart,
  CART_COLLECTION,
} from "./cart.model";
import {
  Product,
  PRODUCT_COLLECTION,
} from "../products/products.model";
import { createOrder } from "../orders/orders.service";
import type { ShippingAddress } from "../orders/orders.model";

function getCartCollection() {
  return getDb().collection<Cart>(CART_COLLECTION);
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

// Find or Create Cart
async function getOrCreateCart(buyerId: string) {
  let cart = await getCartCollection().findOne({ buyerId });

  if (!cart) {
    const now = new Date();

    const newCart: Cart = {
      buyerId,
      items: [],
      createdAt: now,
      updatedAt: now,
    };

    const result = await getCartCollection().insertOne(newCart);

    cart = {
      ...newCart,
      _id: result.insertedId,
    };
  }

  return cart;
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
          product.stock >= item.quantity
        ),
        itemTotal: product
          ? product.price * item.quantity
          : 0,
      };
    })
  );

  const subtotal = items.reduce(
    (total, item) => total + item.itemTotal,
    0
  );

  const totalItems = items.reduce(
    (total, item) => total + item.quantity,
    0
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
  quantity: number
) {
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
    (item) => item.productId === productId
  );

  const newQuantity = existingItem
    ? existingItem.quantity + quantity
    : quantity;

  if (newQuantity > product.stock) {
    throw Object.assign(
      new Error(`Only ${product.stock} items are available`),
      { statusCode: 400 }
    );
  }

  if (existingItem) {
    existingItem.quantity = newQuantity;
  } else {
    cart.items.push({
      productId,
      quantity,
    });
  }

  cart.updatedAt = new Date();

  await getCartCollection().updateOne(
    { buyerId },
    {
      $set: {
        items: cart.items,
        updatedAt: cart.updatedAt,
      },
    }
  );

  return getCart(buyerId);
}

// Update Cart Quantity
export async function updateCartQuantity(
  buyerId: string,
  productId: string,
  quantity: number
) {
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
      { statusCode: 400 }
    );
  }

  const cart = await getOrCreateCart(buyerId);

  const item = cart.items.find(
    (entry) => entry.productId === productId
  );

  if (!item) {
    throw Object.assign(new Error("Cart item not found"), {
      statusCode: 404,
    });
  }

  item.quantity = quantity;

  await getCartCollection().updateOne(
    { buyerId },
    {
      $set: {
        items: cart.items,
        updatedAt: new Date(),
      },
    }
  );

  return getCart(buyerId);
}

// Remove Product from Cart
export async function removeFromCart(
  buyerId: string,
  productId: string
) {
  validateProductId(productId);

  const cart = await getOrCreateCart(buyerId);

  const updatedItems = cart.items.filter(
    (item) => item.productId !== productId
  );

  if (updatedItems.length === cart.items.length) {
    throw Object.assign(new Error("Cart item not found"), {
      statusCode: 404,
    });
  }

  await getCartCollection().updateOne(
    { buyerId },
    {
      $set: {
        items: updatedItems,
        updatedAt: new Date(),
      },
    }
  );

  return getCart(buyerId);
}

// Clear Cart
export async function clearCart(buyerId: string) {
  await getCartCollection().updateOne(
    { buyerId },
    {
      $set: {
        items: [],
        updatedAt: new Date(),
      },
    }
  );

  return true;
}

// Checkout
export async function checkout(
  buyerId: string,
  buyerEmail: string,
  shippingAddress: ShippingAddress,
  paymentMethod: string
) {
  const cart = await getOrCreateCart(buyerId);

  if (cart.items.length === 0) {
    throw Object.assign(new Error("Your cart is empty"), {
      statusCode: 400,
    });
  }

  const orderItems = [];

  for (const item of cart.items) {
    const product = await getProductCollection().findOne({
      _id: validateProductId(item.productId),
      status: "Approved",
    });

    if (!product) {
      throw Object.assign(
        new Error("One or more products are unavailable"),
        { statusCode: 400 }
      );
    }

    if (product.stock < item.quantity) {
      throw Object.assign(
        new Error(`Insufficient stock for ${product.name}`),
        { statusCode: 400 }
      );
    }

    orderItems.push({
      productId: item.productId,
      quantity: item.quantity,
    });
  }

  // Orders module currently supports one seller per order.
  const sellerIds = new Set(
    await Promise.all(
      orderItems.map(async (item) => {
        const product = await getProductCollection().findOne({
          _id: validateProductId(item.productId),
        });

        return product?.sellerId;
      })
    )
  );

  if (sellerIds.size !== 1 || sellerIds.has(undefined)) {
    throw Object.assign(
      new Error("Please checkout products from one seller at a time"),
      { statusCode: 400 }
    );
  }

  // Create order using the existing Orders Module.
  const order = await createOrder(
    {
      items: orderItems,
      shippingAddress,
      paymentMethod,
    },
    buyerId,
    buyerEmail
  );

  // Reduce stock after successful order creation.
  for (const item of orderItems) {
    await getProductCollection().updateOne(
      {
        _id: validateProductId(item.productId),
        stock: { $gte: item.quantity },
      },
      {
        $inc: {
          stock: -item.quantity,
        },
        $set: {
          updatedAt: new Date(),
        },
      }
    );
  }

  // Clear cart after order creation.
  await clearCart(buyerId);

  return order;
}