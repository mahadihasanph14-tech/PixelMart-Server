import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { getBuyerAnalytics } from "./buyer-analytics.service";

export async function getBuyerAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const buyerId = req.user?.id;

    if (!buyerId || req.user?.role !== "Buyer") {
      return res.status(403).json({
        success: false,
        message: "Buyer access required",
      });
    }

    const analytics = await getBuyerAnalytics(buyerId);

    return res.status(200).json({
      success: true,
      analytics,
    });
  } catch (error) {
    next(error);
  }
}