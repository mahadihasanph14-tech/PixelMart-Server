import { Router } from "express";
import multer from "multer";
import { verifyToken } from "../../middleware/verify-token";
import {
  getMyProfile,
  updateMyProfile,
  getPublicSellerProfile,
  getFeaturedSellers,
  uploadProfileImage,
} from "./users.controller";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
});

// Public seller routes
router.get("/seller/:id", getPublicSellerProfile);
router.get("/featured-sellers", getFeaturedSellers);

// Private profile routes
router.use(verifyToken);

router.get("/me", getMyProfile);
router.patch("/me", updateMyProfile);
router.post("/upload-image", upload.single("image"), uploadProfileImage);

export default router;