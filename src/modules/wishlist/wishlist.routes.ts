import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  clearWishlist,
} from "./wishlist.controller";

const router = Router();

// All wishlist routes require authentication
router.use(verifyToken);

// Only Buyer can use wishlist
router.use((req, res, next) => {
  if (req.user?.role !== "Buyer") {
    return res.status(403).json({
      success: false,
      message: "Only buyers can access wishlist",
    });
  }

  next();
});

router.get("/", getWishlist);
router.post("/:productId", addToWishlist);
router.delete("/:productId", removeFromWishlist);
router.delete("/", clearWishlist);

export default router;