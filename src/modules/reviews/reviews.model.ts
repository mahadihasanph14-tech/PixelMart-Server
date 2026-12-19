import { ObjectId } from "mongodb";

export interface Review {
  _id?: ObjectId;
  productId: string;
  productName: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
}

export const REVIEW_COLLECTION = "reviews";