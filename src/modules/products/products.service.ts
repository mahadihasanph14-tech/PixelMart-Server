import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

import {
  Product,
  PRODUCT_COLLECTION,
} from "./products.model";

import type { ProductInput } from "./products.validation";
import { safeCreateNotificationOnce } from "../notifications/notifications.service";

interface CategoryRecord {
  name: string;
  isActive: boolean;
}

function getCollection() {
  return getDb().collection<Product>(PRODUCT_COLLECTION);
}

function validateId(id: string) {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Generate a unique product slug.
function generateSlug(name: string, id: ObjectId) {
  const baseSlug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `${baseSlug || "product"}-${id.toHexString().slice(-8)}`;
}

// Check whether category exists and is active.
async function getActiveCategoryName(categoryName: string) {
  const name = categoryName.trim();

  if (!name) {
    throw Object.assign(new Error("Product category is required"), {
      statusCode: 400,
    });
  }

  const category = await getDb()
    .collection<CategoryRecord>("categories")
    .findOne({
      name: {
        $regex: `^${escapeRegex(name)}$`,
        $options: "i",
      },
      isActive: true,
    });

  if (!category) {
    throw Object.assign(
      new Error("Selected category does not exist or is inactive"),
      { statusCode: 400 }
    );
  }

  return category.name;
}

// Create Product
export async function createProduct(
  data: ProductInput,
  sellerId: string,
  sellerName?: string
) {
  const activeCategoryName = await getActiveCategoryName(
    data.category
  );

  const now = new Date();
  const productId = new ObjectId();

  const product: Product = {
    _id: productId,
    name: data.name.trim(),
    slug: generateSlug(data.name, productId),
    description: data.description.trim(),
    category: activeCategoryName,
    price: Number(data.price),
    stock: Number(data.stock),
    image: data.image?.trim() || "",
    sellerId,
    sellerName: sellerName || "",
    status: "Pending",
    totalSales: 0,
    tags: (data.tags || []).map((tag) => tag.trim()),
    createdAt: now,
    updatedAt: now,
  };

  await getCollection().insertOne(product);

  return product;
}

// Get Seller Products
export async function getSellerProducts(sellerId: string) {
  return getCollection()
    .find({ sellerId })
    .sort({ createdAt: -1 })
    .toArray();
}

// Get All Products - Admin
export async function getAllProducts() {
  return getCollection()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}

// Get Single Product
export async function getProductById(id: string) {
  return getCollection().findOne({
    _id: validateId(id),
  });
}

// Update Product - Seller
export async function updateProduct(
  id: string,
  sellerId: string,
  data: Partial<ProductInput>
) {
  const productId = validateId(id);

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (data.name !== undefined) {
    updateData.name = data.name.trim();
  }

  if (data.description !== undefined) {
    updateData.description = data.description.trim();
  }

  if (data.category !== undefined) {
    updateData.category = await getActiveCategoryName(
      data.category
    );
  }

  if (data.price !== undefined) {
    updateData.price = Number(data.price);
  }

  if (data.stock !== undefined) {
    updateData.stock = Number(data.stock);
  }

  if (data.image !== undefined) {
    updateData.image = data.image.trim();
  }

  if (data.tags !== undefined) {
    updateData.tags = data.tags.map((tag) => tag.trim());
  }

  // Edited products must be approved again by Admin.
  updateData.status = "Pending";

  const result = await getCollection().updateOne(
    {
      _id: productId,
      sellerId,
    },
    {
      $set: updateData,
    }
  );

  if (result.matchedCount === 0) {
    throw Object.assign(
      new Error("Product not found or access denied"),
      { statusCode: 404 }
    );
  }

  return getProductById(id);
}

// Delete Product - Seller
export async function deleteProduct(
  id: string,
  sellerId: string
) {
  const result = await getCollection().deleteOne({
    _id: validateId(id),
    sellerId,
  });

  if (result.deletedCount === 0) {
    throw Object.assign(
      new Error("Product not found or access denied"),
      { statusCode: 404 }
    );
  }

  return true;
}

// Admin: Approve / Reject Product
export async function updateProductStatus(
  id: string,
  status: "Pending" | "Approved" | "Rejected"
) {
  const productId = validateId(id);
  const now = new Date();

  const existingProduct = await getCollection().findOne({
    _id: productId,
  });

  if (!existingProduct) {
    throw Object.assign(new Error("Product not found"), {
      statusCode: 404,
    });
  }

  const result = await getCollection().updateOne(
    { _id: productId },
    {
      $set: {
        status,
        updatedAt: now,
      },
    }
  );

  if (result.matchedCount === 0) {
    throw Object.assign(new Error("Product not found"), {
      statusCode: 404,
    });
  }

  // Notify seller only when approval status actually changes.
  if (
    existingProduct.status !== status &&
    (status === "Approved" || status === "Rejected")
  ) {
    await safeCreateNotificationOnce(
      {
        userId: existingProduct.sellerId,
        title:
          status === "Approved"
            ? "Product approved"
            : "Product rejected",
        message:
          status === "Approved"
            ? `Your product "${existingProduct.name}" has been approved and is now available in the marketplace.`
            : `Your product "${existingProduct.name}" has been rejected by Admin.`,
        type: "Product",
        link: "/dashboard/seller/products",
      },
      `product:${productId.toString()}:${status}:${now.getTime()}:${existingProduct.sellerId}`
    );
  }

  return getProductById(id);
}