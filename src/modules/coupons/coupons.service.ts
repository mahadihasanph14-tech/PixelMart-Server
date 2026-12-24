import { getDb } from "../../config/db";
import { CATEGORY_COLLECTION } from "../categories/categories.model";

export async function validateCoupon(
  code: string,
  subtotal: number,
) {
  const db = getDb();

  const normalizedCode = String(code || "")
    .trim()
    .toUpperCase();

  if (!normalizedCode) {
    throw new Error("Please enter a coupon code");
  }

  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    throw new Error("Invalid order amount");
  }

  const category = await db
    .collection(CATEGORY_COLLECTION)
    .findOne({
      "coupons.code": normalizedCode,
    });

  const coupon = category?.coupons?.find(
    (item: any) => item.code === normalizedCode,
  );

  if (!coupon) {
    throw new Error("Invalid coupon code");
  }

  const now = new Date();

  if (!coupon.isActive) {
    throw new Error("This coupon is inactive");
  }

  if (now < new Date(coupon.startsAt)) {
    throw new Error("This coupon is not active yet");
  }

  if (now > new Date(coupon.expiresAt)) {
    throw new Error("This coupon has expired");
  }

  if (
    coupon.usageLimit > 0 &&
    coupon.usageCount >= coupon.usageLimit
  ) {
    throw new Error("Coupon usage limit reached");
  }

  if (subtotal < Number(coupon.minOrderAmount || 0)) {
    throw new Error(
      `Minimum order amount is $${coupon.minOrderAmount}`,
    );
  }

  let discountAmount = 0;

  if (coupon.discountType === "Percentage") {
    discountAmount =
      (subtotal * Number(coupon.discountValue)) / 100;

    if (coupon.maxDiscount && coupon.maxDiscount > 0) {
      discountAmount = Math.min(
        discountAmount,
        Number(coupon.maxDiscount),
      );
    }
  } else {
    discountAmount = Number(coupon.discountValue);
  }

  discountAmount = Math.min(discountAmount, subtotal);
  discountAmount = Number(discountAmount.toFixed(2));

  const finalAmount = Number(
    (subtotal - discountAmount).toFixed(2),
  );

  return {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount,
    finalAmount,
  };
}