import { Router, type Request, type Response } from "express";
import { getDb } from "../../config/db";
import { gemini, geminiModel } from "../../config/gemini";
import { PRODUCT_COLLECTION, type Product } from "../products/products.model";

const router = Router();

async function generateRecommendations(
  req: Request,
  res: Response
) {
  try {
    if (!gemini) {
      return res.status(503).json({
        success: false,
        message: "Gemini AI is not configured. Please add GEMINI_API_KEY.",
      });
    }

    const { interests, category, budget } = req.body || {};

    const db = getDb();

    // Fetch approved products only.
    const products = await db
      .collection<Product>(PRODUCT_COLLECTION)
      .find(
        { status: "Approved", stock: { $gt: 0 } },
        {
          projection: {
            name: 1,
            description: 1,
            category: 1,
            price: 1,
            image: 1,
            averageRating: 1,
            reviewCount: 1,
            sellerName: 1,
            totalSales: 1,
            tags: 1,
          },
        }
      )
      .sort({ totalSales: -1 })
      .limit(30)
      .toArray();

    if (products.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No approved products are currently available.",
        recommendations: [],
      });
    }

    const productData = products.map((product) => ({
      id: product._id?.toString(),
      name: product.name,
      description: product.description,
      category: product.category,
      price: product.price,
      rating: product.averageRating || 0,
      reviewCount: product.reviewCount || 0,
      tags: product.tags || [],
    }));

    const prompt = `
You are PixelMart's AI shopping recommendation assistant.

Recommend the most relevant products from the provided product catalog.

Customer preferences:
Interests: ${String(interests || "General digital products")}
Preferred category: ${String(category || "Any")}
Maximum budget: ${Number(budget) > 0 ? Number(budget) : "Not specified"}

Available products:
${JSON.stringify(productData)}

Rules:
1. Recommend only products from the provided catalog.
2. Never invent product IDs or product information.
3. Consider customer interests, category, price and ratings.
4. Recommend a maximum of 6 products.
5. Return valid JSON only, without markdown.

Required JSON format:
{
  "recommendations": [
    {
      "productId": "existing product ID",
      "reason": "Short explanation"
    }
  ],
  "message": "Short friendly recommendation message"
}
`;

    const result = await gemini.models.generateContent({
      model: geminiModel,
      contents: prompt,
    });

    const responseText = result.text || "";

    const cleanedText = responseText
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const parsed = JSON.parse(cleanedText);

    const recommendationItems = Array.isArray(parsed.recommendations)
      ? parsed.recommendations
      : [];

    const recommendations = recommendationItems
      .map((item: { productId?: string; reason?: string }) => {
        const product = products.find(
          (p) => p._id?.toString() === item.productId
        );

        if (!product) return null;

        return {
          ...product,
          _id: product._id?.toString(),
          reason: item.reason || "Recommended by PixelMart AI",
        };
      })
      .filter(Boolean)
      .slice(0, 6);

    return res.status(200).json({
      success: true,
      message:
        parsed.message || "Here are your AI-powered recommendations.",
      recommendations,
    });
  } catch (error) {
    console.error("Gemini Recommendation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate AI recommendations right now.",
    });
  }
}

// AI product recommendations
router.post("/recommendations", generateRecommendations);

// Keep the existing endpoint compatible.
router.post("/generate", generateRecommendations);

export default router;