import { ObjectId } from "mongodb";

export type PaymentStatus =
  | "Pending"
  | "Paid"
  | "Failed"
  | "Refunded";

export type PaymentFulfillmentStatus =
  | "Pending"
  | "Processing"
  | "Completed";

export interface Payment {
  _id?: ObjectId;
  orderId: string;
  orderNumber: string;
  buyerId: string;
  buyerEmail: string;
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

export const PAYMENT_COLLECTION = "payments";