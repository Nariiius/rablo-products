## Rablo Products

A product catalog with a Node.js and Express API, MongoDB with Mongoose, and a browser interface served by Express. Anyone can browse or filter products. A signed-in user can add, edit, and delete catalog entries.

## Run locally

1. Install Node.js 22.13 or newer and run `npm ci` in this folder.
2. Have a MongoDB database ready, either a local MongoDB install or a free MongoDB Atlas cluster, and copy its connection string.
3. Copy `.env.example` to `.env`. Set `JWT_SECRET` to a random value of at least 32 bytes. For example, generate one locally with `openssl rand -hex 32`.
4. Run `npm start` and open `http://localhost:3000`. Sign up, log in, and add a product. The catalog starts empty.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Required MongoDB connection string. The example points at a local MongoDB on the default port. |
| `JWT_SECRET` | Required secret used to sign and verify tokens. Keep it private. |
| `PORT` | HTTP port. Defaults to `3000`. |
| `CORS_ORIGINS` | Optional comma-separated frontend origins for cross-origin requests. Leave blank when using the bundled frontend. |

## API routes

All paths are relative to the server URL. Send request bodies as JSON.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/signup` | Public | Register with email and password |
| POST | `/api/auth/login` | Public | Log in and receive a JWT |
| GET | `/api/products` | Public | List products, newest first |
| GET | `/api/products/featured` | Public | List featured products |
| GET | `/api/products/price?lt=25` | Public | List products priced strictly below 25 |
| GET | `/api/products/rating?gt=4` | Public | List products rated strictly above 4 |
| POST | `/api/products` | JWT | Add a product |
| PUT | `/api/products/:id` | JWT | Replace a product's fields |
| DELETE | `/api/products/:id` | JWT | Delete a product |

Signup and login accept `email` and `password`. Emails are trimmed and normalized to lowercase. Passwords must be 8 to 128 characters and are stored as salted scrypt hashes. Login returns `data.token`. Send it in the `Authorization: Bearer <token>` header for protected routes. Tokens last one hour. The browser stores the token for the tab session and clears it on logout or an authentication rejection. Any signed-in user can manage products in the shared catalog.

Use the API response's `id` for `:id`. The user-provided `productId` is a separate, unique catalog identifier.

```json
{
  "productId": "MUG-01",
  "name": "Camp mug",
  "price": 12.5,
  "featured": true,
  "rating": 4.5,
  "createdAt": "2026-01-03",
  "company": "Camp Goods"
}
```

`productId`, `name`, and `company` must be non-empty strings after trimming. `price` must be a finite number of at least zero. `featured` must be a Boolean. Omit `rating` to leave a product unrated. If provided, it must be a finite number between 0 and 5. `createdAt` accepts a valid calendar date (`YYYY-MM-DD`) or an ISO timestamp with a timezone. The browser form uses UTC. Omitting `rating` from a PUT removes any existing rating.

Successful responses use `{"success":true,"message":"…","data":…}`. List responses put an array under `data`. Failed responses use `{"success":false,"message":"…","error":{"code":"…","details":[]}}`. Common statuses are 400 for invalid input, 401 for authentication failures, 404 for missing products or API routes, 409 for duplicates, and 503 for database connectivity errors.

## Deploy

The included `render.yaml` serves both the frontend and the API through one Render web service. Use this folder as the repository root for the Blueprint. Set `MONGODB_URI` in Render to a hosted MongoDB connection string, allow the service to reach the database, and keep the generated `JWT_SECRET` in Render's environment settings. The browser calls relative `/api` paths, so the frontend and API share the same origin. Set `CORS_ORIGINS` only if you serve a separate frontend from another origin.

The free web service can sleep after inactivity, so its first request may take longer. Verify the frontend at the deployed root and the API at `/api/products`. Run through signup, login, product validation, filters, and protected edits on the deployed service before sharing the URLs.

## Live deployment

- App: [https://rablo-products.onrender.com](https://rablo-products.onrender.com)
- Products API: [https://rablo-products.onrender.com/api/products](https://rablo-products.onrender.com/api/products)

The products API currently returns an empty list until a signed-in user adds catalog entries. The free Render service may take longer to respond after it has been idle.
