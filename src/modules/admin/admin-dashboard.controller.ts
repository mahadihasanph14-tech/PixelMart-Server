import { Request, Response, NextFunction } from "express";
import * as adminDashboardService from "./admin-dashboard.service";

export async function getAdminDashboard(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = (req as any).user;

    if (!user || user.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access required",
      });
    }

    const dashboard =
      await adminDashboardService.getAdminDashboardStats();

    return res.status(200).json({
      success: true,
      dashboard,
    });
  } catch (error) {
    next(error);
  }
}