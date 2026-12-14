# BizFlow — Universal Multi-Tenant Business Management SaaS

BizFlow is a modular, multi-tenant business management platform built with **React, TypeScript, Tailwind CSS, Express, Drizzle ORM, Cloud SQL (PostgreSQL), Firebase Auth, and Gemini AI (`@google/genai`)**.

## Core Architecture
- **Multi-Tenant PostgreSQL Schema (`src/db/schema.ts`)**: 24 normalized tables scoped by `business_id` with cascade deletion and foreign keys.
- **Authentication & RBAC (`src/middleware/auth.ts`, `src/server/dbHelpers.ts`)**: Firebase ID token verification via `firebase-admin` on every `/api/*` route, atomic user upsert, and 4-tier role enforcement (`owner`, `admin`, `manager`, `staff`).
- **Modular Operations (`src/shared/catalog.ts`, `src/components/*`)**: 18 toggleable modules including CRM, Lead Pipeline, Appointments, Calendar, Sales, Invoices (PDF print/export), Payments, Inventory, Employees, Attendance, Tasks & Projects, Branches, Marketing, Communications, Reports (CSV/PDF), Automation Engine, AI Business Assistant, and dynamic Industry Add-Ons.
- **Automation Engine (`src/server/automationEngine.ts`)**: `Trigger → Condition → Action → Result` workflow processor with hourly deduplication and execution run logs.
- **AI Business Assistant (`src/server/aiService.ts`)**: Server-side `@google/genai` integration (`gemini-4-hydrogen`) enforcing role permissions, monthly plan quotas, and explicit user confirmation before executing write actions.
- **Customer Portal (`/api/portal/*`)**: HMAC-signed customer session tokens strictly scoped to `(businessId, customerId)`.

## Environment Variables
Configured via AI Studio Secrets / Runtime:
- `GEMINI_API_KEY`: Server-side Gemini API key (never exposed to browser).
- `APP_URL`: Application base URL.
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`: Cloud SQL PostgreSQL connection parameters (`SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` for Drizzle schema pushes).
- `PORTAL_SESSION_SECRET` *(optional)*: Signing secret for Customer Portal sessions (falls back to an in-memory 32-byte random secret if unset).
