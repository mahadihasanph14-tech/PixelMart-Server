import type { ShippingAddress } from "./orders.model";

export interface CreateOrderInput {
  items: {
    productId: string;
    quantity: number;
  }[];

  shippingAddress: ShippingAddress;

  paymentMethod: string;
}

export function validateCreateOrder(data: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      valid: false,
      errors: ["Invalid order data"],
    };
  }

  const input = data as Record<string, unknown>;

  if (!Array.isArray(input.items) || input.items.length === 0) {
    errors.push("At least one product is required");
  } else {
    for (const item of input.items) {
      if (!item || typeof item !== "object") {
        errors.push("Invalid order item");
        continue;
      }

      const product = item as Record<string, unknown>;

      if (
        typeof product.productId !== "string" ||
        !product.productId.trim()
      ) {
        errors.push("Invalid product ID");
      }

      if (
        !Number.isInteger(product.quantity) ||
        Number(product.quantity) <= 0
      ) {
        errors.push("Product quantity must be greater than zero");
      }
    }
  }

  if (
    !input.shippingAddress ||
    typeof input.shippingAddress !== "object" ||
    Array.isArray(input.shippingAddress)
  ) {
    errors.push("Shipping address is required");
  } else {
    const address = input.shippingAddress as Record<string, unknown>;

    const requiredFields = [
      "fullName",
      "phone",
      "address",
      "city",
      "postalCode",
      "country",
    ];

    for (const field of requiredFields) {
      if (
        typeof address[field] !== "string" ||
        !String(address[field]).trim()
      ) {
        errors.push(`${field} is required`);
      }
    }
  }

  if (
    typeof input.paymentMethod !== "string" ||
    !input.paymentMethod.trim()
  ) {
    errors.push("Payment method is required");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateOrderStatus(
  status: unknown
): status is "Processing" | "Shipped" | "Delivered" | "Cancelled" {
  return [
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
  ].includes(String(status));
}