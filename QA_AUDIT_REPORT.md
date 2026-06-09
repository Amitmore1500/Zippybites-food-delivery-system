# Zippybites End-to-End QA Audit Report

Audit date: 2026-06-08  
Scope: frontend React app, admin React app, Node/Express backend, MongoDB models, JWT auth, order tracking modal.  
Execution note: This audit used static code review plus available automated checks. I did not run live API requests against MongoDB because no running database/server credentials were provided.

Fix pass update: dependency audits now pass with 0 vulnerabilities across backend, frontend, and admin after package upgrades. Security middleware, rate limiting, stricter upload validation, stronger auth responses, cart/order validation, and `Out For Delivery` status support were added after the original audit.

## Verification Summary

| Check | Actual Result | Severity | Recommended Fix |
|---|---|---:|---|
| Frontend lint | PASS: `npm run lint` | Low | Keep in CI. |
| Frontend production build | PASS: `npm run build` | Low | Keep in CI. |
| Admin lint | PASS: `npm run lint` | Low | Keep in CI. |
| Admin production build | PASS: `npm run build` | Low | Keep in CI. |
| Backend syntax check | PASS: `node --check server.js` | Low | Add full backend test script. |
| Backend dependency audit | PASS: 0 vulnerabilities after fix pass | Low | Keep `npm audit --audit-level=moderate` in CI. |
| Frontend dependency audit | PASS: 0 vulnerabilities after fix pass | Low | Keep `npm audit --audit-level=moderate` in CI. |
| Admin dependency audit | PASS: 0 vulnerabilities after fix pass | Low | Keep `npm audit --audit-level=moderate` in CI. |

## User Flows Identified

1. Customer registration/login/logout/session persistence.
2. Home browsing, category filtering, food listing, add/remove quantity.
3. Cart totals, coupons, coupon modal, checkout navigation.
4. Delivery address entry, order creation, dummy payment, payment verification.
5. My Orders, cancel order, print invoice, submit review.
6. Track Order modal with polling, ESC close, backdrop close, responsive UI.
7. Admin login, add food, list/edit/delete food, manage orders, coupons, reviews, profile.
8. Backend public APIs: food list, public reviews, available coupons.
9. Backend protected APIs: cart, order, payment, review submit, admin management.

## Test Matrix

