import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  createOrder,
  getBuyerOrders,
  getSellerOrders,
  getAllOrders,
  getOrderById,
  cancelBuyerOrder,
  updateOrderStatus,
} from "./orders.controller";

const router = Router();

// Buyer
router.post("/", verifyToken, createOrder);
router.get("/my", verifyToken, getBuyerOrders);
router.patch("/:id/cancel", verifyToken, cancelBuyerOrder);

// Seller
router.get("/seller", verifyToken, getSellerOrders);

// Admin
router.get("/admin/all", verifyToken, getAllOrders);

// Shared
router.get("/:id", verifyToken, getOrderById);
router.patch("/:id/status", verifyToken, updateOrderStatus);

export default router;