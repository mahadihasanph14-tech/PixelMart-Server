import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import {
  SellerApplication,
  SELLER_APPLICATION_COLLECTION,
} from "./seller-applications.model";

function getCollection() {
  return getDb().collection<SellerApplication>(
    SELLER_APPLICATION_COLLECTION
  );
}

function throwError(message: string, statusCode: number): never {
  throw Object.assign(new Error(message), { statusCode });
}

export async function createApplication(
  userId: string,
  data: any
) {
  const db = getDb();

  if (!ObjectId.isValid(userId)) {
    throwError("Invalid user ID", 400);
  }

  const user = await db.collection("user").findOne({
    _id: new ObjectId(userId),
  });

  if (!user) {
    throwError("User not found", 404);
  }

  if (user.role === "Seller") {
    throwError("You are already a seller", 400);
  }

  const existing = await getCollection().findOne({
    applicantUserId: userId,
    status: "Pending",
  });

  if (existing) {
    throwError("You already have a pending application", 409);
  }

  const storeName = String(data.storeName || "").trim();
  const storeDescription = String(data.storeDescription || "").trim();
  const category = String(data.category || "").trim();
  const phone = String(data.phone || "").trim();
  const experience = String(data.experience || "").trim();
  const reason = String(data.reason || "").trim();

  if (
    !storeName ||
    !storeDescription ||
    !category ||
    !phone ||
    !experience ||
    !reason
  ) {
    throwError("Please fill in all required fields", 400);
  }

  const application: SellerApplication = {
    applicantUserId: userId,
    name: String(user.name || ""),
    email: String(user.email || ""),
    storeName,
    storeDescription,
    category,
    phone,
    experience,
    reason,
    status: "Pending",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const result = await getCollection().insertOne(application);

  return {
    ...application,
    _id: result.insertedId,
  };
}

export async function getMyApplication(userId: string) {
  return getCollection()
    .find({ applicantUserId: userId })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function getAllApplications() {
  return getCollection()
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}

export async function reviewApplication(
  applicationId: string,
  adminId: string,
  status: "Approved" | "Rejected",
  adminNote = ""
) {
  const db = getDb();

  if (!ObjectId.isValid(applicationId)) {
    throwError("Invalid application ID", 400);
  }

  const application = await getCollection().findOne({
    _id: new ObjectId(applicationId),
  });

  if (!application) {
    throwError("Application not found", 404);
  }

  if (application.status !== "Pending") {
    throwError("This application has already been reviewed", 400);
  }

  if (status !== "Approved" && status !== "Rejected") {
    throwError("Invalid application status", 400);
  }

  const now = new Date();

  await getCollection().updateOne(
    { _id: new ObjectId(applicationId) },
    {
      $set: {
        status,
        adminNote: String(adminNote).trim(),
        reviewedBy: adminId,
        reviewedAt: now,
        updatedAt: now,
      },
    }
  );

  // Approved হলে User-এর role Seller হবে
  if (status === "Approved") {
    if (!ObjectId.isValid(application.applicantUserId)) {
      throwError("Invalid applicant user ID", 400);
    }

    await db.collection("user").updateOne(
      { _id: new ObjectId(application.applicantUserId) },
      {
        $set: {
          role: "Seller",
          sellerVerified: true,
          storeName: application.storeName,
          updatedAt: now,
        },
      }
    );
  }

  return getCollection().findOne({
    _id: new ObjectId(applicationId),
  });
}