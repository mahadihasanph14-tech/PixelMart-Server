import { Request, Response } from "express";
import * as usersService from "./users.service";

export const getMyProfile = async (req: Request, res: Response) => {
  try {
    const user = await usersService.getMyProfile(req.user!.id);

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to get profile",
    });
  }
};

export const updateMyProfile = async (req: Request, res: Response) => {
  try {
    const user = await usersService.updateMyProfile(req.user!.id, req.body);

    res.json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Failed to update profile",
    });
  }
};

export const uploadProfileImage = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a JPG, PNG, or WEBP image (maximum 5MB).",
      });
    }

    const apiKey = process.env.IMGBB_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: "Image upload configuration is missing.",
      });
    }

    const body = new FormData();
    body.append("image", req.file.buffer.toString("base64"));

    const response = await fetch(
      `https://api.imgbb.com/1/upload?key=${apiKey}`,
      {
        method: "POST",
        body,
      },
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      return res.status(502).json({
        success: false,
        message: "Image upload failed. Please try again.",
      });
    }

    const imageUrl = result.data.display_url || result.data.url;

    const user = await usersService.updateMyProfile(req.user!.id, {
      image: imageUrl,
    });

    return res.json({
      success: true,
      message: "Profile image uploaded successfully",
      image: imageUrl,
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Image upload failed",
    });
  }
};

export const getPublicSellerProfile = async (req: Request, res: Response) => {
  try {
    const sellerId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const seller = await usersService.getPublicSellerProfile(sellerId);

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "Seller not found",
      });
    }

    res.json({
      success: true,
      seller,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to get seller",
    });
  }
};

export const getFeaturedSellers = async (_req: Request, res: Response) => {
  try {
    const sellers = await usersService.getFeaturedSellers();

    res.json({
      success: true,
      sellers,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to get sellers",
    });
  }
};
