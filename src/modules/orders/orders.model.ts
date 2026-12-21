import { ObjectId } from "mongodb";

export type OrderStatus =
  | "Pending"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

export type PaymentStatus =
  | "Pending"
  | "Paid"
  | "Failed"
  | "Refunded";

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  sellerId: string;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Order {
  _id?: ObjectId;

  orderNumber: string;

  buyerId: string;
  buyerEmail: string;

  sellerId: string;

  items: OrderItem[];

  shippingAddress: ShippingAddress;

  subtotal: number;
  shippingCost: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;

  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;

  paymentMethod: string;
  paymentId?: string;

  createdAt: Date;
  updatedAt: Date;
}

export const ORDER_COLLECTION = "orders";