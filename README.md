# PixelMart – Server

PixelMart is a full-stack digital marketplace where buyers can purchase digital products and sellers can manage and sell their digital resources.

This repository contains the backend API of PixelMart, built with Node.js, Express.js, TypeScript, and MongoDB.

The server provides RESTful APIs for authentication verification, product management, shopping cart operations, orders, payments, digital downloads, reviews, seller management, and administrative operations.

## 🚀 Live API

**Backend API:** https://pixelmart-server-v2ib.onrender.com

**Health Check:** https://pixelmart-server-v2ib.onrender.com/api/health

**Server Repository:** https://github.com/mahadihasanph14-tech/PixelMart-Server

**Client Repository:** https://github.com/mahadihasanph14-tech/PixelMart-Client

## ✨ Key Features

### Authentication & Authorization
- Better Auth integration.
- JWT-based authentication verification.
- JWKS-based token verification.
- Role-based access control.
- Buyer, Seller, and Admin permissions.
- Protected API routes.

### Product Management
- Create and manage digital products.
- Product search and filtering.
- Category-based product discovery.
- Product approval workflow.
- Product status management.
- Product rating and review statistics.

### Buyer Operations
- Shopping cart management.
- Wishlist management.
- Product comparison.
- Checkout session creation.
- Order history.
- Payment verification.
- Digital product downloads.
- Product reviews and ratings.

### Seller Operations
- Seller application management.
- Product listing management.
- Order management.
- Sales and earnings tracking.
- Seller analytics.
- Customer review management.
- Public seller information.

### Admin Operations
- User management.
- Seller application review.
- Product approval and rejection.
- Category management.
- Order monitoring.
- Platform overview and analytics.

### Payment Integration
- Stripe Checkout integration.
- Payment status management.
- Stripe webhook handling.
- Payment completion and failure processing.
- Order fulfillment handling.

### AI Integration
- Google Gemini API integration.
- AI-powered product recommendations.
- API rate limiting for AI requests.

### Analytics
- MongoDB aggregation pipelines.
- Seller sales analytics.
- Admin platform statistics.
- Dashboard reporting data.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| Node.js | Runtime Environment |
| Express.js | Backend Framework |
| TypeScript | Type Safety |
| MongoDB | Database |
| Mongoose | Database Modeling |
| Better Auth | Authentication |
| JOSE | JWT Verification |
| Stripe | Payment Processing |
| Google Gemini | AI Integration |
| Express Rate Limit | API Rate Limiting |

## 📁 Project Structure

```text
PixelMart-Server/
├── src/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── modules/
│   │   ├── admin/
│   │   ├── ai/
│   │   ├── cart/
│   │   ├── categories/
│   │   ├── comparison/
│   │   ├── downloads/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── products/
│   │   ├── reviews/
│   │   ├── users/
│   │   └── ...
│   ├── pipelines/
│   ├── routes/
│   ├── services/
│   └── server.ts
├── .env
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/mahadihasanph14-tech/PixelMart-Server.git
```

### 2. Navigate to the Project

```bash
cd PixelMart-Server
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root.

Example:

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

Replace the placeholder values with your actual credentials.

Never commit `.env` files or expose private API keys.

### 5. Run the Development Server

```bash
npm run dev
```

The backend API runs at:

http://localhost:5000

### 6. Build for Production

```bash
npm run build
```

### 7. Start Production Server

```bash
npm start
```

## 🔗 API Health Check

**Endpoint:**

```http
GET /api/health
```

**Production URL:**

https://pixelmart-server-v2ib.onrender.com/api/health

Example response:

```json
{
  "success": true,
  "status": "ok",
  "service": "PixelMart API",
  "database": "connected"
}
```

## 💳 Stripe Payment Processing

PixelMart uses Stripe Checkout to process digital product purchases.

The backend is responsible for:

- Creating checkout sessions.
- Validating cart items.
- Processing payment webhook events.
- Updating payment and order status.
- Managing order fulfillment.

## 🤖 AI Integration

Google Gemini powers AI-based product recommendation functionality.

The backend handles AI recommendation requests and applies rate limiting to protect the API.

## 🗄️ Database

PixelMart uses MongoDB Atlas for persistent data storage.

The backend uses MongoDB models and aggregation pipelines to manage marketplace data and generate analytics.

## 🌐 Deployment

| Component | Platform |
|---|---|
| Backend API | Render |
| Frontend | Netlify |
| Database | MongoDB Atlas |

**Production Backend:** https://pixelmart-server-v2ib.onrender.com

**Frontend Website:** https://pixelmartservice.netlify.app/

## 🔐 Security

- Environment-based configuration.
- JWT verification.
- Role-based API authorization.
- Protected backend routes.
- Stripe webhook signature verification.
- AI API rate limiting.
- CORS configuration.
- Sensitive credentials excluded from source control.

## 👥 Related Project

**PixelMart Client:** https://github.com/mahadihasanph14-tech/PixelMart-Client

## 👨‍💻 Developer

**Project:** PixelMart

**Type:** Digital Marketplace

**Backend:** Node.js + Express.js + TypeScript

**Database:** MongoDB Atlas

**Authentication:** Better Auth + JOSE

**Payment:** Stripe

**AI:** Google Gemini

**Deployment:** Render

---

**PixelMart – Discover, Create, and Sell Digital Products.**
