import { Router } from "express";
import { getDb } from "../../config/db";
const router = Router();
router.get("/", (_req, res) => {
  try { getDb(); return res.json({ success: true, status: "ok", service: "PixelMart API", database: "connected" }); }
  catch { return res.status(503).json({ success: false, status: "starting", service: "PixelMart API", database: "disconnected" }); }
});
export default router;
