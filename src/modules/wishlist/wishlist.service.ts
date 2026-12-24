import { ObjectId, type Document } from "mongodb";
import { getDb } from "../../config/db";

const USER_COLLECTION = "user";
const PRODUCT_COLLECTION = "products";
const WISHLIST_FIELD = "wishlistProductIds";

function getUserCollection() {
  return getDb().collection<
    Document & {
      wishlistProductIds?: ObjectId[];
    }
  >(USER_COLLECTION);
}

function getProductCollection() {
  return getDb().collection(PRODUCT_COLLECTION);
}

function validateProductId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

function validateUserId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid user ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

// Get Buyer's Wishlist
export async function getWishlist(userId: string) {
  const user = await getUserCollection().findOne(
    {
      _id: validateUserId(userId),
    },
    {
      projection: {
        wishlistProductIds: 1,
      },
    },
  );

  if (!user) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  const productIds = user.wishlistProductIds || [];

  if (productIds.length === 0) {
    return [];
  }

  const products = await getProductCollection()
    .find({
      _id: { $in: productIds },
      status: "Approved",
    })
    .toArray();

  return products;
}

// Add Product to Wishlist
export async function addToWishlist(
  userId: string,
  productId: string,
) {
  const userObjectId = validateUserId(userId);
  const productObjectId = validateProductId(productId);

  const product = await getProductCollection().findOne({
    _id: productObjectId,
    status: "Approved",
  });

  if (!product) {
    throw Object.assign(
      new Error("Product not found or not available"),
      { statusCode: 404 },
    );
  }

  const result = await getUserCollection().updateOne(
    {
      _id: userObjectId,
    },
    {
      $addToSet: {
        [WISHLIST_FIELD]: productObjectId,
      },
      $set: {
        updatedAt: new Date(),
      },
    } as any,
  );

  if (result.matchedCount === 0) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  return getWishlist(userId);
}

// Remove Product from Wishlist
export async function removeFromWishlist(
  userId: string,
  productId: string,
) {
  const userObjectId = validateUserId(userId);
  const productObjectId = validateProductId(productId);

  const result = await getUserCollection().updateOne(
    {
      _id: userObjectId,
    },
    {
      $pull: {
        [WISHLIST_FIELD]: productObjectId,
      },
      $set: {
        updatedAt: new Date(),
      },
    } as any,
  );

  if (result.matchedCount === 0) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  return getWishlist(userId);
}

// Clear Wishlist
export async function clearWishlist(userId: string) {
  const result = await getUserCollection().updateOne(
    {
      _id: validateUserId(userId),
    },
    {
      $set: {
        [WISHLIST_FIELD]: [],
        updatedAt: new Date(),
      },
    } as any,
  );

  if (result.matchedCount === 0) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  return true;
}