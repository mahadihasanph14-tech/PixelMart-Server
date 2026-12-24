import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { CATEGORY_COLLECTION } from "../categories/categories.model";

const GLOBAL_COUPON_CATEGORY = "__global_coupons__";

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

async function getCouponContainer() {
  const db = getDb();
  const categories = db.collection(CATEGORY_COLLECTION);

  await categories.updateOne(
    { slug: GLOBAL_COUPON_CATEGORY },
    {
      $setOnInsert: {
        name: "Global Coupons",
        slug: GLOBAL_COUPON_CATEGORY,
        description: "Internal coupon storage",
        isActive: false,
        coupons: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );

  const category = await categories.findOne({
    slug: GLOBAL_COUPON_CATEGORY,
  });

  if (!category) {
    throw new Error("Coupon storage could not be initialized");
  }

  return category;
}

export async function getAllCoupons(
  search = "",
  status = "all",
) {
  const db = getDb();

  const categories = await db
    .collection(CATEGORY_COLLECTION)
    .find({ coupons: { $exists: true } })
    .toArray();

  let coupons = categories.flatMap((category: any) =>
    Array.isArray(category.coupons) ? category.coupons : [],
  );

  if (search.trim()) {
    const searchText = search.trim().toLowerCase();

    coupons = coupons.filter(
      (coupon: any) =>
        coupon.code?.toLowerCase().includes(searchText) ||
        coupon.description?.toLowerCase().includes(searchText),
    );
  }

  if (status === "active") {
    coupons = coupons.filter((coupon: any) => coupon.isActive);
  } else if (status === "inactive") {
    coupons = coupons.filter((coupon: any) => !coupon.isActive);
  }

  return coupons.sort(
    (a: any, b: any) =>
      new Date(b.createdAt).getTime() -
      new Date(a.createdAt).getTime(),
  );
}

export async function createCoupon(data: any) {
  const db = getDb();
  const categories = db.collection(CATEGORY_COLLECTION);

  const couponData = validateCoupon(data);

  const existing = await categories.findOne({
    "coupons.code": couponData.code,
  });

  if (existing) {
    throw new Error("Coupon code already exists");
  }

  const container = await getCouponContainer();
  const now = new Date();

  const coupon = {
    _id: new ObjectId(),
    ...couponData,
    usageCount: 0,
    isActive: data.isActive !== false,
    createdAt: now,
    updatedAt: now,
  };

  await categories.updateOne(
    { _id: container._id },
    {
      $push: { coupons: coupon } as any,
      $set: { updatedAt: now },
    },
  );

  return coupon;
}

export async function updateCoupon(
  couponId: string,
  data: any,
) {
  const db = getDb();
  const categories = db.collection(CATEGORY_COLLECTION);

  if (!ObjectId.isValid(couponId)) {
    throw new Error("Invalid coupon ID");
  }

  const id = new ObjectId(couponId);

  const existing = await categories.findOne({
    "coupons._id": id,
  });

  if (!existing) {
    throw new Error("Coupon not found");
  }

  const couponData = validateCoupon(data);

  const duplicate = await categories.findOne({
    "coupons.code": couponData.code,
    "coupons._id": { $ne: id },
  });

  if (duplicate) {
    throw new Error("Another coupon already uses this code");
  }

  const now = new Date();

  await categories.updateOne(
    {
      _id: existing._id,
      "coupons._id": id,
    },
    {
      $set: {
        "coupons.$.code": couponData.code,
        "coupons.$.description": couponData.description,
        "coupons.$.discountType": couponData.discountType,
        "coupons.$.discountValue": couponData.discountValue,
        "coupons.$.minOrderAmount": couponData.minOrderAmount,
        "coupons.$.maxDiscount": couponData.maxDiscount,
        "coupons.$.usageLimit": couponData.usageLimit,
        "coupons.$.startsAt": couponData.startsAt,
        "coupons.$.expiresAt": couponData.expiresAt,
        "coupons.$.isActive": data.isActive !== false,
        "coupons.$.updatedAt": now,
        updatedAt: now,
      },
    },
  );

  return {
    message: "Coupon updated successfully",
  };
}

export async function deleteCoupon(couponId: string) {
  const db = getDb();
  const categories = db.collection(CATEGORY_COLLECTION);

  if (!ObjectId.isValid(couponId)) {
    throw new Error("Invalid coupon ID");
  }

  const result = await categories.updateOne(
    { "coupons._id": new ObjectId(couponId) },
    {
      $pull: {
        coupons: { _id: new ObjectId(couponId) },
      } as any,
      $set: { updatedAt: new Date() },
    },
  );

  if (!result.modifiedCount) {
    throw new Error("Coupon not found");
  }

  return {
    message: "Coupon deleted successfully",
  };
}