import { Router, raw } from "express";
import { verifyToken } from "../../middleware/verify-token";

import {
  uploadProductFile,
  getBuyerDownloads,
  downloadProductFile,
  getDownloadHistory,
} from "./downloads.controller";

const router = Router();

// Seller: Upload private digital file
router.post(
  "/upload/:productId",
  verifyToken,
  raw({
    type: "application/octet-stream",
    limit: "100mb",
  }),
  uploadProductFile
);

// Buyer: List purchased digital products
router.get(
  "/",
  verifyToken,
  getBuyerDownloads
);

// Buyer: Download purchased file
router.get(
  "/history",
  verifyToken,
  getDownloadHistory
);

router.get(
  "/:productId",
  verifyToken,
  downloadProductFile
);

export default router;