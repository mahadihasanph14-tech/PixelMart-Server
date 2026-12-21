import { Request, Response, NextFunction } from "express";
import * as couponsService from "./coupons.service";

export async function validateCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { code, subtotal } = req.body;

    const result = await couponsService.validateCoupon(
      String(code || ""),
      Number(subtotal),
    );

    res.status(200).json({
      success: true,
      message: "Coupon applied successfully",
      coupon: result,
    });
  } catch (error) {
    next(error);
  }
}