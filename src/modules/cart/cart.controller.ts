import type { Request, Response, NextFunction } from "express";
import * as cartService from "./cart.service";

import {
  validateAddToCart,
  validateCartQuantity,
  validateCheckout,
} from "./cart.validation";

function getBuyer(req: Request, res: Response) {
  const user = req.user;

  if (!user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });

    return null;
  }

  if (user.role !== "Buyer") {
    res.status(403).json({
      success: false,
      message: "Only buyers can access the cart",
    });

    return null;
  }

  return user;
}

function getProductId(req: Request) {
  const id = req.params.productId;

  if (typeof id !== "string") {
    throw Object.assign(new Error("Invalid product ID"), {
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

// Get Cart
export async function getCart(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getBuyer(req, res);
    if (!user) return;

    const cart = await cartService.getCart(user.id);

    return res.json({
      success: true,
      cart,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Add to Cart
export async function addToCart(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getBuyer(req, res);
    if (!user) return;

    const validation = validateAddToCart(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: "Cart validation failed",
        errors: validation.errors,
      });
    }

    const cart = await cartService.addToCart(
      user.id,
      req.body.productId,
      req.body.quantity
    );

    return res.status(200).json({
      success: true,
      message: "Product added to cart",
      cart,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Update Quantity
export async function updateCartQuantity(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getBuyer(req, res);
    if (!user) return;

    const { quantity } = req.body;

    if (!validateCartQuantity(quantity)) {
      return res.status(400).json({
        success: false,
        message: "Invalid quantity",
      });
    }

    const cart = await cartService.updateCartQuantity(
      user.id,
      getProductId(req),
      quantity
    );

    return res.json({
      success: true,
      message: "Cart quantity updated",
      cart,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Remove from Cart
export async function removeFromCart(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getBuyer(req, res);
    if (!user) return;

    const cart = await cartService.removeFromCart(
      user.id,
      getProductId(req)
    );

    return res.json({
      success: true,
      message: "Product removed from cart",
      cart,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Clear Cart
export async function clearCart(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getBuyer(req, res);
    if (!user) return;

    await cartService.clearCart(user.id);

    return res.json({
      success: true,
      message: "Cart cleared successfully",
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// Checkout
export async function checkout(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = getBuyer(req, res);
    if (!user) return;

    const validation = validateCheckout(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: "Checkout validation failed",
        errors: validation.errors,
      });
    }

    const order = await cartService.checkout(
      user.id,
      user.email || "",
      req.body.shippingAddress,
      req.body.paymentMethod
    );

    return res.status(201).json({
      success: true,
      message: "Checkout successful. Payment is pending.",
      order,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}