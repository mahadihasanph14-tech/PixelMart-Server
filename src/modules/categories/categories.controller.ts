import type { Request, Response, NextFunction } from "express";
import * as categoryService from "./categories.service";

function handleError(
  error: unknown,
  res: Response,
  next: NextFunction
) {
  const err = error as {
    message?: string;
    statusCode?: number;
  };

  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message || "Request failed",
    });
  }

  return next(error);
}

// Public: Get active categories
export async function getActiveCategoriesController(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const categories = await categoryService.getActiveCategories();

    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Admin: Get all categories
export async function getAllCategoriesController(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const categories = await categoryService.getAllCategories();

    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Admin: Create category
export async function createCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const category = await categoryService.createCategory(req.body);

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Admin: Update category
export async function updateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const categoryId = String(req.params.id);

const category = await categoryService.updateCategory(
  categoryId,
  req.body
);

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Admin: Delete category
export async function deleteCategoryController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
   const categoryId = String(req.params.id);

const result = await categoryService.deleteCategory(categoryId);

    return res.status(200).json(result);
  } catch (error) {
    return handleError(error, res, next);
  }
}