import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  getCart,
  addToCart,
  updateCartQuantity,
  removeFromCart,
  clearCart,
  checkout,
} from "./cart.controller";

const router = Router();

// All Cart routes require authentication.
router.use(verifyToken);

// Cart
router.get("/", getCart);
router.post("/items", addToCart);
router.patch("/items/:productId", updateCartQuantity);
router.delete("/items/:productId", removeFromCart);
router.delete("/", clearCart);

// Checkout
router.post("/checkout", checkout);

export default router;