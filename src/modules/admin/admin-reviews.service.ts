import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

const REVIEW_COLLECTION = "reviews";
const PRODUCT_COLLECTION = "products";

export async function getAllReviews(params: {
  search?: string;
  rating?: string;
  page?: number;
  limit?: number;
}) {
  const db = getDb();

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 10));
  const skip = (page - 1) * limit;

  const query: any = {};

  if (params.search?.trim()) {
    const search = params.search.trim();

    query.$or = [
      { productName: { $regex: search, $options: "i" } },
      { buyerName: { $regex: search, $options: "i" } },
      { comment: { $regex: search, $options: "i" } },
    ];
  }

  if (params.rating && params.rating !== "all") {
    const rating = Number(params.rating);

    if (rating >= 1 && rating <= 5) {
      query.rating = rating;
    }
  }

  const [reviews, total] = await Promise.all([
    db
      .collection(REVIEW_COLLECTION)
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),

    db.collection(REVIEW_COLLECTION).countDocuments(query),
  ]);

  return {
    reviews,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function deleteReview(reviewId: string) {
  const db = getDb();

  if (!ObjectId.isValid(reviewId)) {
    throw new Error("Invalid review ID");
  }

  const review = await db.collection(REVIEW_COLLECTION).findOne({
    _id: new ObjectId(reviewId),
  });

  if (!review) {
    throw new Error("Review not found");
  }

  await db.collection(REVIEW_COLLECTION).deleteOne({
    _id: new ObjectId(reviewId),
  });

  // Recalculate product rating
  const productId = String(review.productId);

  const productObjectId = ObjectId.isValid(productId)
    ? new ObjectId(productId)
    : null;

  const result = await db
    .collection(REVIEW_COLLECTION)
    .aggregate([
      { $match: { productId } },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const averageRating = result.length
    ? Number(result[0].averageRating.toFixed(1))
    : 0;

  const reviewCount = result.length ? result[0].reviewCount : 0;

  if (productObjectId) {
    await db.collection(PRODUCT_COLLECTION).updateOne(
      { _id: productObjectId },
      {
        $set: {
          averageRating,
          reviewCount,
          updatedAt: new Date(),
        },
      },
    );
  }

  return {
    message: "Review deleted successfully",
    averageRating,
    reviewCount,
  };
}