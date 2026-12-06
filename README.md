# Sahulat: one app for everyday services

**FemHack 2026 · MWAD Final · Batch 18.** A full-stack, secure services marketplace built with MERN and Socket.IO.
Customers book home, health, bills and education services. Providers manage jobs in real time. Admins run the marketplace.
**Every sensitive action is checked on the backend by role and ownership.**

| Folder | What it is |
|---|---|
| `client/` | **Frontend**: React + Vite, Tailwind CSS v4, React Router, Context API, Axios, React Hook Form, socket.io-client |
| `server/` | **Backend**: Node.js + Express REST API, MongoDB + Mongoose, JWT, bcrypt, Socket.IO, Multer + Cloudinary |
| `docs/` | Postman collection (`Sahulat.postman_collection.json`) and architecture / lifecycle / payment diagrams (PNG) |

---

## 1. Quick start

Requirements: Node 18+ and MongoDB (local or Atlas).

```bash
# Backend
cd server
cp .env.example .env          # Windows: copy .env.example .env  -> set MONGO_URI, JWT_SECRET, Cloudinary keys
npm install
npm run seed                  # imports the Sahulat Data Pack + demo accounts (wipes the DB)
npm run dev                   # http://localhost:5000/api/health

# Frontend (second terminal)
cd client
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173
```

### Demo accounts (created by `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | admin@sahulat.pk | Admin@123 |
| Customer (wallet PKR 20,000) | customer@sahulat.pk | Customer@123 |
| Provider, verified (AC Repair: DHA, Clifton, PECHS, Gulshan) | provider@sahulat.pk | Provider@123 |
| Provider, pending verification | pending.provider@sahulat.pk | Provider@123 |

The 1,200 imported customers and 180 imported providers from the Data Pack can log in with `Sahulat@123`
(provider emails follow `firstname.lastname.p0XXX@sahulat.pk`, e.g. `usman.malik.p0127@sahulat.pk`; customer emails are in `customers.csv`).
**The login page has a "Demo accounts" panel: one click logs in as any listed admin, customer or provider.**
`npm run verify-all` (server) marks every pending provider as verified, which helps for demos.
Admin sign-up needs `ADMIN_INVITE_CODE` from `server/.env`. The login page has one-click demo buttons.

### Live demo script (one booking from request to completion)
1. **Window A:** log in as the customer. **Window B** (incognito): log in as the provider.
2. Customer: *Book a service* → **AC Repair** → area **DHA** → **Book now** on *Bilal Ahmed* (Verified) → confirm.
3. Provider window: a toast and the 🔔 badge show **"New job request"** instantly. Click **Accept job**.
4. Customer window: the status tracker updates live. Click **Pay now** (wallet). Then try **"Test: resend the same payment request"**: the server answers *replayed*, and no second charge is made.
5. Provider: **Start travelling → Start work → Mark completed**. The customer sees each step live, and the history is saved with who changed it and when.
6. Customer: **View receipt**. The QR code opens the public tracking page.
7. Admin: Dashboard (by status, category, area, month; revenue). Then **Providers → Pending → Verify / Reject**.

---

## 2. Architecture

![Architecture](docs/architecture.png)

The same diagram as Mermaid source (it renders on GitHub):

```mermaid
flowchart LR
  subgraph Browser["Browser: React + Vite (client)"]
    UI["Pages: Home, Auth, Services, Booking, Receipt,<br/>Provider Jobs, Admin Dashboard, Profile"]
    AX["Axios + JWT interceptor"]
    SC["socket.io-client, auth token"]
    UI --> AX
    UI --> SC
  end

  subgraph API["Node.js + Express (server)"]
    MW["protect → authorize role → loadAndAuthorize owner"]
    CT["Controllers: auth, services, providers,<br/>bookings, wallet, notifications, admin"]
    SV["Services: walletService - idempotent,<br/>notificationService - save + emit"]
    IO["Socket.IO server<br/>JWT io.use + private rooms"]
    MW --> CT --> SV
    SV --> IO
  end

  DB[("MongoDB<br/>User, ProviderProfile, Service, Booking,<br/>Transaction, Notification, Counter")]
  CL[("Cloudinary<br/>CNIC and certificates")]

  AX -- "REST /api" --> MW
  SC <-- "WebSocket events" --> IO
  CT --> DB
  SV --> DB
  CT -- "Multer buffer → upload_stream" --> CL
```

