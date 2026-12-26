# PixelMart – Server

The backend API of PixelMart, a full-stack digital marketplace. Built with Express.js, TypeScript, and MongoDB to support authentication, product management, orders, payments, and AI-powered features.

## Live API

**Backend:** https://pixelmart-server-v2ib.onrender.com

**Health Check:** https://pixelmart-server-v2ib.onrender.com/api/health

## Repository

https://github.com/mahadihasanph14-tech/PixelMart-Server

## Features

- RESTful API architecture.
- MongoDB database integration.
- Better Auth JWT verification.
- Role-based access control.
- Buyer, Seller, and Admin functionality.
- Product management.
- Product search and filtering.
- Cart and wishlist management.
- Product comparison.
- Order management.
- Multi-vendor checkout support.
- Stripe payment integration.
- Stripe webhook handling.
- Digital product download management.
- Product reviews and ratings.
- Seller applications.
- Admin management and analytics.
- MongoDB aggregation pipelines.
- Google Gemini AI recommendations.
- Request validation and error handling.
- API rate limiting.

## Technology Stack

- Node.js
- Express.js
- TypeScript
- MongoDB
- Mongoose
- Better Auth
- JOSE
- Stripe
- Google Gemini API

## Installation

Clone the repository:

```bash
git clone https://github.com/mahadihasanph14-tech/PixelMart-Server.git
```

Navigate to the project:

```bash
cd PixelMart-Server
```

Install dependencies:

```bash
npm install
```

## Environment Variables

Create a `.env` file in the project root.

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=your_mongodb_connection_string
MONGODB_DB_NAME=pixelmart

CLIENT_URL=http://localhost:3000

BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_JWKS_URL=http://localhost:3000/api/auth/jwks

JWT_ISSUER=http://localhost:3000
JWT_AUDIENCE=http://localhost:3000

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.0-flash

STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
```

Replace placeholder values with your actual credentials.

## Run Development Server

```bash
npm run dev
```

The backend will run at:

http://localhost:5000

## Production Build

```bash
npm run build
npm start
```

## API Health Check

Endpoint:

```http
GET /api/health
```

Example response:

```json
{
  "success": true,
  "status": "ok",
  "service": "PixelMart API",
  "database": "connected"
}
```

## Deployment

The backend is deployed on Render.

**Live API:** https://pixelmart-server-v2ib.onrender.com

**Hosting:** Render

**Database:** MongoDB Atlas

## Frontend Integration

The backend API is consumed by the PixelMart Next.js frontend.

**Frontend:** https://pixelmartservice.netlify.app

**Client Repository:** https://github.com/mahadihasanph14-tech/PixelMart-Client

## Security

- Never commit `.env` files.
- Keep database credentials and API keys private.
- Use environment variables for sensitive configuration.
- Configure CORS with the appropriate frontend origin.

## Project

**PixelMart – Digital Marketplace**
