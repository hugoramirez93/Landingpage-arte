# Atelier — Art Gallery E-commerce

An elegant, production-ready landing page and e-commerce site for selling original art paintings. Built with vanilla JavaScript, Node.js, SQLite, and Stripe Checkout.

## Architecture

```
Frontend (HTML + CSS + JS)  ←→  Backend (Express + SQLite)  ←→  Stripe Checkout
```

- **Frontend**: Static HTML served by Express. No build step. SEO-friendly.
- **Backend**: Node.js + Express. Lightweight REST API.
- **Database**: SQLite via `better-sqlite3`. Zero-config, portable.
- **Payments**: Stripe Checkout. PCI-compliant. No card data touches the server.
- **Admin auth**: HTTP-only cookie sessions with bcrypt password hashing.

## Quick Start

### 1. Prerequisites

- Node.js 18+ (LTS recommended)
- A [Stripe account](https://dashboard.stripe.com/register) (free to create)

### 2. Install dependencies

```bash
cd backend
npm install
```

### 3. Configure environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 4242) |
| `SESSION_SECRET` | Random string (min 32 chars) for signing session cookies |
| `ADMIN_USERNAME` | Admin login username (default: admin) |
| `ADMIN_PASSWORD` | Admin login password (default: changeme — change it!) |
| `STRIPE_SECRET_KEY` | Your Stripe secret key (`sk_test_...`) |
| `STRIPE_PUBLISHABLE_KEY` | Your Stripe publishable key (`pk_test_...`) |
| `PUBLIC_URL` | Your public URL (e.g. http://localhost:4242) |

### 4. Seed sample data (first run only)

```bash
cd backend
node seed.js
```

This creates the admin user and inserts 6 sample paintings with placeholder images from Unsplash.

### 5. Start the server

```bash
cd backend
npm start        # or: node server.js
```

For development with auto-restart:

```bash
node --watch server.js
```

### 6. Open in browser

- **Public gallery**: http://localhost:4242/
- **Cart**: http://localhost:4242/cart.html
- **Admin login**: http://localhost:4242/admin/login.html

Default admin credentials: `admin` / `changeme`

## Project Structure

```
/
├── index.html               # Public landing / gallery page
├── cart.html                # Shopping cart
├── success.html             # Payment success page
├── cancel.html              # Payment cancellation page
├── styles/
│   └── main.css             # Design system (typography, grid, components)
├── scripts/
│   ├── cart.js              # Cart state management (localStorage)
│   ├── main.js              # Home page logic (gallery, modal)
│   └── cart-page.js         # Cart page logic (summary, checkout)
├── admin/
│   ├── login.html           # Admin sign-in page
│   ├── dashboard.html       # Admin panel (CRUD)
│   ├── admin.css            # Admin-specific styles
│   └── admin.js             # Admin CRUD logic, image upload, validation
├── backend/
│   ├── server.js            # Express server entry point
│   ├── db.js                # SQLite schema + initialization
│   ├── seed.js              # Sample data seeder
│   ├── .env.example         # Environment template
│   ├── package.json
│   ├── middleware/
│   │   └── auth.js          # Session management + auth guard
│   ├── routes/
│   │   ├── products.js      # Product CRUD API
│   │   ├── auth.js          # Admin login/logout API
│   │   ├── upload.js        # Image upload via multer
│   │   └── checkout.js      # Stripe Checkout session creation
│   ├── uploads/             # Uploaded product images (gitignored)
│   └── data/                # SQLite database file (gitignored)
├── assets/images/           # Static images
├── .gitignore
└── README.md
```

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | — | Health check |
| GET | `/api/products` | — | List available products |
| GET | `/api/products?all=1` | Yes | List all products (admin) |
| GET | `/api/products/:id` | — | Get single product |
| POST | `/api/products` | Yes | Create product |
| PUT | `/api/products/:id` | Yes | Update product |
| PATCH | `/api/products/:id` | Yes | Toggle available/featured |
| DELETE | `/api/products/:id` | Yes | Delete product |
| POST | `/api/auth/login` | — | Admin login |
| POST | `/api/auth/logout` | — | Admin logout |
| GET | `/api/auth/me` | — | Check session status |
| POST | `/api/upload/image` | Yes | Upload image (multipart) |
| POST | `/api/checkout/create-session` | — | Create Stripe Checkout session |
| GET | `/api/checkout/verify/:sessionId` | — | Verify payment status |

## Stripe Checkout Setup

1. Create a [Stripe account](https://dashboard.stripe.com/register) (2 minutes).
2. Go to **Developers → API keys**.
3. Copy your **Secret key** (`sk_test_...`) and **Publishable key** (`pk_test_...`).
4. Paste them into `backend/.env`.
5. For **test mode**, use Stripe test card `4242 4242 4242 4242` with any future expiry and any CVC.
6. For **live mode**, activate your Stripe account and switch to live keys.

> ⚠️ Never commit `.env` or expose `STRIPE_SECRET_KEY` to the frontend.

## Adding / Editing Products

### Via Admin Panel (recommended)

1. Go to http://localhost:4242/admin/login.html
2. Sign in with `admin` / `changeme`
3. Click **New painting** to add a product
4. Fill in name, description, price, and image
5. Upload images by clicking the upload area or pasting a URL
6. Mark as available/featured as needed
7. Click **Save painting**

### Via API (programmatic)

```bash
# Add product
curl -X POST http://localhost:4242/api/products \
  -H "Content-Type: application/json" \
  -H "Cookie: sid=YOUR_SESSION_ID" \
  -d '{"name":"New Work","description":"Oil on canvas","price":1200,"currency":"eur","imageUrl":"https://..."}'

# List products
curl http://localhost:4242/api/products
```

## Security

- Admin passwords are hashed with bcrypt (12 rounds).
- Session cookies are HTTP-only, same-site Lax, and expire after 7 days.
- Login endpoint is rate-limited (10 attempts per 15 minutes per IP).
- File uploads are validated by MIME type and limited to 8 MB.
- Payment keys exist only server-side in `.env`.
- All forms are validated client-side and server-side.

## Scaling

If the gallery grows beyond ~100k products or requires concurrent admin users, migrate from SQLite to PostgreSQL by replacing `better-sqlite3` with `pg` — the SQL is mostly standard.

## License

Project template for educational and commercial use.
