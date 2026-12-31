$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."
if (!(Test-Path .env)) {
  (Get-Content -Raw .env.example).Replace("DB_PASSWORD=", "DB_PASSWORD=$([guid]::NewGuid().ToString('N'))") | Set-Content -Encoding ascii .env
}
docker compose up --build
