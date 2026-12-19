# PixelMart API

Express + TypeScript API. Copy `.env.example` to `.env`, fill the MongoDB URI and run `npm install && npm run dev`.

Implemented foundation:
- Basic environment validation (without Zod)
- MongoDB connection and initial indexes
- Health endpoint
- Approved-product listing with backend search, sorting and pagination
- Gemini recommendation endpoint (requires `GEMINI_API_KEY`)
- Stripe integration entry point (checkout intentionally disabled until order validation and webhook lifecycle are completed)
- JWT/JWKS and role middleware starter (must be aligned with the final Better Auth JWT plugin/cookie configuration)

Do not expose secrets or enable checkout until webhook verification and order entitlement logic are complete.
