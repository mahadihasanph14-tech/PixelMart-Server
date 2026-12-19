import { Router } from "express";
import { getDb } from "../../config/db";
import { verifyToken } from "../../middleware/verify-token";

import {
  createProduct,
  getSellerProducts,
  getAllProducts,
  updateProduct,
  deleteProduct,
  updateProductStatus,
} from "./products.controller";

const router = Router();

// =====================================
// PUBLIC: Approved Products
// =====================================

router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      24,
      Math.max(1, Number(req.query.limit) || 12)
    );

    const q = String(req.query.q || "").trim();
    const category = String(req.query.category || "").trim();

    const filter: Record<string, unknown> = {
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
        {
          tags: {
            $elemMatch: {
              $regex: search,
              $options: "i",
            },
          },
        },
      ];
    }

    const sortKey = String(req.query.sort || "recent");

    const sort: Record<string, 1 | -1> =
      sortKey === "price-low"
        ? { price: 1 }
        : sortKey === "price-high"
          ? { price: -1 }
          : sortKey === "popular"
            ? { totalSales: -1 }
            : { createdAt: -1 };

    const collection = getDb().collection("products");

    const [items, total] = await Promise.all([
      collection
        .find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .project({ fileStorageKey: 0 })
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

// =====================================
// SELLER: Product Management
// =====================================

router.post("/", verifyToken, createProduct);

router.get("/seller", verifyToken, getSellerProducts);

router.patch("/:id", verifyToken, updateProduct);

router.delete("/:id", verifyToken, deleteProduct);

// =====================================
// ADMIN: Product Management
// =====================================

router.get("/admin/all", verifyToken, getAllProducts);

router.patch("/:id/status", verifyToken, updateProductStatus);

// =====================================
// Helpers
// =====================================

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default router;