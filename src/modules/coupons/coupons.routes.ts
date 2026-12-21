import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import { validateCouponController } from "./coupons.controller";

const router = Router();

router.use(verifyToken);

function buyerOnly(req: any, res: any, next: any) {
  if (req.user?.role !== "Buyer") {
    return res.status(403).json({
      success: false,
      message: "Only buyers can apply coupons",
    });
  }

  next();
}

router.post("/validate", buyerOnly, validateCouponController);

export default router;