import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import {
  getMyReviews,
  createReview,
  updateReview,
  deleteReview,
} from "./reviews.controller";

const router = Router();

router.use(verifyToken);

router.use((req, res, next) => {
  if (req.user?.role !== "Buyer") {
    res.status(403).json({
      success: false,
      message: "Only buyers can manage reviews",
    });
    return;
  }

  next();
});

router.get("/my", getMyReviews);
router.post("/", createReview);
router.patch("/:id", updateReview);
router.delete("/:id", deleteReview);

export default router;