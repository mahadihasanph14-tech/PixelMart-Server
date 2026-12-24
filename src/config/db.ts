import { MongoClient, Db } from "mongodb";
import { env } from "./env";

let client: MongoClient;
let database: Db;

export async function connectDatabase(): Promise<Db> {
  if (database) return database;

  client = new MongoClient(env.MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  });

  await client.connect();

  database = client.db(env.MONGODB_DB_NAME);

  console.log(`MongoDB connected: ${env.MONGODB_DB_NAME}`);

  await ensureIndexes();

  return database;
}

export function getDb(): Db {
  if (!database) {
    throw new Error("Database is not connected");
  }

  return database;
}

async function ensureIndexes() {
  const db = getDb();

  await Promise.all([
    // User Indexes
    db.collection("user").createIndex({
      role: 1,
      status: 1,
    }),

    // Product Indexes
    db.collection("products").createIndex(
      { slug: 1 },
      { unique: true },
    ),

    db.collection("products").createIndex({
      status: 1,
      categoryId: 1,
      price: 1,
    }),

    db.collection("products").createIndex({
      status: 1,
      totalSales: -1,
    }),

    db.collection("products").createIndex({
      sellerId: 1,
      createdAt: -1,
    }),

    // Order Indexes
    db.collection("orders").createIndex({
      buyerId: 1,
      createdAt: -1,
    }),

    db.collection("orders").createIndex({
      "payment.status": 1,
      createdAt: -1,
    }),

    db.collection("orders").createIndex({
      "items.sellerId": 1,
      createdAt: -1,
    }),

    // Review Indexes
    db.collection("reviews").createIndex({
      productId: 1,
      createdAt: -1,
    }),

    db.collection("reviews").createIndex(
      {
        buyerId: 1,
        productId: 1,
      },
      { unique: true },
    ),

    // Category Indexes
    db.collection("categories").createIndex(
      { slug: 1 },
      { unique: true },
    ),

    // Seller Application Indexes
    db.collection("sellerApplications").createIndex({
      applicantUserId: 1,
      createdAt: -1,
    }),
  ]);

  console.log("MongoDB indexes ensured successfully");
}