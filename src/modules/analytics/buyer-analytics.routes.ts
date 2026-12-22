import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getBuyerAnalyticsController,
} from "./buyer-analytics.controller";

const router = Router();

router.use(verifyToken);

router.get(
  "/buyer",
  getBuyerAnalyticsController
);

export default router;