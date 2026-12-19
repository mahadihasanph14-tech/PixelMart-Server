import { ObjectId } from "mongodb";

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface Cart {
  _id?: ObjectId;
  buyerId: string;
  items: CartItem[];
  createdAt: Date;
  updatedAt: Date;
}

export const CART_COLLECTION = "carts";