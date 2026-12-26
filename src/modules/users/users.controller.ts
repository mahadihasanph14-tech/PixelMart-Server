import type { Request, Response } from "express";
import * as usersService from "./users.service";

export async function getMyProfile(req: Request, res: Response) {
  try {
    const user = await usersService.getMyProfile(req.user!.id);

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to get profile",
    });
  }
}

export async function updateMyProfile(req: Request, res: Response) {
  try {
    const user = await usersService.updateMyProfile(
      req.user!.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to update profile",
    });
  }
}

export async function getPublicSellerProfile(
  req: Request,
  res: Response
) {
  try {
    const sellerId = String(req.params.id);

    const result = await usersService.getPublicSellerProfile(sellerId);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };

    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to get seller profile",
    });
  }
}
export async function getFeaturedSellers(req: Request, res: Response) {
  try {
    const sellers = await usersService.getFeaturedSellers(6);

    return res.status(200).json({
      success: true,
      sellers,
      total: sellers.length,
    });
  } catch (error) {
    const err = error as Error;

    return res.status(500).json({
      success: false,
      message: err.message || "Failed to get featured sellers",
    });
  }
}