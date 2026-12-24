import { ObjectId, type Document } from "mongodb";
import { getDb } from "../../config/db";
import type { Notification } from "./notifications.model";

const USER_COLLECTION = "user";
const NOTIFICATION_FIELD = "notifications";

function getUserObjectId(userId: string): ObjectId {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user ID");
  }

  return new ObjectId(userId);
}

function getUserCollection() {
  return getDb().collection<Document & {
    notifications?: Notification[];
  }>(USER_COLLECTION);
}

export async function getUserNotifications(userId: string) {
  const user = await getUserCollection().findOne(
    { _id: getUserObjectId(userId) },
    {
      projection: {
        notifications: 1,
      },
    },
  );

  if (!user) {
    throw new Error("User not found");
  }

  const notifications: Notification[] = Array.isArray(
    user.notifications,
  )
    ? user.notifications
    : [];

  notifications.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() -
      new Date(a.createdAt).getTime(),
  );

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  return {
    notifications: notifications.slice(0, 100),
    unreadCount,
  };
}

export async function markNotificationAsRead(
  notificationId: string,
  userId: string,
) {
  if (!ObjectId.isValid(notificationId)) {
    throw new Error("Invalid notification ID");
  }

  const result = await getUserCollection().updateOne(
    {
      _id: getUserObjectId(userId),
      [`${NOTIFICATION_FIELD}._id`]: new ObjectId(notificationId),
    },
    {
      $set: {
        [`${NOTIFICATION_FIELD}.$.isRead`]: true,
      },
    },
  );

  if (result.matchedCount === 0) {
    throw new Error("Notification not found");
  }

  return true;
}

export async function markAllNotificationsAsRead(
  userId: string,
) {
  const result = await getUserCollection().updateOne(
    {
      _id: getUserObjectId(userId),
    },
    {
      $set: {
        [`${NOTIFICATION_FIELD}.$[notification].isRead`]: true,
      },
    },
    {
      arrayFilters: [
        {
          "notification.isRead": false,
        },
      ],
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

  const result = await getUserCollection().updateOne(
  {
    _id: getUserObjectId(userId),
    "notifications._id": new ObjectId(notificationId),
  },
  {
    $pull: {
      notifications: {
        _id: new ObjectId(notificationId),
      },
    },
  } as any,
);

  if (result.modifiedCount === 0) {
    throw new Error("Notification not found");
  }

  return true;
}

type NewNotification = Omit<
  Notification,
  "_id" | "createdAt" | "isRead" | "eventKey"
>;

export async function createNotification(
  data: NewNotification & { userId: string },
) {
  const notification: Notification = {
    _id: new ObjectId(),
    title: data.title,
    message: data.message,
    type: data.type,
    link: data.link,
    isRead: false,
    createdAt: new Date(),
  };

  const result = await getUserCollection().updateOne(
    {
      _id: getUserObjectId(data.userId),
    },
    {
      $push: {
        [NOTIFICATION_FIELD]: notification,
      },
    } as any,
  );

  if (result.matchedCount === 0) {
    throw new Error("User not found");
  }

  return notification;
}

export async function createNotificationOnce(
  data: NewNotification & { userId: string },
  eventKey: string,
) {
  const notification: Notification = {
    _id: new ObjectId(),
    title: data.title,
    message: data.message,
    type: data.type,
    link: data.link,
    eventKey,
    isRead: false,
    createdAt: new Date(),
  };

  const result = await getUserCollection().updateOne(
    {
      _id: getUserObjectId(data.userId),
      [`${NOTIFICATION_FIELD}.eventKey`]: {
        $ne: eventKey,
      },
    },
    {
      $push: {
        [NOTIFICATION_FIELD]: notification,
      },
    } as any,
  );

  return result.modifiedCount === 1;
}

export async function safeCreateNotificationOnce(
  data: NewNotification & { userId: string },
  eventKey: string,
) {
  try {
    return await createNotificationOnce(data, eventKey);
  } catch (error) {
    console.error("Notification creation failed:", error);
    return false;
  }
}