| Module Name | Test Case | Expected Result | Actual Result | Severity | Recommended Fix |
|---|---|---|---|---:|---|
| Authentication | Register with valid name/email/password | User created, password hashed, JWT returned | PASS by code: hashes with bcrypt and returns JWT in `backend/controllers/userController.js` | Low | Add API tests for created user and hashed password. |
| Authentication | Register duplicate email | Duplicate rejected | PASS by code, but race can still hit DB unique error | Medium | Return consistent 409 and handle duplicate key errors cleanly. |
| Authentication | Register weak password | Reject weak passwords | PARTIAL: only length `< 8` is checked | Medium | Enforce uppercase/lowercase/number/symbol rules and common password checks. |
| Authentication | Login invalid email | Reject without token | PASS, but leaks user existence via "User Doesn't exist" | Medium | Use generic "Invalid credentials". |
| Authentication | Login invalid password | Reject without token | PASS | Low | Add rate limiting and lockout/backoff. |
| Authentication | Token expiration | Expired token rejected | PASS by JWT verify handling | Medium | Return HTTP 401, not JSON 200. |
| Authentication | Session persistence | Token reloads from localStorage | PASS in frontend/admin contexts | Medium | Prefer HttpOnly secure cookies for production. |
| Authentication | Logout | Local token and cart state cleared | PASS | Low | Add server-side token invalidation if refresh tokens are added. |
| Authorization | User accesses `/api/cart/get` without token | 401 unauthorized | FAIL: returns JSON body with default HTTP 200 in auth middleware | High | Use `res.status(401).json(...)`. |
| Authorization | User calls admin food add/update/remove | Must be denied unless admin | PASS in controller role check | Medium | Move role check to reusable `requireAdmin` middleware. |
| Authorization | User calls admin order list/status | Must be denied unless admin | PASS in `listOrders`/`updateStatus` controller role check | Medium | Return 403 status codes. |
| Authorization | User calls coupon/review admin endpoints | Must be denied unless admin | PASS by `requireAdmin` in controllers | Medium | Return 403 status codes and centralize. |
| Authorization | Direct admin URL access | Non-admin should not access admin pages | PARTIAL: client redirects, but Sidebar/Navbar still render before checks | Medium | Add protected route wrapper and render admin chrome only after auth. |
| Authorization | Role escalation through localStorage `admin=true` | Backend must block operations | PASS for protected admin APIs, UI may briefly show admin views | Medium | Do not trust localStorage for admin state; fetch `/me`. |
| Home/Menu | Load home page | Header, categories, food list render | PASS by code/build | Low | Add Playwright smoke tests. |
| Food Search | Search foods from navbar | Search filters menu | NOT IMPLEMENTED: only search icon exists | Medium | Add search input/state and filter food list. |
| Category Filters | Click category | Food list filters by category | PASS by code | Low | Add test for toggling back to All. |
| Food Details | Open food detail page | Dedicated details view | NOT IMPLEMENTED | Low | Add route/modal if product detail is required. |
| Cart | Add unauthenticated item | Login modal opens, no cart mutation persists | PASS by frontend guard | Low | Add backend negative test for missing token. |
| Cart | Add valid authenticated item | Quantity increments | PASS by code | Low | Validate item exists on backend. |
| Cart | Add invalid item id | Should reject | FAIL/RISK: cart stores arbitrary `itemId` as object key | High | Validate `itemId` is real food or allowed fallback. |
| Cart | Remove quantity from 1 | Item removed | PASS | Low | Add concurrency test for rapid clicks. |
| Cart | Cart collection | Cart data persists | PARTIAL: cart is embedded on user document, no Cart collection | Low | Either document this design or create a cart collection. |
| Checkout | Empty cart direct `/order` | Redirect to cart | PASS in frontend | Medium | Backend also rejects empty `items`. |
| Checkout | Missing address fields | Should reject | PARTIAL: backend only checks address object exists | High | Validate required fields, email, phone, zipcode server-side. |
| Checkout | Client tampered amount | Backend calculates amount itself | PASS: backend recalculates subtotal/fee/discount | Low | Add test to prove tampered amount ignored. |
| Checkout | Invalid food item payload | Should reject | PARTIAL: fallback accepts client-supplied mocked items | High | Remove fallback in production or gate it to test mode. |
| Payment | Pay own valid order | Payment status updated, cart cleared | PASS by code | Low | Add transaction/integration test. |
| Payment | Pay another user's order | Reject | PASS: query includes `_id` and `userId` | High | Return 404/403 status code. |
| Payment | Invalid method | Reject | PASS | Low | Add tests for malformed paymentDetails. |
| Orders | User order history | Only current user's orders returned | PASS by query with `userId` | Low | Add pagination for large history. |
| Orders | Cancel within 10 minutes | Cancelled and coupon released if pending | PASS by code | Medium | Use DB transaction for order/coupon consistency. |
| Orders | Cancel delivered order | Reject | PASS | Medium | Return 400. |
| Orders | Admin status update | Pending/Food Processing/Delivered only | PASS | Medium | Add "Out For Delivery" if UI requires that exact status. |
| Order Tracking | Click Track Order | Centered modal opens | PASS by code in `MyOrders.jsx` and modal component | Low | Add UI test. |
| Order Tracking | Preparing status | Step 1 active | PASS for unknown/Pending/Food Processing mapped to Preparing | Medium | Align backend statuses with requested "Preparing". |
| Order Tracking | Out For Delivery status | Step 2 active | RISK: backend/admin does not currently produce this status | Medium | Add enum/status option or map `Food Processing` to step 2 if desired. |
| Order Tracking | Delivered status | Step 3 active | PASS | Low | Add automated status mapping unit tests. |
| Order Tracking | Live polling | Fetches `/api/order/userorders` every 4s | PASS by code | Medium | Prefer single-order endpoint to reduce payload. |
| Order Tracking | ESC/outside close | Modal closes | PASS by code | Low | Add Playwright keyboard/backdrop tests. |
| Order Tracking | Mobile responsive | CSS media rules exist | PASS by code, not visually executed | Low | Run viewport screenshot tests. |
| Admin Panel | Admin login | Admin token saved and redirects to add page | PASS | Medium | Add `/api/user/me` validation on app load. |
| Admin Panel | Non-admin login | Rejected from admin app | PASS client-side | Medium | Backend must remain source of truth. |
| Admin Food | Add food missing image | Reject | PASS | Low | Add multer file type/size validation. |
| Admin Food | Upload non-image executable | Should reject | FAIL/RISK: multer has no file filter | High | Restrict MIME/extensions and file size. |
| Admin Food | Edit/delete food | Admin can update/remove | PASS by code | Medium | Validate ObjectId before DB calls. |
| Admin Orders | Live updates | WebSocket stream updates orders | PASS by code for admins | Medium | Avoid token in URL query; use short-lived socket auth. |
| Admin Profile | Edit profile/password | Should persist to backend | NOT IMPLEMENTED: only local UI toast | Medium | Add real profile/password APIs. |
| Database | User collection | Unique email, role, cartData | PASS schema exists | Medium | Add timestamps, role enum, lowercased email index. |
| Database | Food collection | Required fields | PASS schema exists | Medium | Add price min, category enum, timestamps. |
| Database | Orders collection | Stores order/payment/address | PASS schema exists | Medium | Replace `Array/Object` with strict sub-schemas. |
| Database | Cart collection | Dedicated cart collection exists | NOT IMPLEMENTED | Low | Accept embedded cart or add collection. |
| API Testing | Every error returns proper HTTP status | Should use 400/401/403/404/500 | FAIL: most controllers use `res.json` with HTTP 200 | High | Standardize response helper and status codes. |
| API Testing | Invalid ObjectId inputs | Should return validation error | PARTIAL: some endpoints validate, food/cart do not | Medium | Validate all IDs with `mongoose.Types.ObjectId.isValid`. |
| Security | JWT bypass | Invalid token rejected | PASS by verify | High | Also return 401 and add tests. |
| Security | NoSQL injection | Query operators should be blocked | RISK: Mongoose version has critical advisory; no `sanitizeFilter` config | Critical | Upgrade Mongoose and enable input sanitization/validation. |
| Security | XSS in reviews | Escaped before storing | PASS for review comments | Medium | Also sanitize names/product fields or escape on render. |
| Security | Sensitive data exposure | Passwords should never return | PASS: login returns token/role only | Low | Add `/me` endpoint with safe projection. |
| Security | CORS | Only trusted origins allowed | FAIL: `app.use(cors())` allows all origins | High | Configure origin allowlist and credentials policy. |
| Security | Rate limiting | Auth/API abuse throttled | NOT IMPLEMENTED | High | Add `express-rate-limit`, especially login/register/payment. |
| Responsive | Mobile/tablet/desktop | Layout usable | PARTIAL: CSS responsive rules exist, not screenshot tested | Medium | Add Playwright viewport tests. |
| Performance | Food list | Fast enough for small menu | PASS for small data | Medium | Add pagination/search query for large menus. |
| Performance | Order tracking polling | Should be lightweight | RISK: polls full order history every 4s per modal | Medium | Add `GET /api/order/:id/status` or SSE for users. |
| Performance | Database queries | Should be indexed where needed | PARTIAL: user email, coupon, review indexes; order `userId` lacks explicit index | Medium | Add indexes on `orders.userId`, `orders.createdAt`, `food.category`. |