### Booking lifecycle (state machine, enforced in `models/Booking.js` + controller)

```mermaid
stateDiagram-v2
  [*] --> Requested: customer creates SH-2026-0001
  Requested --> Accepted: provider
  Accepted --> OnTheWay: provider
  OnTheWay --> InProgress: provider
  InProgress --> Completed: provider
  Requested --> Cancelled: customer / provider / admin
  Accepted --> Cancelled: customer / provider / admin
  OnTheWay --> Cancelled: provider / admin
  Completed --> [*]
  Cancelled --> [*]
```

### Idempotent wallet payment (`services/walletService.js`)

```mermaid
sequenceDiagram
  participant C as Customer app
  participant A as API
  participant DB as MongoDB
  C->>A: POST /wallet/pay/:id  (Idempotency-Key: K)
  A->>DB: Transaction with (user, K)?
  alt key seen before
    A-->>C: 200 replayed (first receipt, no charge)
  else new key
    A->>DB: lock booking Unpaid → Processing (atomic)
    A->>DB: debit wallet only if balance ≥ price (atomic $inc)
    A->>DB: insert Transaction (unique user+key, unique booking payment)
    A->>DB: booking → Paid
    A-->>C: 201 receipt
  end
```

---

## 3. Security model (backend)

| Layer | Where | What it guarantees |
|---|---|---|
| Passwords | `models/User.js` | bcrypt hash in `pre('save')`; `select: false`; removed by `toJSON` |
| Authentication | `middleware/auth.js → protect` | Valid JWT; user re-loaded from DB, so a deleted or deactivated user is blocked at once |
| RBAC | `authorize('Admin')` etc. | Role allowed on the route (403 otherwise) |
| Ownership | `loadAndAuthorize(Model, owners)` | Only the booking's customer or provider (or an admin) can read or change it; 404 for unknown ids |
| Role rules | `bookingController.checkRolePermission` | Customer can only cancel before "On the way"; admin can only cancel; provider moves the job forward |
| Data scoping | `listBookings`, notifications | Queries always include `customer/provider/user = req.user._id` |
| Admin sign-up | `authController.register` | Needs `ADMIN_INVITE_CODE`, compared in constant time |
| Mass assignment | register / updateMe | Whitelisted fields only; the client can never set role, wallet or isActive |
| Sockets | `sockets/index.js` | JWT checked in `io.use()`; server-chosen private rooms |
| Uploads | `middleware/upload.js` | JPG/PNG/WEBP/PDF only, 5 MB, 2 files |
| Secrets | `.gitignore` | `.env` never committed; `.env.example` provided |

### Data integrity
* **Immutable status history:** fields are `immutable`; a snapshot compare in `pre('save')` rejects edits and removals; query middleware allows only `$push` on `statusHistory`; `status` must match the last entry.
* **Tracking numbers:** `Counter` collection with atomic `$inc`, so concurrent bookings never share a number. The numbering continues after the imported data.
* **Race safety:** `optimisticConcurrency` on bookings (two simultaneous updates give 409); atomic wallet debit; the ledger (`Transaction`) is append-only.
* **Slot conflict:** a provider cannot have two active bookings at the same time (409).

---

## 4. API reference

Full collection with test scripts: **`docs/Sahulat.postman_collection.json`**. Import it into Postman and run *1. Auth* first; the tokens are saved automatically.

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | Public (Admin needs invite code) |
| GET / PATCH | `/api/auth/me` | Logged in |
| GET | `/api/services` · `/api/services/:id/providers?area=` | Public |
| POST | `/api/providers/apply` (multipart: `cnic`, `certificate`) | Provider |
| GET | `/api/providers/me` | Provider |
| POST | `/api/bookings` | Customer |
| GET | `/api/bookings?status=&category=&area=&paymentStatus=&search=&from=&to=&page=` | Role-scoped |
| GET | `/api/bookings/:id` | Owner customer / provider / admin |
| PATCH | `/api/bookings/:id/status` `{status, note}` | Role + ownership + state machine |
| GET | `/api/bookings/track/:trackingNumber` | Public, limited fields |
| GET | `/api/wallet` | Customer |
| POST | `/api/wallet/pay/:bookingId` + header `Idempotency-Key` | Customer (owner) |
| POST | `/api/wallet/topup` | Customer |
| GET | `/api/wallet/receipt/:bookingId` | Owner customer / provider / admin |
| GET | `/api/notifications` · `/unread-count` | Logged in (own only) |
| PATCH | `/api/notifications/:id/read` · `/read-all` | Logged in (own only) |
| GET | `/api/admin/analytics?from=&to=&category=&area=` | Admin |
| GET | `/api/admin/providers?status=&category=&area=&search=` | Admin |
| PATCH | `/api/admin/providers/:id/verify` `{decision, reason}` | Admin |
| PATCH | `/api/admin/users/:id/active` | Admin |

