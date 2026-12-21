import type { Request, Response, NextFunction } from "express";
import * as paymentService from "./payments.service";
import { validateCheckoutPayment } from "./payments.validation";

function getUser(req: Request, res: Response) {
  const user = req.user;

  if (!user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });

    return null;
  }

  return user;
}

function handleError(
  error: unknown,
  res: Response,
  next: NextFunction
) {
  const err = error as {
    message?: string;
    statusCode?: number;
  };

  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message || "Request failed",
    });
  }

  return next(error);
}

// Create Stripe Checkout Session
export async function createCheckoutSession(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getUser(req, res);

    if (!user) return;

    if (user.role !== "Buyer") {
      return res.status(403).json({
        success: false,
        message: "Only buyers can make payments",
      });
    }

    const validation = validateCheckoutPayment(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        errors: validation.errors,
      });
    }

    const result = await paymentService.createCheckoutSession(
      user.id,
      user.email || "",
      req.body.shippingAddress,
      req.body.couponCode
    );

    return res.status(200).json({
      success: true,
      message: "Stripe checkout session created successfully",
      ...result,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Buyer Payment History
export async function getBuyerPayments(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getUser(req, res);

    if (!user) return;

    if (user.role !== "Buyer") {
      return res.status(403).json({
        success: false,
        message: "Only buyers can access payment history",
      });
    }

    const payments = await paymentService.getBuyerPayments(user.id);

    return res.status(200).json({
      success: true,
      payments,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Admin Payment History
export async function getAllPayments(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getUser(req, res);

    if (!user) return;

    if (user.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access required",
      });
    }

    const payments = await paymentService.getAllPayments();

    return res.status(200).json({
      success: true,
      payments,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Buyer Payment Verification
export async function verifyCheckoutSessionController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getUser(req, res);

    if (!user) return;

    if (user.role !== "Buyer") {
      return res.status(403).json({
        success: false,
        message: "Only buyers can verify payments",
      });
    }

    const sessionId = String(req.query.session_id || "");

    const result = await paymentService.verifyCheckoutSession(
      sessionId,
      user.id
    );

    return res.status(200).json(result);
  } catch (error) {
    return handleError(error, res, next);
  }
}