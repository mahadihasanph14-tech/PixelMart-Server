import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import {
  getMyProfile,
  updateMyProfile,
  getPublicSellerProfile,
  getFeaturedSellers,
} from "./users.controller";

const router = Router();

// Public seller routes
router.get("/seller/:id", getPublicSellerProfile);
router.get("/featured-sellers", getFeaturedSellers);

// Private profile routes
router.use(verifyToken);

router.get("/me", getMyProfile);
router.patch("/me", updateMyProfile);

export default router;