**Socket events (server → client):** `booking:updated`, `notification:new`, `notification:count`.

---

## 5. Data

The synthetic **Sahulat Data Pack** (`server/src/seed/data/`) gives 17 services in 4 categories, 12 Karachi areas, 1,200 customers, 180 providers, 8,073 bookings and their payments.
Data Pack statuses are mapped to the task paper's statuses: `Pending → Requested`, `No-show → Cancelled`. Imported bookings get a rebuilt status history marked "Imported from Sahulat Data Pack".
**Revenue (simulated)** = sum of the prices of paid bookings. "Live wallet" revenue = wallet payments minus refunds made through the API.

Policies used from `sahulat_policies_faq.md`: free cancellation up to 2 hours before the slot, then a PKR 200 fee for Home Services when the customer cancels (refund minus the fee); prices stay within the published range; only verified providers can be booked.

## 6. Stretch goals done
* QR code on each receipt that opens the public tracking page (limited info).
* Duplicate-payment protection in the UI as well: a double click sends only one request and shows a popup; a repeated key returns the first receipt.
* Slot-conflict prevention for providers.
* Wallet top-up, refunds on cancellation, late-cancel fee from policy.

## 9. Deployment (Vercel)

Both apps deploy to Vercel as **two projects** from the same GitHub repo, with the database on **MongoDB Atlas** and files on **Cloudinary**.

| Project | Root directory | Environment variables |
|---|---|---|
| API | `server` | `MONGO_URI` (Atlas), `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_INVITE_CODE`, `CLOUDINARY_*`, `CLIENT_URL` (= frontend URL), `DEFAULT_WALLET_BALANCE` |
| Web | `client` | `VITE_API_BASE=https://<api>.vercel.app/api`, `VITE_ENABLE_SOCKET=false` |

* `server/api/index.js` is the serverless entry (it re-uses one cached MongoDB connection). `server/vercel.json` sends every path to it.
* `client/vercel.json` rewrites every path to `index.html`, so React Router pages survive a refresh.
* Seed Atlas once from your laptop: put the Atlas URI in `server/.env` and run `npm run seed`.

**Real-time on Vercel:** serverless functions cannot keep WebSocket connections open. With `VITE_ENABLE_SOCKET=false`, the frontend switches to **polling**: every 5 seconds it asks `GET /api/notifications`, shows new notifications as toasts, and refreshes the open page.
On a long-running server (local `npm run dev`, Render, Railway) the full **Socket.IO** mode runs: JWT-authenticated sockets and instant push. The client also falls back to polling automatically whenever the socket disconnects.

## 7. Known limitations (honest notes)
* On Vercel, uploads require Cloudinary keys (there is no permanent disk). Locally, if the Cloudinary keys are left as placeholders, documents are stored in `server/uploads/` and served locally (a warning is printed at startup). With real keys they go to Cloudinary.
* Wallet operations use atomic single-document updates plus compensation instead of MongoDB multi-document transactions, so they also work on a standalone local MongoDB.
* Reviews, CSV/PDF export and a full availability calendar are not implemented.
* Payment is simulated; there is no real money.
* The help chat ("Sahulat Assistant") is a rule-based FAQ bot built on `sahulat_policies_faq.md` plus live tracking lookups. It is not an AI model.

## 8. AI tools declaration
As the event rules require: this project was built with help from **Claude (Anthropic)**, an AI coding assistant, for code generation and explanations.
I reviewed all of the code and can explain every part.
