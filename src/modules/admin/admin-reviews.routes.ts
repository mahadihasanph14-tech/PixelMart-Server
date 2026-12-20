import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getAllReviewsController,
  deleteReviewController,
} from "./admin-reviews.controller";

const router = Router();

router.use(verifyToken);

function adminOnly(req: any, res: any, next: any) {
  if (req.user?.role !== "Admin") {
    return res.status(403).json({
      success: false,
      message: "Admin access required",
    });
  }

  next();
}

router.use(adminOnly);

router.get("/", getAllReviewsController);
router.delete("/:id", deleteReviewController);

export default router;