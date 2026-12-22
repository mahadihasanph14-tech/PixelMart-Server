import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { getSellerAnalytics } from "./seller-analytics.service";

export async function getSellerAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const sellerId = req.user?.id;

    if (!sellerId || req.user?.role !== "Seller") {
      return res.status(403).json({
        success: false,
        message: "Seller access required",
      });
    }

    const analytics = await getSellerAnalytics(sellerId);

    return res.status(200).json({
      success: true,
      analytics,
    });
  } catch (error) {
    next(error);
  }
}