import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";

const COLLECTION = "user";

function getUserId(id: string) {
  if (!ObjectId.isValid(id)) {
    throw Object.assign(new Error("Invalid user ID"), {
      statusCode: 400,
    });
  }

  return new ObjectId(id);
}

export async function getMyProfile(userId: string) {
  const user = await getDb()
    .collection(COLLECTION)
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
) {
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
    .collection(COLLECTION)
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