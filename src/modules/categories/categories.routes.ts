import { Router, type Request, type Response, type NextFunction } from "express";

import { verifyToken } from "../../middleware/verify-token";

import {
  getActiveCategoriesController,
  getAllCategoriesController,
  createCategoryController,
  updateCategoryController,
  deleteCategoryController,
} from "./categories.controller";

import { validateCategoryInput } from "./categories.validation";

const router = Router();

// Public: Active categories
router.get("/", getActiveCategoriesController);

// Admin-only middleware
function adminOnly(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (req.user?.role !== "Admin") {
    return res.status(403).json({
      success: false,
      message: "Admin access required",
    });
  }

  next();
}

// Admin routes
router.use(verifyToken);
router.use(adminOnly);

router.get("/admin/all", getAllCategoriesController);

router.post(
  "/",
  validateCategoryInput,
  createCategoryController
);

router.patch(
  "/:id",
  validateCategoryInput,
  updateCategoryController
);

router.delete("/:id", deleteCategoryController);

export default router;