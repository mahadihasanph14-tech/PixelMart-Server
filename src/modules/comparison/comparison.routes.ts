import { Router } from "express";
import { verifyToken } from "../../middleware/verify-token";
import * as controller from "./comparison.controller";

const router = Router();

router.use(verifyToken);

router.use((req, res, next) => {
  if (req.user?.role !== "Buyer") {
    return res.status(403).json({
      success: false,
      message: "Only buyers can use product comparison",
    });
  }

  next();
});

router.get("/", controller.getComparison);
router.post("/:productId", controller.addToComparison);
router.delete("/:productId", controller.removeFromComparison);
router.delete("/", controller.clearComparison);

export default router;