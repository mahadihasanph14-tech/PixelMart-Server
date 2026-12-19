import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import {
  getMyProfile,
  updateMyProfile,
} from "./users.controller";

const router = Router();

router.use(verifyToken);

router.get("/me", getMyProfile);
router.patch("/me", updateMyProfile);

export default router;