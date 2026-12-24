import { ObjectId, type Document } from "mongodb";
import { getDb } from "../../config/db";

const USER_COLLECTION = "user";
const PRODUCT_COLLECTION = "products";
const MAX_COMPARE_PRODUCTS = 4;

interface UserComparisonDocument extends Document {
  compareProductIds?: string[];
}

function getUserCollection() {
  return getDb().collection<UserComparisonDocument>(USER_COLLECTION);
}

function validateUserId(userId: string) {
  if (!ObjectId.isValid(userId)) {
    throw Object.assign(new Error("Invalid user ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(userId);
}

function validateProductId(productId: string) {
  if (!ObjectId.isValid(productId)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(productId);
}

// Get Comparison
export async function getComparison(userId: string) {
  const user = await getUserCollection().findOne(
    { _id: validateUserId(userId) },
    { projection: { compareProductIds: 1 } },
  );

  const productIds = user?.compareProductIds || [];

  if (productIds.length === 0) {
    return [];
  }

  const objectIds = productIds
    .filter(ObjectId.isValid)
    .map((id) => new ObjectId(id));

  if (objectIds.length === 0) {
    return [];
  }

  return getDb()
    .collection(PRODUCT_COLLECTION)
    .find({
      _id: { $in: objectIds },
      status: "Approved",
    })
    .toArray();
}

// Add to Comparison
export async function addToComparison(
  userId: string,
  productId: string,
) {
  const userObjectId = validateUserId(userId);
  const productObjectId = validateProductId(productId);

  const product = await getDb()
    .collection(PRODUCT_COLLECTION)
    .findOne({
      _id: productObjectId,
      status: "Approved",
    });

  if (!product) {
    throw Object.assign(new Error("Product not found"), {
      statusCode: 404,
    });
  }

  const user = await getUserCollection().findOne({
    _id: userObjectId,
  });

  if (!user) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  const currentIds = user.compareProductIds || [];

  if (currentIds.includes(productId)) {
    return getComparison(userId);
  }

  if (currentIds.length >= MAX_COMPARE_PRODUCTS) {
    throw Object.assign(
      new Error(`You can compare maximum ${MAX_COMPARE_PRODUCTS} products`),
      { statusCode: 400 },
    );
  }

  await getUserCollection().updateOne(
    { _id: userObjectId },
    {
      $addToSet: {
        compareProductIds: productId,
      },
      $set: {
        updatedAt: new Date(),
      },
    } as any,
  );

  return getComparison(userId);
}

// Remove from Comparison
export async function removeFromComparison(
  userId: string,
  productId: string,
) {
  const userObjectId = validateUserId(userId);
  validateProductId(productId);

  await getUserCollection().updateOne(
    { _id: userObjectId },
    {
      $pull: {
        compareProductIds: productId,
      },
      $set: {
        updatedAt: new Date(),
      },
    } as any,
  );

  return getComparison(userId);
}

// Clear Comparison
export async function clearComparison(userId: string) {
  await getUserCollection().updateOne(
    { _id: validateUserId(userId) },
    {
      $set: {
        compareProductIds: [],
        updatedAt: new Date(),
      },
    } as any,
  );

  return true;
}