import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import {
  Notification,
  NOTIFICATION_COLLECTION,
} from "./notifications.model";

function getCollection() {
  return getDb().collection<Notification>(
    NOTIFICATION_COLLECTION
  );
}

export async function getUserNotifications(userId: string) {
  const notifications = await getCollection()
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();

  const unreadCount = await getCollection().countDocuments({
    userId,
    isRead: false,
  });

  return {
    notifications,
    unreadCount,
  };
}

export async function markNotificationAsRead(
  notificationId: string,
  userId: string
) {
  if (!ObjectId.isValid(notificationId)) {
    throw new Error("Invalid notification ID");
  }

  const result = await getCollection().updateOne(
    {
      _id: new ObjectId(notificationId),
      userId,
    },
    {
      $set: { isRead: true },
    }
  );

  if (result.matchedCount === 0) {
    throw new Error("Notification not found");
  }

  return true;
}

export async function markAllNotificationsAsRead(
  userId: string
) {
  const result = await getCollection().updateMany(
    {
      userId,
      isRead: false,
    },
    {
      $set: { isRead: true },
    }
  );

  return result.modifiedCount;
}

export async function deleteNotification(
  notificationId: string,
  userId: string
) {
  if (!ObjectId.isValid(notificationId)) {
    throw new Error("Invalid notification ID");
  }

  const result = await getCollection().deleteOne({
    _id: new ObjectId(notificationId),
    userId,
  });

  if (result.deletedCount === 0) {
    throw new Error("Notification not found");
  }

  return true;
}

export async function createNotification(
  data: Omit<Notification, "_id" | "createdAt" | "isRead">
) {
  const notification: Notification = {
    ...data,
    isRead: false,
    createdAt: new Date(),
  };

  const result = await getCollection().insertOne(notification);

  return {
    ...notification,
    _id: result.insertedId,
  };
}