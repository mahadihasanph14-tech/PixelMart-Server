import {
  GridFSBucket,
  ObjectId,
  type Document,
} from "mongodb";

import { getDb } from "../../config/db";
import { Order } from "../orders/orders.model";
import { DownloadHistory } from "./downloads.model";

const BUCKET_NAME = "pixelmartFiles";
const USER_COLLECTION = "user";

interface UserDownloadDocument extends Document {
  downloadHistory?: DownloadHistory[];
}

function getBucket() {
  return new GridFSBucket(getDb(), {
    bucketName: BUCKET_NAME,
  });
}

// Upload Digital File
export async function uploadProductFile(
  productId: string,
  sellerId: string,
  fileName: string,
  contentType: string,
  buffer: Buffer
) {
  if (!ObjectId.isValid(productId)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  if (!buffer || buffer.length === 0) {
    throw Object.assign(new Error("File is empty"), {
      statusCode: 400,
    });
  }

  if (buffer.length > 100 * 1024 * 1024) {
    throw Object.assign(new Error("Maximum file size is 100 MB"), {
      statusCode: 413,
    });
  }

  const db = getDb();

  const product = await db.collection("products").findOne({
    _id: new ObjectId(productId),
    sellerId,
  });

  if (!product) {
    throw Object.assign(new Error("Product not found"), {
      statusCode: 404,
    });
  }

  const bucket = getBucket();

  if (
    typeof product.fileStorageKey === "string" &&
    ObjectId.isValid(product.fileStorageKey)
  ) {
    await bucket
      .delete(new ObjectId(product.fileStorageKey))
      .catch(() => undefined);
  }

  const uploadStream = bucket.openUploadStream(fileName, {
    contentType,
    metadata: {
      productId,
      sellerId,
      uploadedAt: new Date(),
    },
  });

  await new Promise<void>((resolve, reject) => {
    uploadStream.on("error", reject);
    uploadStream.on("finish", resolve);
    uploadStream.end(buffer);
  });

  await db.collection("products").updateOne(
    {
      _id: new ObjectId(productId),
      sellerId,
    },
    {
      $set: {
        fileStorageKey: uploadStream.id.toString(),
        fileName,
        fileContentType: contentType,
        hasDigitalFile: true,
        status: "Pending",
        updatedAt: new Date(),
      },
    }
  );

  return {
    fileName,
    hasDigitalFile: true,
  };
}

// Get Buyer's Downloadable Products
export async function getBuyerDownloads(buyerId: string) {
  const orders = await getDb()
    .collection<Order>("orders")
    .find({
      buyerId,
      $or: [
        { "payment.status": "Paid" },
        { paymentStatus: "Paid" },
      ],
    })
    .sort({ createdAt: -1 })
    .toArray();

  const productIds = [
    ...new Set(
      orders.flatMap((order) =>
        order.items.map((item) => item.productId)
      )
    ),
  ];

  if (productIds.length === 0) return [];

  const products = await getDb()
    .collection("products")
    .find({
      _id: {
        $in: productIds
          .filter(ObjectId.isValid)
          .map((id) => new ObjectId(id)),
      },
      hasDigitalFile: true,
      fileStorageKey: { $exists: true },
    })
    .project({
      name: 1,
      image: 1,
      fileName: 1,
      fileStorageKey: 1,
      fileContentType: 1,
    })
    .toArray();

  return products.map((product) => ({
    productId: product._id!.toString(),
    productName: product.name,
    image: product.image || "",
    fileName: product.fileName,
    available: true,
  }));
}

// Download File
export async function downloadProductFile(
  buyerId: string,
  productId: string
) {
  if (!ObjectId.isValid(productId)) {
    throw Object.assign(new Error("Invalid product ID"), {
      statusCode: 400,
    });
  }

  const db = getDb();

  const paidOrder = await db.collection<Order>("orders").findOne({
    buyerId,
    $or: [
      { "payment.status": "Paid" },
      { paymentStatus: "Paid" },
    ],
    "items.productId": productId,
  });

  if (!paidOrder) {
    throw Object.assign(
      new Error("You have not purchased this product"),
      { statusCode: 403 }
    );
  }

  const product = await db.collection("products").findOne({
    _id: new ObjectId(productId),
    hasDigitalFile: true,
    fileStorageKey: { $exists: true },
  });

  if (!product || !ObjectId.isValid(String(product.fileStorageKey))) {
    throw Object.assign(new Error("Digital file not found"), {
      statusCode: 404,
    });
  }

  const fileId = new ObjectId(String(product.fileStorageKey));
  const bucket = getBucket();

  const files = await bucket.find({ _id: fileId }).toArray();

  if (files.length === 0) {
    throw Object.assign(new Error("Stored file not found"), {
      statusCode: 404,
    });
  }

  const file = files[0];

  const history: DownloadHistory = {
    _id: new ObjectId(),
    buyerId,
    productId,
    productName: product.name,
    fileName: file.filename,
    downloadedAt: new Date(),
  };

  await db.collection<UserDownloadDocument>(USER_COLLECTION).updateOne(
    { _id: new ObjectId(buyerId) },
    {
      $push: {
        downloadHistory: history,
      },
    } as any
  );

  return {
    stream: bucket.openDownloadStream(fileId),
    fileName: file.filename,
    contentType:
      product.fileContentType ||
      file.contentType ||
      "application/octet-stream",
  };
}

// Download History
export async function getDownloadHistory(buyerId: string) {
  const user = await getDb()
    .collection<UserDownloadDocument>(USER_COLLECTION)
    .findOne(
      { _id: new ObjectId(buyerId) },
      {
        projection: {
          downloadHistory: 1,
        },
      }
    );

  return (user?.downloadHistory || []).sort(
    (a, b) =>
      new Date(b.downloadedAt).getTime() -
      new Date(a.downloadedAt).getTime()
  );
}