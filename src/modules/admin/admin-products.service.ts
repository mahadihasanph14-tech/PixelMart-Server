import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

const PRODUCT_COLLECTION = "products";

export async function getAllProducts(filters: {
  search?: string;
  status?: string;
  category?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));

  const query: any = {};

  if (filters.status && filters.status !== "All") {
    query.status = filters.status;
  }

  if (filters.category && filters.category !== "All") {
    query.category = filters.category;
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim();

    query.$or = [
      { name: { $regex: search, $options: "i" } },
      { sellerName: { $regex: search, $options: "i" } },
      { category: { $regex: search, $options: "i" } },
    ];
  }

  const collection = getDb().collection(PRODUCT_COLLECTION);

  const [products, total] = await Promise.all([
    collection
      .find(query)
      .project({
        name: 1,
        description: 1,
        category: 1,
        price: 1,
        image: 1,
        sellerId: 1,
        sellerName: 1,
        status: 1,
        totalSales: 1,
        averageRating: 1,
        reviewCount: 1,
        createdAt: 1,
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),

    collection.countDocuments(query),
  ]);

  return {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function updateProductStatus(
  productId: string,
  status: "Approved" | "Rejected"
) {
  if (!ObjectId.isValid(productId)) {
    throw new Error("Invalid product ID");
  }

  if (!["Approved", "Rejected"].includes(status)) {
    throw new Error("Invalid product status");
  }

  const collection = getDb().collection(PRODUCT_COLLECTION);

  const result = await collection.updateOne(
    {
      _id: new ObjectId(productId),
      status: { $in: ["Pending", "Approved", "Rejected"] },
    },
    {
      $set: {
        status,
        updatedAt: new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    throw new Error("Product not found");
  }

  return {
    message: `Product ${status.toLowerCase()} successfully`,
    status,
  };
}

export async function deleteProduct(productId: string) {
  if (!ObjectId.isValid(productId)) {
    throw new Error("Invalid product ID");
  }

  const collection = getDb().collection(PRODUCT_COLLECTION);

  const result = await collection.deleteOne({
    _id: new ObjectId(productId),
  });

  if (result.deletedCount === 0) {
    throw new Error("Product not found");
  }

  return {
    message: "Product deleted successfully",
  };
}