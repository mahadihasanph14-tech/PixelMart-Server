import type { ErrorRequestHandler } from "express";
import { HttpError } from "../shared/http-error";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err);
  if (err instanceof HttpError) return res.status(err.statusCode).json({ success: false, message: err.message });
  return res.status(500).json({ success: false, message: "Internal server error" });
};
