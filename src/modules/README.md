# Server modules

Each business module should follow the same pattern:
- `*.routes.ts` — HTTP route definitions
- `*.controller.ts` — request/response boundary
- `*.service.ts` — business rules and database operations
- `*.validation.ts` — Zod schemas
- `*.model.ts` — collection types/index definitions where useful

Planned modules from assignment: users, products, categories, seller-applications, orders, reviews, payments, coupons, wishlist, comparison, notifications, analytics and AI.
