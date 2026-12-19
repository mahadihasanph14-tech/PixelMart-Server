import { ObjectId } from "mongodb";

export type PaymentStatus =
  | "Pending"
  | "Paid"
  | "Failed"
  | "Refunded";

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

  createdAt: Date;
  updatedAt: Date;
}

export const PAYMENT_COLLECTION = "payments";