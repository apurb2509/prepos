# PrepOS

**Prepare with purpose. Practice with discipline. Perform with confidence.**

PrepOS is a personal placement preparation, competitive programming, and productivity operating system built with a 100% free and open-source stack (**React + TypeScript + Vite + Tailwind CSS + PWA** on the frontend, **PHP 8.2+ REST API + MySQL/MariaDB** on the backend, and **self-hosted Piston** in Docker for isolated Java/Python/C++ execution).

## Project Structure

```text
PrepOS/
├── client/          # React + Vite + TypeScript + Tailwind + PWA frontend
├── server/          # Modular PHP 8.2+ REST API, migrations, seeds, cron jobs
├── compiler/        # Self-hosted Piston isolated code execution service (Docker)
├── docs/            # Architecture, Database, API, Deployment, User Guide
├── scripts/         # Local dev & setup helper scripts
└── docker-compose.yml
```

## Quick Start (Local Development)

### 1. Database Setup (MySQL 8+ / MariaDB 10.6+)
Create a database named `prepos`, copy `server/.env.example` to `server/.env`, update credentials, and run migrations & seeders:

```bash
php server/database/migrate.php
php server/database/seed.php
```

### 2. Backend API (PHP 8.2+)
```bash
php -S localhost:8000 -t server/public
```
*(Optional: run `composer install` inside `server/` if you want PHPMailer/PHPUnit installed via Composer; the API also includes a zero-dependency PSR-4 autoloader and SMTP socket fallback.)*

### 3. Frontend Client (React + Vite)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

### 4. Isolated Code Execution (Docker)
```bash
cd compiler
docker compose up -d
```

Or bring up the full stack (MySQL, PHP API, Piston compiler, Nginx/Client) using the root `docker-compose.yml`.

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [User Guide](docs/USER_GUIDE.md)