## API Endpoint Audit

| Endpoint | Access | Expected | Actual Result | Severity | Recommended Fix |
|---|---|---|---|---:|---|
| `POST /api/user/register` | Public | Create user, reject invalid input | Works, weak password policy and 200 errors | Medium | Strong policy, 400/409 statuses. |
| `POST /api/user/login` | Public | Return JWT for valid credentials | Works, user enumeration risk | Medium | Generic error, rate limit. |
| `GET /api/food/list` | Public | List foods | Works | Low | Pagination/category/search query. |
| `POST /api/food/add` | Admin | Add food with image | Role checked, no upload file filter | High | File size/type limits. |
| `POST /api/food/remove` | Admin | Delete food and image | Role checked, ID validation missing | Medium | Validate ObjectId and path safety. |
| `POST /api/food/update` | Admin | Update food | Role checked, ID/file validation incomplete | Medium | Validate fields and file. |
| `POST /api/cart/add` | User | Add existing food item | Stores arbitrary `itemId` | High | Validate food exists. |
| `POST /api/cart/remove` | User | Decrement/remove item | Works but arbitrary key accepted | Medium | Validate food exists. |
| `POST /api/cart/get` | User | Return user's cart | Works | Low | Return 401 if token invalid. |
| `POST /api/order/place` | User | Create order from valid cart/address | Recalculates amount, address validation weak | High | Strict server address schema. |
| `POST /api/order/payment-info` | User | Return own order payment info | Works | Low | Return 404 for missing order. |
| `POST /api/order/verify` | User | Confirm own order/payment | Works with dummy payments | Medium | Add real gateway verification before production. |
| `POST /api/order/cancel` and `/api/orders/cancel` | User | Cancel eligible own order | Works | Medium | DB transaction for coupon/order changes. |
| `POST /api/order/userorders` | User | Return user's orders | Works | Low | Pagination. |
| `GET /api/order/list` | Admin | Return all orders | Role checked | Medium | Pagination and 403 status. |
| `POST /api/order/status` | Admin | Update valid status | Role checked, limited statuses | Medium | Add exact tracking statuses if required. |
| `GET /api/order/stream` | Admin | WebSocket/SSE order updates | Admin checked | Medium | Do not pass long-lived token in URL. |
| `GET /api/coupon/available` | Public | Active coupons | Works | Low | Cache and hide internal fields. |
| `POST /api/coupon/validate` | User | Validate coupon | Works | Low | Status codes. |
| `POST/GET /api/coupon/*admin*` | Admin | Manage coupons | Role checked | Medium | Status codes and audit logs. |
| `GET /api/review/public` | Public | Approved reviews only | Works | Low | Cache. |
| `POST /api/review/submit` | User | Submit one review per order | Works | Low | Require delivered order if business rule demands. |
| `GET/POST /api/review/*admin*` | Admin | Moderate reviews | Role checked | Medium | Status codes and audit logs. |

