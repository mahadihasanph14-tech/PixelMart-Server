import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

type WishlistDocument = {
  _id?: ObjectId;
  userId: string;
  productIds: ObjectId[];
  createdAt: Date;
  updatedAt: Date;
};

const COLLECTION = "wishlists";

function getCollection() {
  return getDb().collection<WishlistDocument>(COLLECTION);
}

function validateProductId(id: string) {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

// Get Buyer's Wishlist
export async function getWishlist(userId: string) {
  const wishlist = await getCollection().findOne({ userId });

  if (!wishlist || wishlist.productIds.length === 0) {
    return [];
  }

  const products = await getDb()
    .collection("products")
    .find({
      _id: { $in: wishlist.productIds },
      status: "Approved",
    })
    .toArray();

  return products;
}

// Add Product to Wishlist
export async function addToWishlist(
  userId: string,
  productId: string
) {
  const id = validateProductId(productId);

  const product = await getDb()
    .collection("products")
    .findOne({
      _id: id,
      status: "Approved",
    });

  if (!product) {
    throw Object.assign(
      new Error("Product not found or not available"),
      { statusCode: 404 }
    );
  }

  const now = new Date();

  await getCollection().updateOne(
    { userId },
    {
      $addToSet: {
        productIds: id,
      },
      $set: {
        updatedAt: now,
      },
      $setOnInsert: {
        createdAt: now,
      },
    },
    { upsert: true }
  );

  return getWishlist(userId);
}

// Remove Product from Wishlist
export async function removeFromWishlist(
  userId: string,
  productId: string
) {
  const id = validateProductId(productId);

  await getCollection().updateOne(
    { userId },
    {
      $pull: {
        productIds: id,
      },
      $set: {
        updatedAt: new Date(),
      },
    }
  );

  return getWishlist(userId);
}

// Clear Wishlist
export async function clearWishlist(userId: string) {
  await getCollection().updateOne(
    { userId },
    {
      $set: {
        productIds: [],
        updatedAt: new Date(),
      },
    }
  );

  return true;
}