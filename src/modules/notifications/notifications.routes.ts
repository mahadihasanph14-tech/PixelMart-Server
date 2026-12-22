import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getNotificationsController,
  markNotificationAsReadController,
  markAllNotificationsAsReadController,
  deleteNotificationController,
} from "./notifications.controller";

const router = Router();

router.use(verifyToken);

router.get("/", getNotificationsController);

router.patch(
  "/read-all",
  markAllNotificationsAsReadController
);

router.patch(
  "/:id/read",
  markNotificationAsReadController
);

router.delete(
  "/:id",
  deleteNotificationController
);

export default router;