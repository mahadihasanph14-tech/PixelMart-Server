import type { Request, Response } from "express";
import * as wishlistService from "./wishlist.service";

// GET /api/wishlist
export async function getWishlist(req: Request, res: Response) {
  try {
    const userId = req.user!.id;

    const products = await wishlistService.getWishlist(userId);

    return res.status(200).json({
      success: true,
      products,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to get wishlist",
    });
  }
}

// POST /api/wishlist/:productId
export async function addToWishlist(req: Request, res: Response) {
  try {
    const userId = req.user!.id;
    const productId = String(req.params.productId);

    const products = await wishlistService.addToWishlist(
      userId,
      productId
    );

    return res.status(200).json({
      success: true,
      message: "Product added to wishlist",
      products,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to add product",
    });
  }
}

// DELETE /api/wishlist/:productId
export async function removeFromWishlist(
  req: Request,
  res: Response
) {
  try {
    const userId = req.user!.id;
    const productId = String(req.params.productId);

    const products = await wishlistService.removeFromWishlist(
      userId,
      productId
    );

    return res.status(200).json({
      success: true,
      message: "Product removed from wishlist",
      products,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to remove product",
    });
  }
}

// DELETE /api/wishlist
export async function clearWishlist(req: Request, res: Response) {
  try {
    await wishlistService.clearWishlist(req.user!.id);

    return res.status(200).json({
      success: true,
      message: "Wishlist cleared successfully",
    });
  } catch (error) {
    const err = error as Error;

    return res.status(500).json({
      success: false,
      message: err.message || "Failed to clear wishlist",
    });
  }
}