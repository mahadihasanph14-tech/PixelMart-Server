import { ObjectId } from "mongodb";
import type { Coupon } from "../admin/admin-coupons.model";

export interface Category {
  _id?: ObjectId;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  isActive: boolean;
  coupons?: Coupon[];
  createdAt: Date;
  updatedAt: Date;
}

export const CATEGORY_COLLECTION = "categories";