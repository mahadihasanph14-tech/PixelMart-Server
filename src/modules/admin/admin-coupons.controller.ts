import { Request, Response, NextFunction } from "express";
import * as couponService from "./admin-coupons.service";

export async function getCouponsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const coupons = await couponService.getAllCoupons(
      String(req.query.search || ""),
      String(req.query.status || "all"),
    );

    res.status(200).json({
      success: true,
      coupons,
    });
  } catch (error) {
    next(error);
  }
}

export async function createCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const coupon = await couponService.createCoupon(req.body);

    res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      coupon,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await couponService.updateCoupon(
      String(req.params.id),
      req.body,
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await couponService.deleteCoupon(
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