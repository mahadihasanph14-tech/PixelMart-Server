import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  createApplication,
  getMyApplication,
  getAllApplications,
  reviewApplication,
} from "./seller-applications.controller";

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

// Buyer routes
router.post("/", createApplication);
router.get("/my", getMyApplication);

// Admin routes
router.get("/admin/all", adminOnly, getAllApplications);
router.patch("/admin/:id/review", adminOnly, reviewApplication);

export default router;