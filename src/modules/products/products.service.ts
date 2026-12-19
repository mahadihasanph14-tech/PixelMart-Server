import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import {
  Product,
  PRODUCT_COLLECTION,
} from "./products.model";
import { ProductInput } from "./products.validation";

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

// Create Product
export async function createProduct(
  data: ProductInput,
  sellerId: string,
  sellerName?: string
) {
  const now = new Date();

  const product: Product = {
    name: data.name.trim(),
    description: data.description.trim(),
    category: data.category.trim(),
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

  const result = await getCollection().insertOne(product);

  return {
    ...product,
    _id: result.insertedId,
  };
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
    updateData.category = data.category.trim();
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
  const result = await getCollection().updateOne(
    { _id: validateId(id) },
    {
      $set: {
        status,
        updatedAt: new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    throw Object.assign(new Error("Product not found"), {
      statusCode: 404,
    });
  }

  return getProductById(id);
}