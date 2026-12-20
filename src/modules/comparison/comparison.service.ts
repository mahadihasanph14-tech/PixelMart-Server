import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

const USER_COLLECTION = "user";
const PRODUCT_COLLECTION = "products";
const MAX_COMPARE_PRODUCTS = 4;

type UserComparisonDocument = {
  _id: ObjectId;
  compareProductIds?: string[];
  [key: string]: unknown;
};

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

export async function getComparison(userId: string) {
  const userObjectId = validateUserId(userId);

  const user = await getUserCollection().findOne({
    _id: userObjectId,
  });

  const productIds = user?.compareProductIds || [];

  if (productIds.length === 0) {
    return [];
  }

  const objectIds = productIds
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  if (objectIds.length === 0) {
    return [];
  }

  return getDb()
    .collection("products")
    .find({
      _id: { $in: objectIds },
      status: "Approved",
    })
    .toArray();
}

export async function addToComparison(
  userId: string,
  productId: string
) {
  const userObjectId = validateUserId(userId);
  const productObjectId = validateProductId(productId);

  const product = await getDb()
    .collection("products")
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
      { statusCode: 400 }
    );
  }

  await getUserCollection().updateOne(
  { _id: userObjectId },
  {
    $addToSet: {
      compareProductIds: productId,
    } as any,
    $set: {
      updatedAt: new Date(),
    },
  }
);

  return getComparison(userId);
}

export async function removeFromComparison(
  userId: string,
  productId: string
) {
  const userObjectId = validateUserId(userId);
  validateProductId(productId);

  await getUserCollection().updateOne(
  { _id: userObjectId },
  {
    $pull: {
      compareProductIds: productId,
    } as any,
    $set: {
      updatedAt: new Date(),
    },
  }
);

  return getComparison(userId);
}

export async function clearComparison(userId: string) {
  const userObjectId = validateUserId(userId);

  await getUserCollection().updateOne(
    { _id: userObjectId },
    {
      $set: {
        compareProductIds: [],
        updatedAt: new Date(),
      },
    }
  );

  return true;
}