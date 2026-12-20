import { ObjectId } from "mongodb";

export type CouponDiscountType = "Percentage" | "Fixed";

export interface Coupon {
  _id?: ObjectId;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number;
  usageLimit: number;
  usageCount: number;
  startsAt: Date;
  expiresAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const COUPON_COLLECTION = "coupons";