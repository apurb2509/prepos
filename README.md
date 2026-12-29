# PrepOS

**Prepare with purpose. Practice with discipline. Perform with confidence.**

PrepOS is a personal placement preparation, competitive programming, and productivity operating system built with a 100% free, open-source, **Docker-free** stack (**React + TypeScript + Vite + Tailwind CSS + PWA** on the frontend, **PHP 8.2+ REST API + MySQL/MariaDB** on the backend, and a **native OS-sandboxed compiler worker** for Java/Python/C++ execution).

## Project Structure

```text
PrepOS/
├── client/          # React + Vite + TypeScript + Tailwind + PWA frontend
├── server/          # Modular PHP 8.2+ REST API, migrations, seeds, cron jobs
├── compiler/        # Docker-free isolated compiler configuration & docs
├── docs/            # Architecture, Database, API, Deployment, User Guide
├── scripts/         # Local dev & setup helper scripts
└── README.md
```

## Quick Start (Local Development — No Docker Required)

### 1. Database Setup (MySQL 8+ / MariaDB 10.6+ or Free Cloud MySQL)
Use a native local MySQL/MariaDB installation (or a free cloud MySQL service such as TiDB Cloud Serverless / Aiven Free MySQL), create a database named `prepos`, copy `server/.env.example` to `server/.env`, update credentials, and run migrations & seeders:

```bash
php server/database/migrate.php
php server/database/seed.php
```

### 2. Backend API (PHP 8.2+)
```bash
php -S localhost:8000 -t server/public
```
*(Optional: run `composer install` inside `server/` if you want PHPMailer/PHPUnit installed via Composer; the API also includes a zero-dependency PSR-4 autoloader.)*

### 3. Frontend Client (React + Vite)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

### 4. Isolated Code Execution (Docker-Free)
See [compiler/README.md](compiler/README.md) for configuring native Java, Python, and C++ runtimes in an OS-isolated sandbox runner.

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [User Guide](docs/USER_GUIDE.md)

## Starting All Servers (2 Terminals Only)

Everything is unified into **1 frontend port (`5173`)** and **1 backend port (`8000`)** — the offline Java/Python/C++ compiler runs directly inside the backend on port `8000`, so no third compiler terminal is needed.

### Terminal 1 — Unified Backend Server (`http://localhost:8000`)
Includes REST API, auth/OTP, DSA courses, CP Contests feed + reminders, and embedded Python/Java/C++ compiler execution.
- **Directory:** `PrepOS/server/`
```powershell
php -S localhost:8000 -t public
```
*(Or from `PrepOS/` root: `php -S localhost:8000 -t server/public`.)*

### Terminal 2 — Unified Frontend Server (`http://localhost:5173`)
Includes all UI pages (Auth, Dashboard, DSA Library, IDE, CP Contests, Notifications, Settings, 404) and proxies `/api` to port `8000`.
- **Directory:** `PrepOS/client/`
```powershell
npm run dev
```
*(Or from `PrepOS/` root: `npm --prefix client run dev`.)*

Once both terminals are running, open **http://localhost:5173** in your browser.

*(Optional: schedule `php server/cron/run.php` hourly via Windows Task Scheduler / cron to refresh CP contests and 1-day reminders in the background even when the browser is closed. The standalone `compiler/server.mjs` worker on port `2000` is optional and only used if you explicitly set `SANDBOX_URL` in `server/.env`.)*
