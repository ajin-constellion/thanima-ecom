# Thanima — Kerala Traditional Sarees E-Commerce

A complete, standalone full-stack e-commerce application for **Thanima** — handwoven Kasavu, Kuthampully silk and Kerala mural sarees. Built as a separate project in `C:\INTERSHIP\Thanima-Ecom`; the brand reference project at `C:\INTERSHIP\Thanima` is only read for product/editorial data and design tokens and is never modified.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv` |
| Database | Local MongoDB — `mongodb://127.0.0.1:27017/thanima_ecom` |
| Frontend | React 18 (JavaScript / `.jsx`), Vite, React Router, `lucide-react` |
| Styling | Hand-written CSS with warm Kerala heritage tokens (cream `#f2e9da`, maroon `#5c2913`, copper `#b87f5c`, antique gold) |

## Project Structure

```
Thanima-Ecom/
├─ package.json              # root helper scripts (dev, seed, build, test:api)
├─ server/
│  ├─ app.js                 # Express app factory (exported for tests)
│  ├─ server.js              # connects MongoDB + starts HTTP server
│  ├─ seed.js                # seeds products from the reference catalogue + demo accounts
│  ├─ smoke-api.js           # live API smoke test (`npm run test:api`)
│  ├─ .env / .env.example
│  ├─ config/                # env loader + Mongoose connection helper
│  ├─ middleware/auth.js     # protect (JWT) + adminOnly
│  ├─ models/                # Product, User, Order, Review
│  ├─ routes/                # authRoutes, productRoutes, orderRoutes
│  └─ utils/                 # asyncHandler, money/slug/token helpers
└─ client/
   ├─ index.html             # Google Fonts (El Messiri & Geist)
   ├─ vite.config.js         # /api proxy -> http://localhost:5000
   └─ src/
      ├─ api/client.js       # fetch wrapper attaching the JWT
      ├─ context/            # AuthContext, CartContext
      ├─ components/         # Navbar, Footer, ProductCard, CartDrawer, Toast, ProtectedRoute, Stars, ScrollToTop
      ├─ pages/              # Home, Shop, ProductDetail, Checkout, Auth, Account, Admin, NotFound
      ├─ data/brand.js       # brand/editorial data mirrored from the reference catalogue
      └─ styles/             # tokens.css, global.css
```

## Prerequisites

- Node.js 18+ (tested on Node 24) and npm 9+
- MongoDB running locally on `127.0.0.1:27017` (MongoDB Community Server or Windows service `MongoDB`)

## Setup & Run

```powershell
# 1. From the repo root — install root, server and client dependencies
npm run install:all
#    (or individually: `npm install`, `npm --prefix server install`, `npm --prefix client install`)

# 2. Make sure MongoDB is running locally, e.g.:
#    Start-Service MongoDB        (may require an elevated PowerShell)
#    or run `mongod --dbpath <folder>`

# 3. Configure the server (already provided with local dev defaults)
#    server/.env:
#      PORT=5000
#      MONGO_URI=mongodb://127.0.0.1:27017/thanima_ecom
#      JWT_SECRET=change_me
#      CLIENT_URL=http://localhost:5173

# 4. Seed the database (19 sarees, reviews, demo admin + customer)
npm run seed

# 5. Start the API and the Vite dev server together
npm run dev
#    API  -> http://localhost:5000  (GET /api/health)
#    Site -> http://localhost:5173  (proxies /api to the API)
```

Individual services:

```powershell
npm --prefix server run dev     # API with node --watch
npm --prefix client run dev     # Vite dev server
```

### Production build

```powershell
npm run build                   # builds client/dist
npm --prefix server start       # API on :5000 (also serves client/dist when present)
```

Then open `http://localhost:5000`.

### API smoke test

With MongoDB running and the database seeded:

```powershell
npm run test:api
```

