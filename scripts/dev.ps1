# Windows 11, PowerShell 7 or Windows PowerShell 5.1 and Node 22.16+
[CmdletBinding()]
param([switch]$Verify,[switch]$SetupOnly)
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."
$root = (Get-Location).Path
$tools = Join-Path $root '.local'
New-Item -ItemType Directory -Force $tools | Out-Null
$jdk = Get-ChildItem -Path $tools -Directory -Filter 'jdk21*' | Select-Object -First 1
if (!$jdk) {
    curl.exe -fsSL https://corretto.aws/downloads/latest/amazon-corretto-21-x64-windows-jdk.zip -o "$tools/jdk.zip"
    if ($LASTEXITCODE) { throw 'Corretto download failed' }
    tar.exe -xf "$tools/jdk.zip" -C $tools
    $jdk = Get-ChildItem -Path $tools -Directory -Filter 'jdk21*' | Select-Object -First 1
}
$env:JAVA_HOME = $jdk.FullName
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$bin = Join-Path $tools 'node_modules/@embedded-postgres/windows-x64/native/bin'
if (!(Test-Path "$bin/pg_ctl.exe")) {
    Push-Location $tools
    try {
        if (!(Test-Path package.json)) { '{"private":true}' | Set-Content package.json -Encoding ascii }
        npm.cmd install --no-audit '@embedded-postgres/windows-x64@17.12.0-beta.19'
        if ($LASTEXITCODE) { throw 'PostgreSQL download failed' }
    } finally { Pop-Location }
}
if (!(Test-Path "$tools/mailpit.exe")) {
    curl.exe -fsSL https://github.com/axllent/mailpit/releases/download/v1.35.1/mailpit-windows-amd64.zip -o "$tools/mail.zip"
    if ($LASTEXITCODE) { throw 'Mailpit download failed' }
    tar.exe -xf "$tools/mail.zip" -C $tools
}
if (!(Test-Path "$tools/data/PG_VERSION")) {
    if (!(Test-Path "$tools/pgpw")) { [guid]::NewGuid().ToString('N') | Set-Content "$tools/pgpw" -Encoding ascii }
    & "$bin/initdb.exe" -D "$tools/data" -U talab -A scram-sha-256 "--pwfile=$tools/pgpw" -E UTF8 --locale=C
    if ($LASTEXITCODE) { throw 'Database initialization failed' }
}
$env:DB_PASSWORD = (Get-Content "$tools/pgpw" -Raw).Trim()
$env:DB_URL = 'jdbc:postgresql://127.0.0.1:55432/postgres'
$env:DB_USER = 'talab'
$env:TEST_DB_URL = $env:DB_URL
$env:SMTP_HOST = '127.0.0.1'
$env:SMTP_PORT = '1025'
$env:APP_URL = 'http://localhost:5173'
$env:SPRING_PROFILES_ACTIVE = 'dev'
& "$bin/pg_ctl.exe" -D "$tools/data" status | Out-Null
if ($LASTEXITCODE) {
    & "$bin/pg_ctl.exe" -D "$tools/data" -l "$tools/postgres.log" -o "-p 55432 -h 127.0.0.1" start
    if ($LASTEXITCODE) { throw 'PostgreSQL failed to start' }
}
if (!(Test-Path frontend/node_modules/.bin/vite.cmd)) {
    Push-Location frontend
    try {
        npm.cmd ci --no-audit
        if ($LASTEXITCODE) { throw 'npm ci failed' }
    } finally { Pop-Location }
}
if ($SetupOnly) { return }
Push-Location backend
try {
    if ($Verify) { .\mvnw.cmd -B -ntp clean verify } else { .\mvnw.cmd -B -ntp clean -DskipTests package }
    if ($LASTEXITCODE) { throw 'Backend build failed' }
} finally { Pop-Location }
if ($Verify) {
    Push-Location frontend
    try {
        npm.cmd test
        if ($LASTEXITCODE) { throw 'Component tests failed' }
        npm.cmd run build
        if ($LASTEXITCODE) { throw 'UI build failed' }
    } finally { Pop-Location }
    return
}
if (Get-NetTCPConnection -State Listen -LocalPort 8080,5173 -ErrorAction SilentlyContinue) {
    throw 'Port 8080 or 5173 is already in use. Check http://localhost:5173 before restarting.'
}
Copy-Item backend/target/talab-ai-1.0.0.jar "$tools/app.jar"
$jobs = @()
try {
    if (!(Get-NetTCPConnection -State Listen -LocalPort 1025 -ErrorAction SilentlyContinue)) {
        $jobs += Start-Job -ArgumentList $tools -ScriptBlock {
            param($tools)
            & "$tools/mailpit.exe" --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025
        }
    }
    $jobs += Start-Job -ArgumentList $tools -ScriptBlock {
        param($tools)
        # Load the local provider credential only in the backend job. Never pass it
        # on the Java command line or through npm, Mailpit or the build environment.
        $file = Join-Path (Split-Path -Parent $tools) '.env'
        if (Test-Path -LiteralPath $file) {
            foreach ($line in [IO.File]::ReadAllLines($file)) {
                if ($line -match '^\s*(AI_ENABLED|GEMINI_API_KEY|GEMINI_MODEL|AI_GLOBAL_DAILY_LIMIT|DEMO_AI_ENABLED|DEMO_AI_SESSION_LIMIT|DEMO_AI_DAILY_LIMIT|AI_DAILY_LIMIT|AI_REQUEST_TIMEOUT|AUDIO_SECONDS|UPLOAD_MB|SESSION_TIMEOUT)\s*=(.*)$') {
                    $value = $Matches[2].Trim().Trim('"').Trim("'")
                    [Environment]::SetEnvironmentVariable($Matches[1],$value,'Process')
                }
            }
        }
        & "$env:JAVA_HOME/bin/java.exe" -jar "$tools/app.jar" *> "$tools/server-dev.log"
    }
    for ($n=0; $n -lt 90; $n++) {
        try { if ((Invoke-RestMethod http://127.0.0.1:8080/actuator/health).status -eq 'UP') { break } } catch {}
        Start-Sleep -Seconds 1
    }
    if ($n -eq 90) { throw 'Check .local/server-dev.log for details' }
    Set-Location "$root/frontend"
    npm.cmd run dev
} finally {
    Set-Location $root
    $jobs | Stop-Job
    $jobs | Remove-Job
}
