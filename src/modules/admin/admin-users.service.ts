import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

const USER_COLLECTION = "user";

export async function getAllUsers(filters: {
  search?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 10));

  const query: any = {};

  if (filters.role && filters.role !== "All") {
    query.role = filters.role;
  }

  if (filters.status && filters.status !== "All") {
    query.status = filters.status;
  }

  if (filters.search?.trim()) {
    const search = filters.search.trim();

    query.$or = [
      { name: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }

  const collection = getDb().collection(USER_COLLECTION);

  const [users, total] = await Promise.all([
    collection
      .find(query)
      .project({
        name: 1,
        email: 1,
        image: 1,
        role: 1,
        status: 1,
        createdAt: 1,
        sellerVerified: 1,
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),

    collection.countDocuments(query),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function updateUserStatus(
  userId: string,
  status: "Active" | "Suspended",
  adminId: string
) {
  if (!ObjectId.isValid(userId)) {
    throw new Error("Invalid user ID");
  }

  if (userId === adminId) {
    throw new Error("You cannot change your own account status");
  }

  if (!["Active", "Suspended"].includes(status)) {
    throw new Error("Invalid user status");
  }

  const collection = getDb().collection(USER_COLLECTION);
  const userObjectId = new ObjectId(userId);

  const user = await collection.findOne({ _id: userObjectId });

  if (!user) {
    throw new Error("User not found");
  }

  if (user.role === "Admin") {
    throw new Error("Admin accounts cannot be suspended");
  }

  await collection.updateOne(
    { _id: userObjectId },
    {
      $set: {
        status,
        updatedAt: new Date(),
      },
    }
  );

  return {
    message: `User ${status.toLowerCase()} successfully`,
    status,
  };
}