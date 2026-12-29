Write-Host "PrepOS Unified Local Servers (2 Terminals)" -ForegroundColor Cyan
Write-Host "1. Migrate DB:             cd server; php database/migrate.php"
Write-Host "2. Backend  (port 8000):   cd server; php -S localhost:8000 -t public"
Write-Host "3. Frontend (port 5173):   cd client; npm run dev"

