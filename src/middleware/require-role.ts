import type { Request, Response, NextFunction } from "express";
import type { AuthUser } from "./verify-token";
export function requireRole(...roles: AuthUser["role"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ message: "Authentication required" });
    if (!roles.includes(req.user.role)) return res.status(403).json({ message: "Forbidden" });
    next();
  };
}
export const verifyAdmin = requireRole("Admin");
export const verifySeller = requireRole("Seller");
export const verifyBuyer = requireRole("Buyer");
