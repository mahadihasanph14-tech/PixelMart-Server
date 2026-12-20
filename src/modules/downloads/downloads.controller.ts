import { Request, Response } from "express";
import * as downloadsService from "./downloads.service";

function sendError(res: Response, error: unknown) {
  const err = error as {
    message?: string;
    statusCode?: number;
  };

  return res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || "Something went wrong",
  });
}

export async function uploadProductFile(
  req: Request,
  res: Response
) {
  try {
    if (!req.user || req.user.role !== "Seller") {
      return res.status(403).json({
        success: false,
        message: "Seller access required",
      });
    }

    const fileName = String(req.headers["x-file-name"] || "");
    const contentType = String(
      req.headers["content-type"] || "application/octet-stream"
    );

    if (!fileName.trim()) {
      return res.status(400).json({
        success: false,
        message: "File name is required",
      });
    }

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        success: false,
        message: "File upload is required",
      });
    }

    const result = await downloadsService.uploadProductFile(
      String(req.params.productId),
      req.user.id,
      fileName,
      contentType,
      req.body
    );

    return res.status(201).json({
      success: true,
      message: "Digital file uploaded successfully",
      data: result,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function getBuyerDownloads(
  req: Request,
  res: Response
) {
  try {
    if (!req.user || req.user.role !== "Buyer") {
      return res.status(403).json({
        success: false,
        message: "Buyer access required",
      });
    }

    const result = await downloadsService.getBuyerDownloads(
      req.user.id
    );

    return res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function downloadProductFile(
  req: Request,
  res: Response
) {
  try {
    if (!req.user || req.user.role !== "Buyer") {
      return res.status(403).json({
        success: false,
        message: "Buyer access required",
      });
    }

    const result = await downloadsService.downloadProductFile(
      req.user.id,
      String(req.params.productId)
    );

    const safeFileName = result.fileName.replace(
      /[\r\n"\\]/g,
      "_"
    );

    res.setHeader("Content-Type", result.contentType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeFileName}"`
    );
    res.setHeader("Cache-Control", "private, no-store");

    result.stream.on("error", (error) => {
      console.error("Download stream error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: "File download failed",
        });
      } else {
        res.destroy(error);
      }
    });

    result.stream.pipe(res);
  } catch (error) {
    return sendError(res, error);
  }
}

export async function getDownloadHistory(
  req: Request,
  res: Response
) {
  try {
    if (!req.user || req.user.role !== "Buyer") {
      return res.status(403).json({
        success: false,
        message: "Buyer access required",
      });
    }

    const result = await downloadsService.getDownloadHistory(
      req.user.id
    );

    return res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    return sendError(res, error);
  }
}