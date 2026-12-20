import { Request, Response, NextFunction } from "express";
import * as adminPaymentsService from "./admin-payments.service";

export async function getAllPaymentsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await adminPaymentsService.getAllPayments({
      search: String(req.query.search || ""),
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

export async function getPaymentByIdController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const payment = await adminPaymentsService.getPaymentById(
      String(req.params.id)
    );

    res.status(200).json({
      success: true,
      payment,
    });
  } catch (error) {
    next(error);
  }
}