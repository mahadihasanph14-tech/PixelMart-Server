import { Request, Response, NextFunction } from "express";
import * as adminReviewsService from "./admin-reviews.service";

export async function getAllReviewsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await adminReviewsService.getAllReviews({
      search: String(req.query.search || ""),
      rating: String(req.query.rating || "all"),
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 10,
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteReviewController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await adminReviewsService.deleteReview(
      String(req.params.id),
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}