# 🚀 VerdanaAI Deployment Guide

This guide provides the exact steps to deploy the **VerdanaAI** (FairScan) full-stack application to production using **Fly.io** for the backend and **Vercel** for the frontend.

## 1. Prerequisites
- [Fly.io CLI](https://fly.io/docs/hands-on/install-flyctl/) installed and logged in (`fly auth login`).
- [Vercel CLI](https://vercel.com/docs/cli) installed and logged in (`vercel login`).
- A production Postgres database (e.g., Fly Postgres, Supabase, or Neon).
- A production Redis instance (e.g., Upstash).

---

## 2. Backend Deployment (Fly.io)

### Step A: Initialize Fly App
Run this in the root directory:
```powershell
fly launch --no-deploy
```

### Step B: Set Production Secrets
Replace the placeholders with your actual production credentials:
```powershell
# Core Secrets
fly secrets set DATABASE_URL="postgresql://user:pass@host:5432/db_name"
fly secrets set REDIS_URL="redis://:pass@host:6379/0"
fly secrets set GEMINI_API_KEY="your-gemini-key"

# Security (Generate strong random keys)
fly secrets set SECRET_KEY="generate_a_random_string_here"
fly secrets set JWT_SECRET="generate_another_random_string_here"

# CORS (Your Vercel URL)
fly secrets set ALLOWED_ORIGINS="https://your-app.vercel.app"
```

### Step C: Deploy
```powershell
fly deploy
```

---

## 3. Frontend Deployment (Vercel)

### Step A: Configure Environment Variables
In the Vercel Dashboard for your project, add the following environment variable:

| Key | Value |
| :--- | :--- |
| `VITE_API_URL` | `https://fairscan-api.fly.dev` (Your Fly.io URL) |

### Step B: Deploy via CLI
Run this inside the `frontend/` directory:
```powershell
cd frontend
vercel --prod
```

---

## 4. Post-Deployment Verification

1. **Backend**: Visit `https://your-fly-app.fly.dev/docs` to verify the Swagger UI is loading.
2. **Frontend**: Open your Vercel URL and check the Network tab in DevTools to ensure API calls are hitting the Fly.io backend.
3. **Database**: Check the backend logs (`fly logs`) to ensure it connected to Postgres successfully.

## 🛠️ Maintenance & Troubleshooting
- **Logs**: `fly logs` for backend issues.
- **Scaling**: `fly scale count 2` to add more instances.
- **Database Migrations**: The app currently uses `models.Base.metadata.create_all(bind=engine)`, which will automatically create tables on first run. For future changes, consider using `alembic`.
