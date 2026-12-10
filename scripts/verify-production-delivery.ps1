# NAGA HOUSE: Production technical acceptance (read-only).
# No deployment, OAuth secret rotation, D1 writes or Staging modifications.
# From D:\NAGA-HOUSE-DELIVERY:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify-production-delivery.ps1
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$branch = "fix/email-verification-20261206"
$account = "230da8f12c2a10e9502e0254b633f08c"
$productionDb = "6eef5aff-5045-4c4c-b2ce-bb7b41b9dbc1"
$stagingDb = "403eb830-9185-46d3-96eb-d004e0fb563d"
$env:CLOUDFLARE_ACCOUNT_ID = $account
$env:npm_config_cache = "D:\NAGA-NPM-CACHE"
$env:TEMP = "D:\NAGA-TEMP"
$env:TMP = "D:\NAGA-TEMP"
New-Item -ItemType Directory -Force -Path $env:TEMP, $env:npm_config_cache | Out-Null

function RunChecked {
    param([string]$Program, [string[]]$Arguments)
    $ErrorActionPreference = "Continue"
    try {
        & $Program @Arguments
        $exitCode = $LASTEXITCODE
        if ($exitCode -ne 0) {
            throw ("FAILED: " + $Program + " exit=" + $exitCode)
        }
    } finally {
        $ErrorActionPreference = "Stop"
    }
}

if ($root -ne "D:\NAGA-HOUSE-DELIVERY") {
    throw "STOP: Use D:\NAGA-HOUSE-DELIVERY. This script does not access the full C: drive."
}

Push-Location $root
try {
    if ((& git branch --show-current).Trim() -ne $branch) {
        throw ("STOP: expected branch " + $branch)
    }
    if (($(& git status --porcelain --untracked-files=normal) -join "").Trim()) {
        throw "STOP: working tree has edits. Preserve them; refusing to update."
    }
    RunChecked "git.exe" @("pull", "--ff-only", "origin", $branch)
    if (($(& git status --porcelain --untracked-files=normal) -join "").Trim()) {
        throw "STOP: working tree changed."
    }
    $config = [IO.File]::ReadAllText((Join-Path $root "cloudflare.config.ts"))
    if (-not $config.Contains($productionDb) -or -not $config.Contains($stagingDb) -or $productionDb -eq $stagingDb) {
        throw "STOP: Production and Staging D1 must be distinct and configured."
    }
    Write-Host "PASS Repository and isolated D1 configuration" -ForegroundColor Green

    # CLI identity and remote schema integrity: no writes.
    RunChecked "npx.cmd" @("--no-install", "cf", "auth", "whoami")
    RunChecked "npx.cmd" @("--no-install", "cf", "d1", "query", $productionDb, "--sql", "PRAGMA quick_check")
    RunChecked "npx.cmd" @("--no-install", "cf", "d1", "migrations", "list", $productionDb)

    Write-Host "READ_ONLY_PRODUCTION_COUNTS (expected: admins >= 1; events=0 until editorial publication)" -ForegroundColor Cyan
    RunChecked "npx.cmd" @("--no-install", "cf", "d1", "query", $productionDb, "--sql",
        "SELECT (SELECT COUNT(*) FROM admin_users) AS admins, (SELECT COUNT(*) FROM visitor_users) AS visitors, (SELECT COUNT(*) FROM events WHERE deleted_at IS NULL) AS events, (SELECT COUNT(*) FROM events WHERE status='published' AND deleted_at IS NULL) AS published")
    
    Write-Host "RUN LIVE_PRODUCTION_SMOKE" -ForegroundColor Cyan
    RunChecked "node.exe" @("scripts/smoke-production.mjs")
    Write-Host "PRODUCTION_TECHNICAL_ACCEPTANCE_PASSED" -ForegroundColor Green
    Write-Host "Production URL: https://naga-house.housenaga95.workers.dev" -ForegroundColor Cyan
    Write-Host "This does NOT imply full public launch: manual visitor OAuth, Google Audience, approved events, historical data reconciliation and domain remain separate gates." -ForegroundColor Yellow
    Write-Host "NO_DEPLOY_NO_SECRETS_NO_D1_WRITES" -ForegroundColor Green
} finally {
    Pop-Location
}
