#!/usr/bin/env bash
set -euo pipefail

echo "Starting PrepOS unified local setup..."
php server/database/migrate.php
echo "Backend  (port 8000): cd server && php -S localhost:8000 -t public"
echo "Frontend (port 5173): cd client && npm run dev"

