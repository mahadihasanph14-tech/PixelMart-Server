import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] || fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT || 5000),
  CLIENT_URL: required("CLIENT_URL", "http://localhost:3000"),
  MONGODB_URI: required("MONGODB_URI"),
  MONGODB_DB_NAME: required("MONGODB_DB_NAME", "pixelmart"),
  BETTER_AUTH_URL: required("BETTER_AUTH_URL", "http://localhost:3000"),
  BETTER_AUTH_JWKS_URL: required("BETTER_AUTH_JWKS_URL", "http://localhost:3000/api/auth/jwks"),
  JWT_ISSUER: required("JWT_ISSUER", "http://localhost:3000"),
  JWT_AUDIENCE: required("JWT_AUDIENCE", "http://localhost:3000"),
  STRIPE_SECRET_KEY: optional("STRIPE_SECRET_KEY"),
  STRIPE_WEBHOOK_SECRET: optional("STRIPE_WEBHOOK_SECRET"),
  GEMINI_API_KEY: optional("GEMINI_API_KEY"),
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-2.0-flash",
};

if (!Number.isInteger(env.PORT) || env.PORT < 1 || env.PORT > 65535) {
  throw new Error("PORT must be a valid port number");
}
