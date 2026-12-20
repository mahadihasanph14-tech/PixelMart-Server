import { Request, Response, NextFunction } from "express";
import * as adminUsersService from "./admin-users.service";

export async function getAllUsersController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await adminUsersService.getAllUsers({
      search: String(req.query.search || ""),
      role: String(req.query.role || "All"),
      status: String(req.query.status || "All"),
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

export async function updateUserStatusController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = (req as any).user;
    const userId = String(req.params.id);

    const result = await adminUsersService.updateUserStatus(
      userId,
      req.body.status,
      user.id
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}