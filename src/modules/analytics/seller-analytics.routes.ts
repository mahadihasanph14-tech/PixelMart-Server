import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getSellerAnalyticsController,
} from "./seller-analytics.controller";

const router = Router();

router.use(verifyToken);

router.get(
  "/seller",
  getSellerAnalyticsController
);

export default router;