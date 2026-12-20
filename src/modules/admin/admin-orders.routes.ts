import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getAllOrdersController,
  getOrderByIdController,
  updateOrderStatusController,
} from "./admin-orders.controller";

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

router.get("/", getAllOrdersController);
router.get("/:id", getOrderByIdController);
router.patch("/:id/status", updateOrderStatusController);

export default router;