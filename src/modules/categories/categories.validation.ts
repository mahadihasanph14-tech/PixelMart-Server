import type { Request, Response, NextFunction } from "express";

export interface CategoryInput {
  name: string;
  description?: string;
  image?: string;
  isActive?: boolean;
}

export function validateCategoryInput(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const body = req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      message: "Request body is required",
    });
  }

  const { name, description, image, isActive } = body as CategoryInput;

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({
      success: false,
      message: "Category name is required",
    });
  }

  if (name.trim().length < 2 || name.trim().length > 60) {
    return res.status(400).json({
      success: false,
      message: "Category name must be between 2 and 60 characters",
    });
  }

  if (
    description !== undefined &&
    (typeof description !== "string" || description.length > 500)
  ) {
    return res.status(400).json({
      success: false,
      message: "Description must be a string with maximum 500 characters",
    });
  }

  if (
    image !== undefined &&
    (typeof image !== "string" || image.length > 2000)
  ) {
    return res.status(400).json({
      success: false,
      message: "Image must be a valid string",
    });
  }

  if (isActive !== undefined && typeof isActive !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "isActive must be true or false",
    });
  }

  req.body = {
    name: name.trim(),
    description: description?.trim() || "",
    image: image?.trim() || "",
    ...(isActive !== undefined ? { isActive } : {}),
  };

  next();
}