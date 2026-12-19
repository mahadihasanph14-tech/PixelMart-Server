import { Router } from "express";

const router = Router();

// Gemini integration will be added later.
router.post("/generate", (_req, res) => {
  return res.status(501).json({
    success: false,
    message: "AI integration is coming soon",
  });
});

export default router;