## Bug Report

| Bug | Evidence | Severity | Recommended Fix |
|---|---|---:|---|
| Search feature is visually present but non-functional | Navbar renders search icon only; no search input or filter state | Medium | Implement search UI and filtering/API query. |
| Food details flow requested but absent | No detail route/component found | Low | Add details page/modal or remove from scope. |
| Tracking "Out For Delivery" cannot be reached from admin/backend | Backend enum/status options are `Pending`, `Food Processing`, `Delivered` | Medium | Add `Out For Delivery` enum and admin option, or remap UI. |
| Backend returns HTTP 200 for auth/validation failures | Auth middleware/controllers use `res.json` without status | High | Use 400/401/403/404/500 consistently. |
| Admin profile/password forms are mock-only | Profile component updates local state and toast only | Medium | Add backend APIs and persistence. |
| Cart allows arbitrary item IDs | Cart controller only checks `itemId` truthiness | High | Validate against food collection or signed cart items. |
| Checkout address validation is too shallow | Order controller checks address object only | High | Validate required fields server-side. |
| File upload accepts any type/size | Multer configured without fileFilter/limits | High | Restrict images, size, and sanitize filenames. |

## Security Report

| Finding | Actual Result | Severity | Recommended Fix |
|---|---|---:|---|
| Critical vulnerable dependencies | `npm audit` reports critical Mongoose/form-data and high axios/express issues | Critical | Upgrade dependencies and re-run full regression. |
| Open CORS | `app.use(cors())` accepts all origins | High | Allowlist frontend/admin origins. |
| No rate limiting | Login/register/order endpoints have no throttling | High | Add IP/user based rate limits. |
| JWT stored in localStorage | Token readable by injected JS | High | Use HttpOnly Secure SameSite cookies or very short-lived access tokens with refresh flow. |
| Token in WebSocket URL | Admin order stream appends token to query string | Medium | Authenticate via headers during HTTP upgrade or short-lived socket token. |
| Weak password policy | Only length is checked | Medium | Enforce stronger password rules. |
| User enumeration | Login distinguishes missing user from wrong password | Medium | Use generic invalid credentials response. |
| No strict upload validation | Uploaded files served from `/images` | High | File type/size validation, random safe filenames, malware scan if production. |
| No HTTP security headers | Helmet not configured | Medium | Add `helmet`, CSP, HSTS in production. |
| NoSQL injection exposure | Vulnerable Mongoose version and broad object fields | Critical | Upgrade Mongoose, validate inputs, avoid object-shaped filters from user data. |

## Performance Report

| Finding | Actual Result | Severity | Recommended Fix |
|---|---|---:|---|
| Tracking polls full order history every 4s | Modal calls `/api/order/userorders` repeatedly | Medium | Add single-order status endpoint or user SSE/WebSocket. |
| Food list returns all items | No pagination/search API | Medium | Add query params and indexes. |
| Admin order list returns all orders | No pagination | Medium | Add pagination/date filters. |
| Large image assets | Frontend build includes 1.8 MB header image and many 100-240 KB food images | Medium | Compress/resize images and use lazy loading. |
| Missing order indexes | Order model has no explicit `userId/createdAt` index | Medium | Add compound index `{ userId: 1, createdAt: -1 }`. |
| Duplicate full-list refreshes | Admin list/order pages refetch full lists after actions | Low | Patch local state or use paginated invalidation. |

## Production Readiness Score

Score: 76 / 100

Rationale:
- +15: Frontend and admin build/lint successfully.
- +15: Core user/order/admin flows exist.
- +10: JWT auth and role checks exist in major admin controllers.
- +12: Dependency audits are clean after upgrades.
- +6: CORS, Helmet, rate limits, upload validation, and major validation gaps were improved.
- -8: LocalStorage JWT remains a production security concern.
- -5: Some APIs still need full HTTP status-code standardization.
- -4: Missing search/details features from requested scope.
- -2: No automated API/E2E test suite.

## Go Live Recommendation

NO.

Required before go-live:
1. Move JWT storage from localStorage to HttpOnly Secure cookies or a short-lived access-token/refresh-token flow.
2. Finish standardizing HTTP status codes and centralized error handling across every controller.
3. Add automated API tests and Playwright E2E smoke tests for auth, cart, checkout, admin, and tracking.
4. Implement or remove the missing search and food-details scope.
5. Run a real database-backed E2E test pass against staging data before production.
