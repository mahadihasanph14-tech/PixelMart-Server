export function validateAddToCart(data: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { valid: false, errors: ["Invalid cart data"] };
  }

  const input = data as Record<string, unknown>;

  if (
    typeof input.productId !== "string" ||
    !input.productId.trim()
  ) {
    errors.push("Product ID is required");
  }

  if (
    !Number.isInteger(input.quantity) ||
    Number(input.quantity) <= 0
  ) {
    errors.push("Quantity must be a positive integer");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateCartQuantity(quantity: unknown): boolean {
  return (
    Number.isInteger(quantity) &&
    Number(quantity) > 0
  );
}

export function validateCheckout(data: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { valid: false, errors: ["Invalid checkout data"] };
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

    const fields = [
      "fullName",
      "phone",
      "address",
      "city",
      "postalCode",
      "country",
    ];

    for (const field of fields) {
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