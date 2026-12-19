import { Request, Response, NextFunction } from "express";
import {
  validateProductInput,
  validateProductUpdate,
  validateProductStatus,
} from "./products.validation";
import * as productService from "./products.service";

function getUser(req: Request, res: Response) {
  const user = req.user;

  if (!user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });

    return null;
  }

  return user;
}

function requireRole(
  req: Request,
  res: Response,
  role: "Seller" | "Admin"
) {
  const user = getUser(req, res);

  if (!user) return null;

  if (user.role !== role) {
    res.status(403).json({
      success: false,
      message: "You are not authorized to perform this action",
    });

    return null;
  }

  return user;
}

function getProductId(req: Request) {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  return id;
}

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

// Create Product - Seller
export async function createProduct(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Seller");
    if (!user) return;

    const validation = validateProductInput(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: "Product validation failed",
        errors: validation.errors,
      });
    }

    const product = await productService.createProduct(
      req.body,
      user.id,
      ""
    );

    return res.status(201).json({
      success: true,
      message: "Product submitted for admin approval",
      product,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Get Seller Products
export async function getSellerProducts(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Seller");
    if (!user) return;

    const products = await productService.getSellerProducts(
      user.id
    );

    return res.json({
      success: true,
      products,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Get All Products - Admin
export async function getAllProducts(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Admin");
    if (!user) return;

    const products = await productService.getAllProducts();

    return res.json({
      success: true,
      products,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Update Product - Seller
export async function updateProduct(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Seller");
    if (!user) return;

    const validation = validateProductUpdate(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: "Product validation failed",
        errors: validation.errors,
      });
    }

    const product = await productService.updateProduct(
      getProductId(req),
      user.id,
      req.body
    );

    return res.json({
      success: true,
      message: "Product updated successfully. Admin approval required.",
      product,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Delete Product - Seller
export async function deleteProduct(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Seller");
    if (!user) return;

    await productService.deleteProduct(
      getProductId(req),
      user.id
    );

    return res.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Approve / Reject Product - Admin
export async function updateProductStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Admin");
    if (!user) return;

    const { status } = req.body;

    if (!validateProductStatus(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product status",
      });
    }

    const product = await productService.updateProductStatus(
      getProductId(req),
      status
    );

    return res.json({
      success: true,
      message: `Product status updated to ${status}`,
      product,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}