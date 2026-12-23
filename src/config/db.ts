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
   
    // Wishlist Indexes
    
    db.collection("wishlists").createIndex(
      { userId: 1 },
      { unique: true }
    ),

    
    // Product Indexes
   
    db.collection("products").createIndex(
      { slug: 1 },
      { unique: true }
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
      paymentStatus: 1,
      createdAt: -1,
    }),

    
    // Payment Security Indexes
    

    // One payment record per Stripe Checkout Session
    db.collection("payments").createIndex(
      { stripeSessionId: 1 },
      { unique: true }
    ),

    // Prevent duplicate Payment Intent records
    db.collection("payments").createIndex(
      { stripePaymentIntentId: 1 },
      {
        unique: true,
        sparse: true,
      }
    ),

    // Faster buyer payment history
    db.collection("payments").createIndex({
      buyerId: 1,
      createdAt: -1,
    }),

    // Faster payment and fulfillment status queries
    db.collection("payments").createIndex({
      status: 1,
      fulfillmentStatus: 1,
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
      { unique: true }
    ),

    
    // Category Indexes

    db.collection("categories").createIndex(
      { slug: 1 },
      { unique: true }
    ),

    
    // Seller Application Index
    
    db.collection("sellerApplications").createIndex({
      applicantUserId: 1,
      createdAt: -1,
    }),
  ]);

  console.log("MongoDB indexes ensured successfully");
}