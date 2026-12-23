import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import {
  getMyProfile,
  updateMyProfile,
  getPublicSellerProfile,
} from "./users.controller";

const router = Router();

// Public seller profile
router.get("/seller/:id", getPublicSellerProfile);

// Private profile routes
router.use(verifyToken);

router.get("/me", getMyProfile);
router.patch("/me", updateMyProfile);

export default router;