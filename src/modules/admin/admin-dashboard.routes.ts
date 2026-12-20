import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import { getAdminDashboard } from "./admin-dashboard.controller";

const router = Router();

router.use(verifyToken);

router.get("/overview", getAdminDashboard);

export default router;