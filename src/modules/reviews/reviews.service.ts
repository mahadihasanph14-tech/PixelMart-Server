import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import type { Review } from "./reviews.model";
import { REVIEW_COLLECTION } from "./reviews.model";
import type { Order } from "../orders/orders.model";
import { ORDER_COLLECTION } from "../orders/orders.model";
import { safeCreateNotificationOnce } from "../notifications/notifications.service";

function getCollection() {
  return getDb().collection<Review>(REVIEW_COLLECTION);
}

function validateId(id: string) {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid review ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

function validateComment(comment: string) {
  if (typeof comment !== "string" || !comment.trim()) {
    throw Object.assign(new Error("Review comment is required"), {
      statusCode: 400,
    });
  }

  if (comment.trim().length > 1000) {
    throw Object.assign(
      new Error("Review comment cannot exceed 1000 characters"),
      { statusCode: 400 },
    );
  }

  return comment.trim();
}

// Recalculate product average rating and review count.
async function updateProductRating(productId: string) {
  const result = await getCollection()
    .aggregate<{
      _id: null;
      averageRating: number;
      reviewCount: number;
    }>([
      {
        $match: { productId },
      },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const averageRating = result[0]?.averageRating || 0;
  const reviewCount = result[0]?.reviewCount || 0;

  await getDb()
    .collection("products")
    .updateOne(
      { _id: new ObjectId(productId) },
      {
        $set: {
          averageRating: Number(averageRating.toFixed(2)),
          reviewCount,
          updatedAt: new Date(),
        },
      },
    );
}

// Get Buyer's Reviews
export async function getMyReviews(buyerId: string) {
  return getCollection().find({ buyerId }).sort({ createdAt: -1 }).toArray();
}

// Create Review
export async function createReview(
  buyerId: string,
  buyerName: string,
  data: {
    productId: string;
    rating: number;
    comment: string;
  },
) {
  if (!ObjectId.isValid(data.productId)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  if (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5) {
    throw Object.assign(new Error("Rating must be between 1 and 5"), {
      statusCode: 400,
    });
  }

  const comment = validateComment(data.comment);
  const productId = data.productId;

  const product = await getDb()
    .collection("products")
    .findOne({ _id: new ObjectId(productId) });

  if (!product) {
    throw Object.assign(new Error("Product not found"), {
      statusCode: 404,
    });
  }

  const purchasedOrder = await getDb()
    .collection<Order>(ORDER_COLLECTION)
    .findOne({
      buyerId,
      paymentStatus: "Paid",
      "items.productId": productId,
    });

  if (!purchasedOrder) {
    throw Object.assign(
      new Error("You can only review products you have purchased"),
      { statusCode: 403 },
    );
  }

  const existingReview = await getCollection().findOne({
    buyerId,
    productId,
  });

  if (existingReview) {
    throw Object.assign(new Error("You have already reviewed this product"), {
      statusCode: 409,
    });
  }

  const now = new Date();

  const review: Review = {
    productId,
    productName: String(product.name),
    buyerId,
    buyerName,
    rating: data.rating,
    comment,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await getCollection().insertOne(review);

    await updateProductRating(productId);

    // Notify seller about the new review.
    const sellerId = String(product.sellerId || "");

    if (sellerId) {
      await safeCreateNotificationOnce(
        {
          userId: sellerId,
          title: "New product review",
          message: `Your product "${String(product.name)}" received a ${data.rating}-star review.`,
          type: "Review",
          link: "/dashboard/seller/reviews",
        },
        `review:created:${result.insertedId.toString()}:${sellerId}`,
      );
    }

    return {
      ...review,
      _id: result.insertedId,
    };
  } catch (error) {
    const err = error as { code?: number };

    if (err.code === 11000) {
      throw Object.assign(new Error("You have already reviewed this product"), {
        statusCode: 409,
      });
    }

    throw error;
  }
}

// Update Own Review
export async function updateReview(
  reviewId: string,
  buyerId: string,
  data: {
    rating?: number;
    comment?: string;
  },
) {
  const updateData: Record<string, unknown> = {};

  if (data.rating !== undefined) {
    if (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 5) {
      throw Object.assign(new Error("Rating must be between 1 and 5"), {
        statusCode: 400,
      });
    }

    updateData.rating = data.rating;
  }

  if (data.comment !== undefined) {
    updateData.comment = validateComment(data.comment);
  }

  if (Object.keys(updateData).length === 0) {
    throw Object.assign(new Error("No review information provided"), {
      statusCode: 400,
    });
  }

  const id = validateId(reviewId);

  const existingReview = await getCollection().findOne({
    _id: id,
    buyerId,
  });

  if (!existingReview) {
    throw Object.assign(new Error("Review not found"), {
      statusCode: 404,
    });
  }

  await getCollection().updateOne(
    {
      _id: id,
      buyerId,
    },
    {
      $set: {
        ...updateData,
        updatedAt: new Date(),
      },
    },
  );

  await updateProductRating(existingReview.productId);

  return getCollection().findOne({
    _id: id,
    buyerId,
  });
}

// Delete Own Review
export async function deleteReview(reviewId: string, buyerId: string) {
  const id = validateId(reviewId);

  const existingReview = await getCollection().findOne({
    _id: id,
    buyerId,
  });

  if (!existingReview) {
    throw Object.assign(new Error("Review not found"), {
      statusCode: 404,
    });
  }

  await getCollection().deleteOne({
    _id: id,
    buyerId,
  });

  await updateProductRating(existingReview.productId);

  return true;
}

// Get Seller's Reviews
export async function getSellerReviews(sellerId: string) {
  const db = getDb();

  const products = await db
    .collection("products")
    .find(
      { sellerId },
      {
        projection: {
          _id: 1,
          name: 1,
        },
      },
    )
    .toArray();

  if (products.length === 0) {
    return [];
  }

  const productMap = new Map(
    products.map((product) => [product._id.toString(), product.name]),
  );

  const productIds = Array.from(productMap.keys());

  const reviews = await db
    .collection(REVIEW_COLLECTION)
    .find({
      productId: { $in: productIds },
    })
    .sort({ createdAt: -1 })
    .toArray();

  return reviews.map((review) => ({
    ...review,
    productName: productMap.get(review.productId) || review.productName,
  }));
}
 // Get Featured Public Reviews
  export async function getFeaturedReviews(limit = 8) {
    const db = getDb();

    const reviews = await getCollection()
      .find({
        rating: { $gte: 1, $lte: 5 },
        comment: { $exists: true, $ne: "" },
      })
      .sort({ createdAt: -1 })
      .limit(Math.min(20, Math.max(1, limit)))
      .toArray();

    if (reviews.length === 0) {
      return [];
    }

    const productIds = [...new Set(reviews.map((review) => review.productId))]
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id));

    const products = await db
      .collection("products")
      .find(
        {
          _id: { $in: productIds },
          status: "Approved",
        },
        {
          projection: {
            name: 1,
            image: 1,
            category: 1,
          },
        },
      )
      .toArray();

    const productMap = new Map(
      products.map((product) => [product._id.toString(), product]),
    );

    return reviews
      .filter((review) => productMap.has(review.productId))
      .map((review) => ({
        ...review,
        product: productMap.get(review.productId),
      }));
  }
