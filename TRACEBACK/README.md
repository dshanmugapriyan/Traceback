# TRACEBACK — Intelligent Digital Investigation & Root Cause Analysis Platform

TRACEBACK is a full-stack cybersecurity and incident forensics platform designed for authorized investigators, security analysts, developers, and IT operations teams. It centralizes case management, SHA-256 digital evidence preservation, multi-format log analysis, AI-assisted root cause analysis (with deterministic correlation fallback), interactive timelines, PDF report generation, and append-only audit trails.

---

## Project Architecture

```text
TRACEBACK/
├── Frontend/               # React + Vite + Tailwind CSS + Recharts + Axios (Vercel-ready)
│   ├── src/
│   │   ├── components/     # Navbar, Sidebar, EvidenceViewer, LogAnalyzer, Timeline, RootCauseGraph, ReportViewer, UI primitives
│   │   ├── pages/          # Landing, Login, Register, Dashboard, Investigations, NewInvestigation, InvestigationDetails, Evidence, LogAnalysis, AIAnalysis, Reports, Settings, NotFound
│   │   ├── context/        # AuthContext, ThemeContext
│   │   ├── hooks/          # Custom hooks
│   │   └── services/       # Axios API client & endpoint bindings
│   ├── vercel.json         # SPA rewrite rules
│   └── .env.example
│
└── Backend/                # Node.js + Express + Mongoose + JWT + Multer + Helmet + PDFKit (Render-ready)
    ├── config/             # Startup env validation, MongoDB Atlas connection, configurable AI provider
    ├── controllers/        # Auth, Investigations, Evidence, Logs, AI, Reports, Analytics
    ├── middleware/         # JWT auth, RBAC & ownership enforcement, Multer upload filters, rate limiters, error handling
    ├── models/             # User, Investigation, Evidence, Log, Analysis, AuditLog
    ├── routes/             # REST API route definitions
    ├── services/           # Log parser/anomaly detector, AI/fallback RCA engine, SHA-256 integrity verifier, PDF report generator, audit logger
    ├── tests/              # API integration, service unit, and security/CORS tests
    └── .env.example
```

---

## Key Features & Security Controls

1. **Authentication & RBAC**: JWT authentication, `bcryptjs` (12 salt rounds), and 4 operational roles (`Administrator`, `Investigator`, `Analyst`, `Viewer`) enforced at API level with case ownership/assignment checks.
2. **Digital Evidence Vault**: Preserves uploaded artifacts with UUID-prefixed filenames (never overwriting originals), blocks dangerous executable/script extensions, calculates SHA-256 hashes, verifies integrity against tampering, and logs every access in custody history.
3. **Intelligent Log Analysis**: Parses `.txt`, `.log`, `.csv`, and `.json` files; extracts timestamps; classifies severity and category; deduplicates repeated noise; and runs grounded anomaly detection (only flagging anomalies supported by actual log evidence).
4. **AI-Powered Root Cause Analysis**: Connects to any OpenAI-compatible LLM endpoint exclusively from the backend (`AI_API_KEY` never leaves the server). Treats all uploaded log/evidence text as untrusted data inside delimited boundaries, provides a deterministic local correlation fallback when no API key is set or the upstream provider fails, and marks every finding as requiring human verification.
5. **Interactive Timeline & PDF Reports**: Unified chronological case view and one-click downloadable PDF investigation dossiers generated via `pdfkit`.
6. **Append-Only Audit Trail**: Schema-enforced immutable `AuditLog` tracking login/logout, case updates, evidence custody, analyses, and reports.

---

## Local Setup & Installation

### Prerequisites
- Node.js `>= 18.0.0`
- MongoDB Atlas connection string (or local MongoDB instance)

### 1. Backend Setup

```bash
cd Backend
npm install
cp .env.example .env
```

