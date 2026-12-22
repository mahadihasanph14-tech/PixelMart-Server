import type { Request, Response } from "express";

import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "./notifications.service";

export async function getNotificationsController(
  req: Request,
  res: Response
) {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await getUserNotifications(userId);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to load notifications",
    });
  }
}

export async function markNotificationAsReadController(
  req: Request,
  res: Response
) {
  try {
    const userId = req.user?.id;
    const notificationId = String(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    await markNotificationAsRead(notificationId, userId);

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update notification",
    });
  }
}

export async function markAllNotificationsAsReadController(
  req: Request,
  res: Response
) {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const modifiedCount =
      await markAllNotificationsAsRead(userId);

    return res.status(200).json({
      success: true,
      modifiedCount,
      message: "All notifications marked as read",
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to update notifications",
    });
  }
}

export async function deleteNotificationController(
  req: Request,
  res: Response
) {
  try {
    const userId = req.user?.id;
    const notificationId = String(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    await deleteNotification(notificationId, userId);

    return res.status(200).json({
      success: true,
      message: "Notification deleted",
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to delete notification",
    });
  }
}