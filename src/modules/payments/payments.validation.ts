import { ObjectId } from "mongodb";

export function validateCheckoutPayment(data: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      valid: false,
      errors: ["Invalid payment data"],
    };
  }

  const input = data as Record<string, unknown>;

  if (
    typeof input.orderId !== "string" ||
    !ObjectId.isValid(input.orderId)
  ) {
    errors.push("Valid order ID is required");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}