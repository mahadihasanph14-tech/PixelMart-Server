import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { COUPON_COLLECTION } from "./admin-coupons.model";

function validateCoupon(data: any) {
  const code = String(data.code || "").trim().toUpperCase();
  const description = String(data.description || "").trim();
  const discountType = data.discountType;
  const discountValue = Number(data.discountValue);
  const minOrderAmount = Number(data.minOrderAmount || 0);
  const maxDiscount =
    data.maxDiscount === "" || data.maxDiscount == null
      ? undefined
      : Number(data.maxDiscount);
  const usageLimit = Number(data.usageLimit);
  const startsAt = new Date(data.startsAt);
  const expiresAt = new Date(data.expiresAt);

  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    throw new Error("Coupon code must be 3-30 characters");
  }

  if (!["Percentage", "Fixed"].includes(discountType)) {
    throw new Error("Invalid discount type");
  }

  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    throw new Error("Discount value must be greater than zero");
  }

  if (discountType === "Percentage" && discountValue > 100) {
    throw new Error("Percentage discount cannot exceed 100");
  }

  if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
    throw new Error("Invalid minimum order amount");
  }

  if (
    maxDiscount !== undefined &&
    (!Number.isFinite(maxDiscount) || maxDiscount <= 0)
  ) {
    throw new Error("Maximum discount must be greater than zero");
  }

  if (!Number.isInteger(usageLimit) || usageLimit < 0) {
    throw new Error("Usage limit must be zero or a positive integer");
  }

  if (
    Number.isNaN(startsAt.getTime()) ||
    Number.isNaN(expiresAt.getTime()) ||
    expiresAt <= startsAt
  ) {
    throw new Error("Invalid coupon dates");
  }

  return {
    code,
    description,
    discountType,
    discountValue,
    minOrderAmount,
    maxDiscount,
    usageLimit,
    startsAt,
    expiresAt,
  };
}

export async function getAllCoupons(search = "", status = "all") {
  const db = getDb();
  const query: any = {};

  if (search.trim()) {
    query.$or = [
      { code: { $regex: search.trim(), $options: "i" } },
      { description: { $regex: search.trim(), $options: "i" } },
    ];
  }

  if (status === "active") {
    query.isActive = true;
  } else if (status === "inactive") {
    query.isActive = false;
  }

  const coupons = await db
    .collection(COUPON_COLLECTION)
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();

  return coupons;
}

export async function createCoupon(data: any) {
  const db = getDb();
  const couponData = validateCoupon(data);

  const existing = await db.collection(COUPON_COLLECTION).findOne({
    code: couponData.code,
  });

  if (existing) {
    throw new Error("Coupon code already exists");
  }

  const now = new Date();

  const coupon = {
    ...couponData,
    usageCount: 0,
    isActive: data.isActive !== false,
    createdAt: now,
    updatedAt: now,
  };

  const result = await db.collection(COUPON_COLLECTION).insertOne(coupon);

  return {
    ...coupon,
    _id: result.insertedId,
  };
}

export async function updateCoupon(couponId: string, data: any) {
  const db = getDb();

  if (!ObjectId.isValid(couponId)) {
    throw new Error("Invalid coupon ID");
  }

  const existing = await db.collection(COUPON_COLLECTION).findOne({
    _id: new ObjectId(couponId),
  });

  if (!existing) {
    throw new Error("Coupon not found");
  }

  const couponData = validateCoupon(data);

  const duplicate = await db.collection(COUPON_COLLECTION).findOne({
    code: couponData.code,
    _id: { $ne: new ObjectId(couponId) },
  });

  if (duplicate) {
    throw new Error("Another coupon already uses this code");
  }

  await db.collection(COUPON_COLLECTION).updateOne(
    { _id: new ObjectId(couponId) },
    {
      $set: {
        ...couponData,
        isActive: data.isActive !== false,
        updatedAt: new Date(),
      },
    },
  );

  return {
    message: "Coupon updated successfully",
  };
}

export async function deleteCoupon(couponId: string) {
  const db = getDb();

  if (!ObjectId.isValid(couponId)) {
    throw new Error("Invalid coupon ID");
  }

  const result = await db.collection(COUPON_COLLECTION).deleteOne({
    _id: new ObjectId(couponId),
  });

  if (!result.deletedCount) {
    throw new Error("Coupon not found");
  }

  return {
    message: "Coupon deleted successfully",
  };
}