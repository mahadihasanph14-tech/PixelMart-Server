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

export type PaymentFulfillmentStatus =
  | "Pending"
  | "Processing"
  | "Completed";

export interface OrderPayment {
  stripeSessionId: string;
  stripePaymentIntentId?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  processedWebhookEventIds?: string[];
  fulfillmentStatus?: PaymentFulfillmentStatus;
  fulfilledProductIds?: string[];
  couponUsageApplied?: boolean;
  cartCleared?: boolean;
  fulfillmentLockId?: string;
  fulfillmentLockUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  sellerId: string;
  status?: OrderStatus;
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
  payment?: OrderPayment;
  createdAt: Date;
  updatedAt: Date;
}

export const ORDER_COLLECTION = "orders";