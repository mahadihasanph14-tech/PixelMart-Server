import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getCouponsController,
  createCouponController,
  updateCouponController,
  deleteCouponController,
} from "./admin-coupons.controller";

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

router.get("/", getCouponsController);
router.post("/", createCouponController);
router.patch("/:id", updateCouponController);
router.delete("/:id", deleteCouponController);

export default router;