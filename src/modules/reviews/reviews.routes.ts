import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import {
  getFeaturedReviews,
  getMyReviews,
  createReview,
  updateReview,
  deleteReview,
  getSellerReviewsController,
} from "./reviews.controller";

const router = Router();

// Public featured reviews
router.get("/featured", getFeaturedReviews);

router.use(verifyToken);

function buyerOnly(req: any, res: any, next: any) {
  if (req.user?.role !== "Buyer") {
    return res.status(403).json({
      success: false,
      message: "Only buyers can manage reviews",
    });
  }

  next();
}

function sellerOnly(req: any, res: any, next: any) {
  if (req.user?.role !== "Seller") {
    return res.status(403).json({
      success: false,
      message: "Only sellers can access reviews",
    });
  }

  next();
}

router.get("/seller", sellerOnly, getSellerReviewsController);

router.get("/my", buyerOnly, getMyReviews);
router.post("/", buyerOnly, createReview);
router.patch("/:id", buyerOnly, updateReview);
router.delete("/:id", buyerOnly, deleteReview);

export default router;