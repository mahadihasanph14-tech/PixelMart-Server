import { Request, Response, NextFunction } from "express";
import * as adminOrdersService from "./admin-orders.service";

export async function getAllOrdersController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await adminOrdersService.getAllOrders({
      search: String(req.query.search || ""),
      status: String(req.query.status || "All"),
      paymentStatus: String(req.query.paymentStatus || "All"),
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

export async function getOrderByIdController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const order = await adminOrdersService.getOrderById(
      String(req.params.id)
    );

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateOrderStatusController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await adminOrdersService.updateOrderStatus(
      String(req.params.id),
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