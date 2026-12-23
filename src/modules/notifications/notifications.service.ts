import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import {
  Notification,
  NOTIFICATION_COLLECTION,
} from "./notifications.model";

function getCollection() {
  return getDb().collection<Notification>(NOTIFICATION_COLLECTION);
}

let eventKeyIndexPromise: Promise<string> | null = null;

async function ensureEventKeyIndex() {
  if (!eventKeyIndexPromise) {
    eventKeyIndexPromise = getCollection().createIndex(
      { eventKey: 1 },
      {
        unique: true,
        partialFilterExpression: {
          eventKey: { $type: "string" },
        },
        name: "unique_notification_event_key",
      },
    );
  }

  try {
    await eventKeyIndexPromise;
  } catch (error) {
    eventKeyIndexPromise = null;
    throw error;
  }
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

  return { notifications, unreadCount };
}

export async function markNotificationAsRead(
  notificationId: string,
  userId: string,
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
    },
  );

  if (result.matchedCount === 0) {
    throw new Error("Notification not found");
  }

  return true;
}

export async function markAllNotificationsAsRead(userId: string) {
  const result = await getCollection().updateMany(
    {
      userId,
      isRead: false,
    },
    {
      $set: { isRead: true },
    },
  );

  return result.modifiedCount;
}

export async function deleteNotification(
  notificationId: string,
  userId: string,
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
  data: Omit<Notification, "_id" | "createdAt" | "isRead">,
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

export async function createNotificationOnce(
  data: Omit<
    Notification,
    "_id" | "createdAt" | "isRead" | "eventKey"
  >,
  eventKey: string,
) {
  await ensureEventKeyIndex();

  const notification: Notification = {
    ...data,
    eventKey,
    isRead: false,
    createdAt: new Date(),
  };

  const result = await getCollection().updateOne(
    { eventKey },
    {
      $setOnInsert: notification,
    },
    { upsert: true },
  );

  return result.upsertedCount === 1;
}

export async function safeCreateNotificationOnce(
  data: Omit<
    Notification,
    "_id" | "createdAt" | "isRead" | "eventKey"
  >,
  eventKey: string,
) {
  try {
    return await createNotificationOnce(data, eventKey);
  } catch (error) {
    console.error("Notification creation failed:", error);
    return false;
  }
}