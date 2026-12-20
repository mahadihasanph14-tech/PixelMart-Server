import { Request, Response, NextFunction } from "express";
import * as sellerApplicationService from "./seller-applications.service";

export async function createApplication(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = (req as any).user;

    const application =
      await sellerApplicationService.createApplication(
        user.id,
        req.body
      );

    return res.status(201).json({
      success: true,
      message: "Seller application submitted successfully",
      application,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyApplication(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = (req as any).user;

    const applications =
      await sellerApplicationService.getMyApplication(user.id);

    return res.status(200).json({
      success: true,
      applications,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAllApplications(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const applications =
      await sellerApplicationService.getAllApplications();

    return res.status(200).json({
      success: true,
      applications,
      total: applications.length,
    });
  } catch (error) {
    next(error);
  }
}

export async function reviewApplication(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = (req as any).user;
    const { status, adminNote } = req.body;

    const application =
      await sellerApplicationService.reviewApplication(
        String(req.params.id),
        user.id,
        status,
        adminNote
      );

    return res.status(200).json({
      success: true,
      message: `Application ${status.toLowerCase()} successfully`,
      application,
    });
  } catch (error) {
    next(error);
  }
}