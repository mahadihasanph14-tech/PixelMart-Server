import { ObjectId, type WithId, type Document } from "mongodb";
import { getDb } from "../../config/db";

const USER_COLLECTION = "user";
const PRODUCT_COLLECTION = "products";

function getUserId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid user ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

export async function getMyProfile(
  userId: string
): Promise<WithId<Document>> {
  const user = await getDb()
    .collection(USER_COLLECTION)
    .findOne(
      { _id: getUserId(userId) },
      {
        projection: {
          name: 1,
          email: 1,
          image: 1,
          phone: 1,
          bio: 1,
          role: 1,
          status: 1,
          createdAt: 1,
        },
      }
    );

  if (!user) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  return user;
}

export async function updateMyProfile(
  userId: string,
  data: {
    name?: string;
    image?: string;
    phone?: string;
    bio?: string;
  }
): Promise<WithId<Document>> {
  const updateData: Record<string, string> = {};

  if (data.name !== undefined) {
    if (!data.name.trim()) {
      throw Object.assign(new Error("Name is required"), {
        statusCode: 400,
      });
    }

    updateData.name = data.name.trim();
  }

  if (data.image !== undefined) {
    updateData.image = data.image.trim();
  }

  if (data.phone !== undefined) {
    updateData.phone = data.phone.trim();
  }

  if (data.bio !== undefined) {
    updateData.bio = data.bio.trim();
  }

  if (Object.keys(updateData).length === 0) {
    throw Object.assign(new Error("No profile information provided"), {
      statusCode: 400,
    });
  }

  const result = await getDb()
    .collection(USER_COLLECTION)
    .updateOne(
      { _id: getUserId(userId) },
      {
        $set: {
          ...updateData,
          updatedAt: new Date(),
        },
      }
    );

  if (result.matchedCount === 0) {
    throw Object.assign(new Error("User not found"), {
      statusCode: 404,
    });
  }

  return getMyProfile(userId);
}

export async function getPublicSellerProfile(
  sellerId: string
): Promise<{
  seller: WithId<Document>;
  products: Document[];
  stats: {
    totalProducts: number;
    totalSales: number;
    totalReviews: number;
    averageRating: number;
  };
}> {
  const sellerObjectId = getUserId(sellerId);
  const db = getDb();

  const seller = await db.collection(USER_COLLECTION).findOne(
    {
      _id: sellerObjectId,
      role: "Seller",
    },
    {
      projection: {
        name: 1,
        image: 1,
        bio: 1,
        createdAt: 1,
      },
    }
  );

  if (!seller) {
    throw Object.assign(new Error("Seller not found"), {
      statusCode: 404,
    });
  }

  const products = await db
    .collection(PRODUCT_COLLECTION)
    .find(
      {
        sellerId,
        status: "Approved",
      },
      {
        projection: {
          fileStorageKey: 0,
          fileName: 0,
          fileContentType: 0,
        },
      }
    )
    .sort({ totalSales: -1, createdAt: -1 })
    .toArray();

  const totalProducts = products.length;

  const totalSales = products.reduce(
    (sum, product) => sum + (Number(product.totalSales) || 0),
    0
  );

  const totalReviews = products.reduce(
    (sum, product) => sum + (Number(product.reviewCount) || 0),
    0
  );

  const weightedRating = products.reduce(
    (sum, product) =>
      sum +
      (Number(product.averageRating) || 0) *
        (Number(product.reviewCount) || 0),
    0
  );

  const averageRating =
    totalReviews > 0
      ? Number((weightedRating / totalReviews).toFixed(1))
      : 0;

  return {
    seller,
    products,
    stats: {
      totalProducts,
      totalSales,
      totalReviews,
      averageRating,
    },
  };
}
  // Get Featured Sellers
export async function getFeaturedSellers(limit = 6) {
  const db = getDb();

  const sellerProducts = await db
    .collection(PRODUCT_COLLECTION)
    .aggregate([
      {
        $match: {
          status: "Approved",
          sellerId: { $exists: true, $ne: "" },
        },
      },
      {
        $group: {
          _id: "$sellerId",
          productCount: { $sum: 1 },
          totalSales: { $sum: { $ifNull: ["$totalSales", 0] } },
        },
      },
      {
        $sort: {
          productCount: -1,
          totalSales: -1,
        },
      },
      {
        $limit: Math.min(12, Math.max(1, limit)),
      },
    ])
    .toArray();

  if (sellerProducts.length === 0) {
    return [];
  }

  const sellerIds = sellerProducts
    .map((item) => item._id)
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  const sellers = await db
    .collection(USER_COLLECTION)
    .find(
      {
        _id: { $in: sellerIds },
        role: "Seller",
      },
      {
        projection: {
          name: 1,
          image: 1,
          bio: 1,
        },
      }
    )
    .toArray();

  const sellerMap = new Map(
    sellers.map((seller) => [seller._id.toString(), seller])
  );

  return sellerProducts
    .map((item) => {
      const seller = sellerMap.get(String(item._id));

      if (!seller) return null;

      return {
        ...seller,
        productCount: item.productCount,
        totalSales: item.totalSales,
      };
    })
    .filter(Boolean);
}