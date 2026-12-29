# PrepOS Deployment Guide

PrepOS is designed to run on any free/self-hosted VPS, home server, or local machine with **PHP 8.2+**, **MySQL/MariaDB** (native or free managed MySQL), and **Node.js** (for building static client assets) — no Docker required.

## Production Build
1. Build frontend: `cd client && npm ci && npm run build`
2. Serve `client/dist/` via Nginx/Apache and proxy `/api/*` to PHP-FPM (`server/public/index.php`).
3. Configure `server/.env` with strong secrets (`APP_KEY`, `DB_PASS`, optional `SMTP_*`).
4. Run `php server/database/migrate.php`.
5. Register cron execution every minute:
   `* * * * * php /path/to/prepos/server/cron/run.php >> /path/to/prepos/server/storage/logs/cron.log 2>&1`
