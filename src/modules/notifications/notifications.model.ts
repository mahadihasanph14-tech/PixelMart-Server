import { ObjectId } from "mongodb";

export type NotificationType =
  | "Order"
  | "Payment"
  | "Product"
  | "Review"
  | "System";

export interface Notification {
  _id?: ObjectId;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
  eventKey?: string;
  isRead: boolean;
  createdAt: Date;
}

export const NOTIFICATION_COLLECTION = "notifications";