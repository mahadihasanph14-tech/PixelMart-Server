import type { Request, Response, NextFunction } from "express";
import * as orderService from "./orders.service";
import {
  validateCreateOrder,
  validateOrderStatus,
} from "./orders.validation";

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

function requireRole(
  req: Request,
  res: Response,
  role: "Buyer" | "Seller" | "Admin"
) {
  const user = getUser(req, res);

  if (!user) return null;

  if (user.role !== role) {
    res.status(403).json({
      success: false,
      message: "You are not authorized",
    });

    return null;
  }

  return user;
}

function getOrderId(req: Request) {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw Object.assign(new Error("Invalid order ID"), {
      statusCode: 400,
    });
  }

  return id;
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

export async function createOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Buyer");
    if (!user) return;

    const validation = validateCreateOrder(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: "Order validation failed",
        errors: validation.errors,
      });
    }

    const order = await orderService.createOrder(
      req.body,
      user.id,
      user.email || ""
    );

    return res.status(201).json({
      success: true,
      message: "Order created successfully. Payment is pending.",
      order,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getBuyerOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Buyer");
    if (!user) return;

    const orders = await orderService.getBuyerOrders(user.id);

    return res.json({
      success: true,
      orders,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getSellerOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Seller");
    if (!user) return;

    const orders = await orderService.getSellerOrders(user.id);

    return res.json({
      success: true,
      orders,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getAllOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Admin");
    if (!user) return;

    const orders = await orderService.getAllOrders();

    return res.json({
      success: true,
      orders,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getOrderById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getUser(req, res);
    if (!user) return;

    const order = await orderService.getOrderById(getOrderId(req));

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (user.role === "Seller") {
      const sellerItems = order.items.filter(
        (item) => item.sellerId === user.id
      );

      if (sellerItems.length === 0) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this order",
        });
      }

      return res.json({
        success: true,
        order: {
          ...order,
          items: sellerItems,
        },
      });
    }

    const isAllowed =
      user.role === "Admin" ||
      (user.role === "Buyer" && order.buyerId === user.id);

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this order",
      });
    }

    return res.json({
      success: true,
      order,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function cancelBuyerOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = requireRole(req, res, "Buyer");
    if (!user) return;

    const order = await orderService.cancelBuyerOrder(
      getOrderId(req),
      user.id
    );

    return res.json({
      success: true,
      message: "Order cancelled successfully",
      order,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function updateOrderStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getUser(req, res);
    if (!user) return;

    if (!["Seller", "Admin"].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized",
      });
    }

    const { status } = req.body;

    if (!validateOrderStatus(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
      });
    }

    const order = await orderService.updateOrderStatus(
      getOrderId(req),
      status,
      user.role === "Seller" ? user.id : undefined
    );

    if (user.role === "Seller" && order) {
      return res.json({
        success: true,
        message: `Order status updated to ${status}`,
        order: {
          ...order,
          items: order.items.filter(
            (item) => item.sellerId === user.id
          ),
        },
      });
    }

    return res.json({
      success: true,
      message: `Order status updated to ${status}`,
      order,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}