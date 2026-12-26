import { Router } from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../../config/db";
import { verifyToken } from "../../middleware/verify-token";
import { getProductById } from "./products.service";

import {
  createProduct,
  getSellerProducts,
  getAllProducts,
  updateProduct,
  deleteProduct,
  updateProductStatus,
} from "./products.controller";

const router = Router();

// PUBLIC: Approved Products
router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      24,
      Math.max(1, Number(req.query.limit) || 12)
    );

    const q = String(req.query.q || "").trim();
    const category = String(req.query.category || "").trim();
    const fileType = String(req.query.fileType || "").trim();

    const minPrice = req.query.minPrice !== undefined
      ? Number(req.query.minPrice)
      : undefined;

    const maxPrice = req.query.maxPrice !== undefined
      ? Number(req.query.maxPrice)
      : undefined;

    const minRating = req.query.rating !== undefined
      ? Number(req.query.rating)
      : undefined;

    if (
      (minPrice !== undefined && (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) ||
      (minRating !== undefined &&
        (!Number.isFinite(minRating) || minRating < 0 || minRating > 5))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter values",
      });
    }

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      return res.status(400).json({
        success: false,
        message: "Minimum price cannot exceed maximum price",
      });
    }

    const filter: Record<string, any> = {
      status: "Approved",
    };

    if (category) {
      filter.category = category;
    }

    if (q) {
      const search = escapeRegex(q);

      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { tags: { $elemMatch: { $regex: search, $options: "i" } } },
        { sellerName: { $regex: search, $options: "i" } },
      ];
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};

      if (minPrice !== undefined) {
        filter.price.$gte = minPrice;
      }

      if (maxPrice !== undefined) {
        filter.price.$lte = maxPrice;
      }
    }

    if (minRating !== undefined) {
      filter.averageRating = { $gte: minRating };
    }

    if (fileType) {
      const normalizedType = fileType
        .toLowerCase()
        .replace(/^\./, "");

      const mimeTypes: Record<string, string> = {
        image: "^image/",
        video: "^video/",
        audio: "^audio/",
        document: "^(application/pdf|application/msword|application/vnd\\.)",
        pdf: "application/pdf",
        zip: "application/zip",
        psd: "photoshop",
      };

      const mimePattern = mimeTypes[normalizedType];

      if (mimePattern) {
        filter.$and = [
          ...(filter.$and || []),
          {
            $or: [
              { fileContentType: { $regex: mimePattern, $options: "i" } },
              { fileName: { $regex: `\\.${normalizedType}$`, $options: "i" } },
            ],
          },
        ];
      } else {
        filter.$and = [
          ...(filter.$and || []),
          {
            $or: [
              { fileName: { $regex: `\\.${escapeRegex(normalizedType)}$`, $options: "i" } },
              { fileContentType: { $regex: escapeRegex(normalizedType), $options: "i" } },
            ],
          },
        ];
      }
    }

    const sortKey = String(req.query.sort || "recent");

    const sort: Record<string, 1 | -1> =
      sortKey === "price-low"
        ? { price: 1, createdAt: -1 }
        : sortKey === "price-high"
          ? { price: -1, createdAt: -1 }
          : sortKey === "popular" || sortKey === "best-selling"
            ? { totalSales: -1, createdAt: -1 }
            : { createdAt: -1 };

    const collection = getDb().collection("products");

    const [items, total] = await Promise.all([
      collection
        .find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .project({
          fileStorageKey: 0,
          fileName: 0,
          fileContentType: 0,
        })
        .toArray(),

      collection.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    next(error);
  }
});

// SELLER
router.post("/", verifyToken, createProduct);
router.get("/seller", verifyToken, getSellerProducts);
router.patch("/:id", verifyToken, updateProduct);
router.delete("/:id", verifyToken, deleteProduct);

// ADMIN
router.get("/admin/all", verifyToken, getAllProducts);
router.patch("/:id/status", verifyToken, updateProductStatus);

// PUBLIC: Single Product Details
router.get("/:id", async (req, res, next) => {
  try {
    const productId = String(req.params.id);

    if (!ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await getProductById(productId);

    if (!product || product.status !== "Approved") {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const reviews = await getDb()
      .collection("reviews")
      .find({ productId })
      .sort({ createdAt: -1 })
      .limit(20)
      .project({
        buyerId: 0,
      })
      .toArray();

    const relatedProducts = await getDb()
      .collection("products")
      .find({
        _id: { $ne: product._id },
        category: product.category,
        status: "Approved",
      })
      .sort({ totalSales: -1 })
      .limit(4)
      .project({
        fileStorageKey: 0,
        fileName: 0,
        fileContentType: 0,
      })
      .toArray();

    const {
      fileStorageKey,
      fileName,
      fileContentType,
      ...publicProduct
    } = product;

    return res.json({
      success: true,
      product: {
        ...publicProduct,
        hasDigitalFile: Boolean(product.hasDigitalFile),
      },
      reviews,
      relatedProducts,
    });
  } catch (error) {
    next(error);
  }
});

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default router;