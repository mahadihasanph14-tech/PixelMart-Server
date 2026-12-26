import { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import * as reviewsService from "./reviews.service";

async function getAuthenticatedBuyerName(userId: string) {
  const db = getDb();

  if (!ObjectId.isValid(userId)) {
    return "Buyer";
  }

  const user = await db.collection("user").findOne({
    _id: new ObjectId(userId),
  });

  return (
    (typeof user?.name === "string" && user.name.trim()) ||
    (typeof user?.email === "string" && user.email) ||
    "Buyer"
  );
}

export async function getMyReviews(req: Request, res: Response) {
  try {
    const reviews = await reviewsService.getMyReviews(req.user!.id);

    return res.status(200).json({
      success: true,
      reviews,
    });
  } catch (error) {
    const err = error as Error;

    return res.status(500).json({
      success: false,
      message: err.message || "Failed to get reviews",
    });
  }
}

export async function createReview(req: Request, res: Response) {
  try {
    const buyerName = await getAuthenticatedBuyerName(req.user!.id);

    const review = await reviewsService.createReview(
      req.user!.id,
      buyerName,
      req.body
    );

    return res.status(201).json({
      success: true,
      message: "Review submitted successfully",
      review,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to submit review",
    });
  }
}

export async function updateReview(req: Request, res: Response) {
  try {
    const review = await reviewsService.updateReview(
      String(req.params.id),
      req.user!.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Review updated successfully",
      review,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to update review",
    });
  }
}

export async function deleteReview(req: Request, res: Response) {
  try {
    await reviewsService.deleteReview(
      String(req.params.id),
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully",
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to delete review",
    });
  }
}

export async function getSellerReviewsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const reviews = await reviewsService.getSellerReviews(req.user!.id);

    return res.status(200).json({
      success: true,
      reviews,
      total: reviews.length,
    });
  } catch (error) {
    next(error);
  }
}
export async function getFeaturedReviews(req: Request, res: Response) {
  try {
    const reviews = await reviewsService.getFeaturedReviews(8);

    return res.status(200).json({
      success: true,
      reviews,
      total: reviews.length,
    });
  } catch (error) {
    const err = error as Error;

    return res.status(500).json({
      success: false,
      message: err.message || "Failed to get featured reviews",
    });
  }
}