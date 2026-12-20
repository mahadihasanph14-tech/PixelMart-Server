import { Request, Response } from "express";
import * as comparisonService from "./comparison.service";

function getProductId(req: Request): string {
  const productId = req.params.productId;

  return Array.isArray(productId) ? productId[0] : productId;
}

function sendError(res: Response, error: unknown) {
  const err = error as {
    message?: string;
    statusCode?: number;
  };

  return res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || "Something went wrong",
  });
}

export async function getComparison(
  req: Request,
  res: Response
) {
  try {
    const result = await comparisonService.getComparison(
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function addToComparison(
  req: Request,
  res: Response
) {
  try {
    const result = await comparisonService.addToComparison(
      req.user!.id,
      getProductId(req)
    );

    return res.status(200).json({
      success: true,
      message: "Product added to comparison",
      data: result,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function removeFromComparison(
  req: Request,
  res: Response
) {
  try {
    const result = await comparisonService.removeFromComparison(
      req.user!.id,
      getProductId(req)
    );

    return res.status(200).json({
      success: true,
      message: "Product removed from comparison",
      data: result,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function clearComparison(
  req: Request,
  res: Response
) {
  try {
    await comparisonService.clearComparison(req.user!.id);

    return res.status(200).json({
      success: true,
      message: "Comparison cleared successfully",
    });
  } catch (error) {
    return sendError(res, error);
  }
}