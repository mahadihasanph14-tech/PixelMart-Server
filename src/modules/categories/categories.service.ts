import { getDb } from "../../config/db";
import {
  Category,
  CATEGORY_COLLECTION,
} from "./categories.model";
import { PRODUCT_COLLECTION } from "../products/products.model";
import { ObjectId } from "mongodb";

function getCategoryCollection() {
  return getDb().collection<Category>(CATEGORY_COLLECTION);
}

function getProductCollection() {
  return getDb().collection(PRODUCT_COLLECTION);
}

function createSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function createError(message: string, statusCode: number) {
  const error = new Error(message) as Error & {
    statusCode: number;
  };

  error.statusCode = statusCode;
  return error;
}

// Public: Get active categories
export async function getActiveCategories() {
  return getCategoryCollection()
    .find({ isActive: true })
    .sort({ name: 1 })
    .toArray();
}

// Admin: Get all categories with product counts
export async function getAllCategories() {
  const categories = await getCategoryCollection()
    .aggregate([
      {
        $lookup: {
          from: PRODUCT_COLLECTION,
          let: { categoryName: "$name" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$category", "$$categoryName"],
                },
              },
            },
            { $count: "count" },
          ],
          as: "productStats",
        },
      },
      {
        $addFields: {
          productCount: {
            $ifNull: [
              { $arrayElemAt: ["$productStats.count", 0] },
              0,
            ],
          },
        },
      },
      { $project: { productStats: 0 } },
      { $sort: { name: 1 } },
    ])
    .toArray();

  return categories;
}

// Admin: Create category
export async function createCategory(input: {
  name: string;
  description?: string;
  image?: string;
  isActive?: boolean;
}) {
  const name = input.name.trim();
  const slug = createSlug(name);

  if (!slug) {
    throw createError("Invalid category name", 400);
  }

  const collection = getCategoryCollection();

  const existing = await collection.findOne({
    $or: [
      { name: { $regex: `^${escapeRegex(name)}$`, $options: "i" } },
      { slug },
    ],
  });

  if (existing) {
    throw createError("Category already exists", 409);
  }

  const now = new Date();

  const category: Category = {
    name,
    slug,
    description: input.description || "",
    image: input.image || "",
    isActive: input.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection.insertOne(category);

  return {
    ...category,
    _id: result.insertedId,
  };
}

// Admin: Update category
export async function updateCategory(
  id: string,
  input: {
    name?: string;
    description?: string;
    image?: string;
    isActive?: boolean;
  }
) {
  if (!ObjectId.isValid(id)) {
    throw createError("Invalid category ID", 400);
  }

  const collection = getCategoryCollection();
  const category = await collection.findOne({
    _id: new ObjectId(id),
  });

  if (!category) {
    throw createError("Category not found", 404);
  }

  const update: Partial<Category> = {
    updatedAt: new Date(),
  };

  if (input.name !== undefined) {
    const newName = input.name.trim();
    const newSlug = createSlug(newName);

    if (!newSlug) {
      throw createError("Invalid category name", 400);
    }

    const duplicate = await collection.findOne({
      _id: { $ne: category._id },
      $or: [
        { name: { $regex: `^${escapeRegex(newName)}$`, $options: "i" } },
        { slug: newSlug },
      ],
    });

    if (duplicate) {
      throw createError("Category name already exists", 409);
    }

    update.name = newName;
    update.slug = newSlug;

    // Keep existing products connected to the renamed category.
    if (newName !== category.name) {
      await getProductCollection().updateMany(
        { category: category.name },
        {
          $set: {
            category: newName,
            updatedAt: new Date(),
          },
        }
      );
    }
  }

  if (input.description !== undefined) {
    update.description = input.description;
  }

  if (input.image !== undefined) {
    update.image = input.image;
  }

  if (input.isActive !== undefined) {
    update.isActive = input.isActive;
  }

  await collection.updateOne(
    { _id: category._id },
    { $set: update }
  );

  return collection.findOne({ _id: category._id });
}

// Admin: Delete category
export async function deleteCategory(id: string) {
  if (!ObjectId.isValid(id)) {
    throw createError("Invalid category ID", 400);
  }

  const collection = getCategoryCollection();
  const category = await collection.findOne({
    _id: new ObjectId(id),
  });

  if (!category) {
    throw createError("Category not found", 404);
  }

  const productCount = await getProductCollection().countDocuments({
    category: category.name,
  });

  if (productCount > 0) {
    throw createError(
      `Cannot delete this category because ${productCount} product(s) use it. Deactivate it instead.`,
      409
    );
  }

  await collection.deleteOne({ _id: category._id });

  return {
    success: true,
    message: "Category deleted successfully",
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}