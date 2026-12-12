# Student OS 🚀

> **Plan. Execute. Track. Compete. Improve.**

Student OS is a student-focused productivity execution platform that unifies habit tracking, daily task planning, focus sessions, and transparent consistency analytics.

## Business Model
- **Pricing:** Freemium + prepaid access passes (1 Month: ₹99, 3 Months: ₹249, 6 Months: ₹449)
- **Access Model:** Usable free tier with prepaid passes for extended depth

---

## Architecture Overview

Student OS is split into cleanly separated frontend and backend environments:

```
student-os/
├── .gitignore
├── README.md
├── client/                     # Frontend (React + Vite + Tailwind CSS)
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/         # ProtectedRoute, UI components
│   │   ├── context/            # AuthContext provider
│   │   ├── hooks/              # useAuth & custom hooks
│   │   ├── layouts/            # RootLayout, AppLayout, AuthLayout
│   │   ├── pages/              # 11 Placeholder pages (Landing, Login, Today, etc.)
│   │   ├── services/           # Axios HTTP client
│   │   ├── utils/              # Constants & utilities
│   │   ├── App.jsx             # React Router routing configuration
│   │   ├── index.css           # Tailwind CSS & global styling
│   │   └── main.jsx            # React root mount
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
└── server/                     # Backend (Node.js + Express + Mongoose)
    ├── src/
    │   ├── config/             # Environment & DB connection
    │   ├── controllers/        # Request handlers (Health, etc.)
    │   ├── middleware/         # Centralized error handler, rate limiter
    │   ├── models/             # Mongoose database models (Step 2)
    │   ├── routes/             # Health & feature routes
    │   ├── services/           # Business logic services
    │   ├── utils/              # Backend helper utilities
    │   └── app.js              # Express app setup (Helmet, CORS, Rate Limit)
    ├── .env.example
    ├── package.json
    └── server.js               # Server entrypoint
```

---

## Tech Stack

### Frontend
- **Framework:** React 19 + Vite
- **Styling:** Tailwind CSS (v4)
- **Routing:** React Router v7
- **HTTP Client:** Axios
- **Icons:** Lucide React
- **Data Visualization:** Recharts

### Backend
- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js
- **Database:** MongoDB & Mongoose
- **Security:** Helmet, CORS, express-rate-limit
- **Authentication Prep:** JWT, cookie-parser, bcryptjs
- **Environment:** dotenv

---

## Environment Variables

### Backend (`server/.env`)
| Variable | Description | Default |
|---|---|---|
| `PORT` | HTTP server port | `5000` |
| `NODE_ENV` | Environment mode (`development`/`production`) | `development` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/habitflow` |
| `JWT_SECRET` | Secret key for signing authentication tokens | - |
| `CLIENT_URL` | Allowed client origin for CORS | `http://localhost:5173` |

### Frontend (`client/.env`)
| Variable | Description | Default |
|---|---|---|
| `VITE_API_URL` | Base API URL | `http://localhost:5000/api` |

---

## Getting Started

### 1. Run Backend Server
```bash
cd server
npm install
npm run dev
```
Health endpoint: `http://localhost:5000/api/health`

### 2. Run Frontend Client
```bash
cd client
npm install
npm run dev
```
Access the client app at `http://localhost:5173`
