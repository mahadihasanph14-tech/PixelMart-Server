import { Request, Response, NextFunction } from "express";
import * as adminProductsService from "./admin-products.service";

export async function getAllProductsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await adminProductsService.getAllProducts({
      search: String(req.query.search || ""),
      status: String(req.query.status || "All"),
      category: String(req.query.category || "All"),
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 10,
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProductStatusController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const productId = String(req.params.id);

    const result = await adminProductsService.updateProductStatus(
      productId,
      req.body.status
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteProductController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const productId = String(req.params.id);

    const result = await adminProductsService.deleteProduct(productId);

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}