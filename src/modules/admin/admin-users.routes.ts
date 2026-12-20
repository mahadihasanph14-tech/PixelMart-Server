import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getAllUsersController,
  updateUserStatusController,
} from "./admin-users.controller";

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

router.get("/", getAllUsersController);
router.patch("/:id/status", updateUserStatusController);

export default router;