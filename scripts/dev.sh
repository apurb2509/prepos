#!/usr/bin/env bash
set -euo pipefail

echo "Starting PrepOS local services..."
php server/database/migrate.php
echo "Start PHP API with: php -S localhost:8000 -t server/public"
echo "Start Vite Client with: cd client && npm run dev"

