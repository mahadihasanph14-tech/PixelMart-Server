import { ObjectId } from "mongodb";

export type SellerApplicationStatus =
  | "Pending"
  | "Approved"
  | "Rejected";

export interface SellerApplication {
  _id?: ObjectId;
  applicantUserId: string;
  name: string;
  email: string;
  storeName: string;
  storeDescription: string;
  category: string;
  phone: string;
  experience: string;
  reason: string;
  status: SellerApplicationStatus;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const SELLER_APPLICATION_COLLECTION =
  "sellerApplications";