Edit `Backend/.env` with your configuration:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/traceback?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_64_char_secret
JWT_EXPIRES_IN=7d
AI_API_KEY=your_ai_provider_api_key
AI_MODEL=gpt-4o-mini
AI_BASE_URL=https://api.openai.com/v1
FRONTEND_URL=http://localhost:5173
BACKEND_URL=http://localhost:5000
MAX_FILE_SIZE=10485760
STORAGE_PROVIDER=local
```

Start the backend server:

```bash
npm run dev
```

Run backend test suite:

```bash
npm test
```

### 2. Frontend Setup

```bash
cd Frontend
npm install
cp .env.example .env
```

Set `Frontend/.env` for local development:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend dev server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

---

## REST API Reference

### Health
- `GET /api/health` — API, database, and AI provider readiness check.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user (`Investigator`, `Analyst`, or `Viewer`).
- `POST /api/auth/login` — Authenticate and receive JWT + user profile.
- `POST /api/auth/logout` — Record logout audit event.
- `GET /api/auth/me` — Fetch authenticated user profile.
- `GET /api/auth/users` — List team members (`Administrator`, `Investigator`).
- `PUT /api/auth/users/:id/role` — Update user role/status (`Administrator` only).

### Investigations (`/api/investigations`)
- `GET /api/investigations` — List accessible investigations (filterable by `status`, `severity`, `category`, `search`).
- `POST /api/investigations` — Create investigation (`Administrator`, `Investigator`).
- `GET /api/investigations/:id` — Fetch investigation details.
- `PUT /api/investigations/:id` — Update investigation fields, status, or assignments.
- `DELETE /api/investigations/:id` — Delete investigation (`Administrator` or creating `Investigator`).
- `POST /api/investigations/:id/notes` — Append investigator note.
- `GET /api/investigations/:id/timeline` — Retrieve chronological investigation timeline.

### Digital Evidence (`/api/evidence`)
- `POST /api/evidence/upload` — Upload evidence (`multipart/form-data`: `file`, `investigationId`, `description`).
- `GET /api/evidence/:investigationId` — List evidence for an investigation (also accepts evidence ID).
- `GET /api/evidence/investigation/:investigationId` — Explicit investigation evidence listing.
- `POST /api/evidence/:id/verify` — Re-compute SHA-256 digest and compare against preserved hash.
- `GET /api/evidence/:id/download` — Download preserved evidence file and log custody access.

### Logs (`/api/logs`)
- `POST /api/logs/upload` — Upload and analyze `.txt`, `.log`, `.csv`, or `.json` file.
- `GET /api/logs/:investigationId` — List parsed logs for an investigation.
- `GET /api/logs/detail/:id` — Fetch parsed events with optional `severity`, `search`, `anomaliesOnly` query filters.
- `POST /api/logs/:id/analyze` — Re-run log parsing & anomaly detection.

### AI Analysis (`/api/ai`)
- `GET /api/ai/:investigationId` — List saved analyses for an investigation.
- `POST /api/ai/root-cause-analysis` — Run full root cause analysis (`{ investigationId, logIds?, focusQuestion? }`).
- `POST /api/ai/summarize` — Generate executive/technical incident summary.
- `POST /api/ai/recommendations` — Generate prioritized remediation recommendations.

### Reports & Analytics (`/api/reports`, `/api/analytics`)
- `POST /api/reports/generate` — Compile investigation report JSON (append `?format=pdf` for PDF stream).
- `GET /api/reports/:investigationId` — Fetch report JSON or download PDF (`?format=pdf`).
- `GET /api/analytics/dashboard` — Aggregated metrics, status/severity charts, recent cases, and audit feed.
- `GET /api/analytics/audit-logs` — Query immutable audit records (`Administrator` sees all; `Investigator`/`Analyst` see own).

---

## Production Deployment Guide

### 1. MongoDB Atlas
1. Create a free/dedicated MongoDB Atlas cluster.
2. Create a database user with `readWrite` permissions restricted to the `traceback` database.
3. Configure Network Access allowlist for Render egress IPs (or restricted VPC peering).
4. Copy the `mongodb+srv://...` connection string into Render's `MONGODB_URI` variable.

### 2. Backend on Render
1. Create a **New Web Service** pointing to `TRACEBACK/Backend` (Root Directory: `Backend`).
2. **Build Command**: `npm install`
3. **Start Command**: `npm start`
4. Configure Environment Variables:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<64-char-random-secret>`
   - `AI_API_KEY=<your-llm-api-key>`
   - `AI_MODEL=gpt-4o-mini`
   - `AI_BASE_URL=https://api.openai.com/v1`
   - `FRONTEND_URL=https://your-frontend.vercel.app`
   - `BACKEND_URL=https://your-backend.onrender.com`
   - `MAX_FILE_SIZE=10485760`
5. **Production Evidence Storage Note**: Render's local filesystem is ephemeral across deploys/restarts. For permanent production evidence retention, attach a Render Persistent Disk mounted at `Backend/uploads` or extend `Backend/services/evidenceIntegrityService.js` to stream files to S3 / Cloudflare R2 / Vercel Blob while storing metadata and SHA-256 digests in MongoDB Atlas.

### 3. Frontend on Vercel
1. Import the repository into Vercel with Root Directory set to `Frontend`.
2. **Build Command**: `npm run build`
3. **Output Directory**: `dist`
4. Configure Environment Variable:
   - `VITE_API_URL=https://your-backend.onrender.com/api`
5. `Frontend/vercel.json` is pre-configured with SPA rewrites so React Router routes work on page refresh.
