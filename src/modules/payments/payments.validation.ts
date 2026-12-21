import type { ShippingAddress } from "../orders/orders.model";

export interface CheckoutPaymentInput {
  shippingAddress: ShippingAddress;
  couponCode?: string;
}

export function validateCheckoutPayment(data: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      valid: false,
      errors: ["Invalid checkout data"],
    };
  }

  const input = data as Record<string, unknown>;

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
    input.couponCode !== undefined &&
    (typeof input.couponCode !== "string" ||
      input.couponCode.length > 30)
  ) {
    errors.push("Invalid coupon code");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}