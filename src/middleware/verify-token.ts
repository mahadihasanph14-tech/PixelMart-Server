
import type { Request, Response, NextFunction } from "express";
import {
  createRemoteJWKSet,
  jwtVerify,
  decodeJwt,
} from "jose";
import { env } from "../config/env";

const jwks = createRemoteJWKSet(
  new URL(env.BETTER_AUTH_JWKS_URL)
);

export type AuthUser = {
  id: string;
  email?: string;
  role: "Admin" | "Seller" | "Buyer";
  status?: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function verifyToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const cookie = req.headers.cookie || "";
    const auth = req.headers.authorization;

    const token = auth?.startsWith("Bearer ")
      ? auth.slice(7)
      : getTokenCookie(cookie);

    if (!token) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const decoded = decodeJwt(token);

    console.log("Actual JWT Issuer:", decoded.iss);
    console.log("Actual JWT Audience:", decoded.aud);
    console.log("Expected JWT Issuer:", env.JWT_ISSUER);
    console.log("Expected JWT Audience:", env.JWT_AUDIENCE);

    const { payload } = await jwtVerify(token, jwks, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    const role = payload.role;

    if (
      typeof payload.sub !== "string" ||
      !["Admin", "Seller", "Buyer"].includes(String(role))
    ) {
      return res.status(401).json({
        message: "Invalid authentication claims",
      });
    }

    req.user = {
      id: payload.sub,
      email:
        typeof payload.email === "string"
          ? payload.email
          : undefined,
      role: role as AuthUser["role"],
    };

    next();
  } catch (error) {
    console.error("JWT verification failed:", error);

    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
}

function getTokenCookie(
  cookieHeader: string
): string | undefined {
  const pairs = cookieHeader
    .split(";")
    .map((value) => value.trim());

  const item = pairs.find(
    (value) =>
      value.startsWith("pixelmart.jwt=") ||
      value.startsWith("better-auth.jwt=")
  );

  return item?.split("=").slice(1).join("=");
}
