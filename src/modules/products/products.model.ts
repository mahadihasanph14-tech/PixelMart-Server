import { ObjectId } from "mongodb";

export type ProductStatus = "Pending" | "Approved" | "Rejected";

export interface Product {
  _id?: ObjectId;
  name: string;
  slug?: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  image?: string;

  // Private digital file
  fileStorageKey?: string;
  fileName?: string;
  fileContentType?: string;
  hasDigitalFile?: boolean;

  // Product ratings
  averageRating?: number;
  reviewCount?: number;

  sellerId: string;
  sellerName?: string;
  status: ProductStatus;
  totalSales: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export const PRODUCT_COLLECTION = "products";