This boots the Express app on an ephemeral port and exercises health, catalogue filters/search/pagination, auth, wishlist, addresses, reviews, server-side order pricing & stock validation, admin product CRUD and order status transitions — then cleans up the records it created. If MongoDB is unreachable it prints `SKIPPED` and exits `0`.

## Demo Credentials

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@thanima.in` | `Admin@123` |
| Customer | `ananya@thanima.in` | `Customer@123` |

The sign-in page also offers one-click **Customer demo** and **Admin demo** buttons.

## Features

### Storefront
- **Home** — hero, trust strip, three category cards, New Arrivals & Most Loved from the API, bridal editorial band, heritage story with USP cards, customer testimonials, CTA.
- **Shop** — category tabs, debounced search, price range filter, in-stock toggle, six sort options, URL-synced filters, pagination.
- **Product detail** — image switcher, colour & length (`5.5m Saree` / `6.25m (With Blouse)`) selector, live stock status, quantity stepper, Add to Cart / Buy Now, wishlist toggle, reviews list + submit form, related sarees.
- **Bag drawer** — persistent cart (`localStorage`), quantity steppers, free-shipping progress (free above ₹2,999, else ₹149), checkout shortcut.
- **Auth** — login/register tabs with validation, JWT persisted in `localStorage`, one-click demo logins.
- **Checkout** (protected) — saved-address quick fill, shipping form validation, UPI / Card / COD selection, live order summary, order confirmation screen.
- **Account** (protected) — order history with status badges, wishlist grid, saved address management (add / delete / make default).
- **Admin** (protected, admin role) — store stats, add new saree form, toggle stock, delete product, update order statuses.

### Backend API

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Service + DB status |
| POST | `/api/auth/register` | Public | Creates customer, returns JWT |
| POST | `/api/auth/login` | Public | Returns JWT + user |
| GET | `/api/auth/me` | Auth | Current user with populated wishlist |
| POST | `/api/auth/me/address` | Auth | Add address |
| PUT | `/api/auth/me/address/:addressId` | Auth | Update address / set default |
| DELETE | `/api/auth/me/address/:addressId` | Auth | Remove address |
| POST | `/api/auth/me/wishlist/:productId` | Auth | Toggle wishlist item |
| GET | `/api/products` | Public | `category`, `q`, `minPrice`, `maxPrice`, `inStock`, `newArrival`, `sort`, `page`, `limit` |
| GET | `/api/products/:slug` | Public | Product + its reviews |
| POST | `/api/products/:id/reviews` | Auth | One review per user per product |
| POST | `/api/products` | Admin | Create product |
| PUT | `/api/products/:id` | Admin | Update product / stock |
| DELETE | `/api/products/:id` | Admin | Delete product + its reviews |
| POST | `/api/orders` | Auth | **Prices, stock and totals are always computed from MongoDB**; decrements stock |
| GET | `/api/orders/my` | Auth | Current user's orders |
| GET | `/api/orders/:id` | Owner / Admin | Single order |
| GET | `/api/orders` | Admin | All orders (populated customer) |
| PATCH | `/api/orders/:id/status` | Admin | `Placed` → `Confirmed` → `Shipped` → `Delivered` or `Cancelled` (restores stock) |

## Data & Brand Reference

- `server/seed.js` reads `C:\INTERSHIP\Thanima\src\data\catalog.js` at seed time (via text evaluation of its exported literals) to load all 19 products and editorial reviews. It never writes to that folder.
- `client/src/data/brand.js` mirrors brand constants (hero, categories, editorial images, testimonials, USP features) from the same reference file.
- `client/src/styles/tokens.css` mirrors the design tokens from `C:\INTERSHIP\Thanima\src\styles\tokens.css`.

## Notes

- This is a demo store: UPI and Card payments are simulated and marked **Paid** immediately; COD orders stay **Pending**.
- Order creation validates stock and computes all line prices from the database, so client-tampered prices are ignored.
- Cancelling an order restores product stock.
- Do not commit `server/.env`; use `server/.env.example` for real deployments with a strong `JWT_SECRET`.
