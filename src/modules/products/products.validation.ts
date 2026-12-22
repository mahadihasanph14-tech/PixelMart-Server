export interface ProductInput {
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  image?: string;
  tags?: string[];
}

const allowedFields = [
  "name",
  "description",
  "category",
  "price",
  "stock",
  "image",
  "tags",
];

export function validateProductInput(data: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { valid: false, errors: ["Invalid product data"] };
  }

  const input = data as Record<string, unknown>;

  const invalidFields = Object.keys(input).filter(
    (field) => !allowedFields.includes(field)
  );

  if (invalidFields.length > 0) {
    errors.push(`Invalid fields: ${invalidFields.join(", ")}`);
  }

  if (typeof input.name !== "string" || !input.name.trim()) {
    errors.push("Product name is required");
  }

  if (
    typeof input.description !== "string" ||
    !input.description.trim()
  ) {
    errors.push("Product description is required");
  }

  if (
    typeof input.category !== "string" ||
    !input.category.trim()
  ) {
    errors.push("Product category is required");
  }

  const price = Number(input.price);

  if (!Number.isFinite(price) || price <= 0) {
    errors.push("Price must be greater than zero");
  }

  const stock = Number(input.stock);

  if (!Number.isInteger(stock) || stock < 0) {
    errors.push("Stock must be a valid non-negative number");
  }

  if (input.image !== undefined) {
    if (typeof input.image !== "string") {
      errors.push("Image must be a string");
    } else if (input.image.trim()) {
      try {
        const url = new URL(input.image);

        if (!["http:", "https:"].includes(url.protocol)) {
          errors.push("Image must use HTTP or HTTPS");
        }
      } catch {
        errors.push("Invalid image URL");
      }
    }
  }

  if (
    input.tags !== undefined &&
    (!Array.isArray(input.tags) ||
      !input.tags.every(
        (tag) => typeof tag === "string" && tag.trim().length > 0
      ))
  ) {
    errors.push("Tags must be an array of valid strings");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateProductUpdate(data: unknown): {
  valid: boolean;
  errors: string[];
} {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { valid: false, errors: ["Invalid update data"] };
  }

  const input = data as Record<string, unknown>;
  const errors: string[] = [];

  const keys = Object.keys(input);

  if (keys.length === 0) {
    errors.push("At least one product field is required");
  }

  const invalidFields = keys.filter(
    (field) => !allowedFields.includes(field)
  );

  if (invalidFields.length > 0) {
    errors.push(`Invalid fields: ${invalidFields.join(", ")}`);
  }

  if (
    "name" in input &&
    (typeof input.name !== "string" || !input.name.trim())
  ) {
    errors.push("Product name is invalid");
  }

  if (
    "description" in input &&
    (typeof input.description !== "string" ||
      !input.description.trim())
  ) {
    errors.push("Product description is invalid");
  }

  if (
    "category" in input &&
    (typeof input.category !== "string" ||
      !input.category.trim())
  ) {
    errors.push("Product category is invalid");
  }

  if ("price" in input) {
    const price = Number(input.price);

    if (!Number.isFinite(price) || price <= 0) {
      errors.push("Price must be greater than zero");
    }
  }

  if ("stock" in input) {
    const stock = Number(input.stock);

    if (!Number.isInteger(stock) || stock < 0) {
      errors.push("Stock must be a valid non-negative number");
    }
  }

  if ("image" in input) {
    if (typeof input.image !== "string") {
      errors.push("Image must be a string");
    } else if (input.image.trim()) {
      try {
        const url = new URL(input.image);

        if (!["http:", "https:"].includes(url.protocol)) {
          errors.push("Image must use HTTP or HTTPS");
        }
      } catch {
        errors.push("Invalid image URL");
      }
    }
  }

  if (
    "tags" in input &&
    (!Array.isArray(input.tags) ||
      !input.tags.every(
        (tag) => typeof tag === "string" && tag.trim().length > 0
      ))
  ) {
    errors.push("Tags must be an array of valid strings");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateProductStatus(
  status: unknown
): status is "Pending" | "Approved" | "Rejected" {
  return ["Pending", "Approved", "Rejected"].includes(
    String(status)
  );
}