# NAGA HOUSE: prepare a second independent working copy on D:.
# Never deletes/moves the original source, touches Cloudflare, or deploys.
# Run from existing source: powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\prepare-delivery-on-d.ps1
# For dependency installation on D:, add -InstallDependencies.
[CmdletBinding()]
param([switch]$InstallDependencies)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$repo = "https://github.com/nawafoly/naga-house.git"
$branch = "fix/email-verification-20261206"
$destination = "D:\NAGA-HOUSE-DELIVERY"
$cache = "D:\NAGA-NPM-CACHE"
$temp = "D:\NAGA-TEMP"

$drive = Get-PSDrive D -ErrorAction SilentlyContinue
if (-not $drive) { throw "D drive is not available." }
if ($drive.Free -lt 10GB) { throw "D drive must have 10 GiB available before preparing a full working copy." }

New-Item -ItemType Directory -Force -Path $cache, $temp | Out-Null
$env:TEMP = $temp
$env:TMP = $temp
$env:npm_config_cache = $cache
$env:CLOUDFLARE_ACCOUNT_ID = "230da8f12c2a10e9502e0254b633f08c"

if (Test-Path $destination) {
    if (-not (Test-Path (Join-Path $destination ".git"))) {
        throw "Destination already exists but is not a Git repository. Nothing was overwritten."
    }
    $origin = (& git -C $destination remote get-url origin).Trim()
    if ($LASTEXITCODE -ne 0 -or $origin -notmatch "(?i)(nawafoly/naga-house)(\.git)?$") {
        throw "Destination origin is not the expected NAGA HOUSE repository. Nothing was overwritten."
    }
    $current = (& git -C $destination branch --show-current).Trim()
    if ($LASTEXITCODE -ne 0 -or $current -ne $branch) {
        throw "Existing D workspace is on a different branch. Preserve its work before proceeding."
    }
    $changes = @(& git -C $destination status --porcelain --untracked-files=normal)
    if ($LASTEXITCODE -ne 0 -or ($changes -join "").Trim().Length -gt 0) {
        throw "D workspace contains uncommitted changes. Preserved them; no pull was run."
    }
    & git -C $destination pull --ff-only origin $branch
    if ($LASTEXITCODE -ne 0) { throw "D workspace Git pull failed." }
} else {
    & git clone --branch $branch --single-branch $repo $destination
    if ($LASTEXITCODE -ne 0) { throw "Could not clone the GitHub branch to D. Original repo is untouched." }
}

$head = (& git -C $destination rev-parse HEAD).Trim()
if ($LASTEXITCODE -ne 0) { throw "Could not determine D workspace commit." }
Write-Host ("PASS D_WORKSPACE_READY: " + $destination) -ForegroundColor Green
Write-Host ("GIT_HEAD=" + $head)
Write-Host ("NPM_CACHE=" + $cache)
Write-Host ("TEMP=" + $temp)

if ($InstallDependencies) {
    Push-Location $destination
    try {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw "npm ci failed in D workspace." }
        Write-Host "PASS D_DEPENDENCIES_READY" -ForegroundColor Green
    } finally {
        Pop-Location
    }
}
Write-Host "SOURCE_ON_C_PRESERVED" -ForegroundColor Green
Write-Host "NO_CLOUDFLARE_CHANGES_OR_DEPLOYS" -ForegroundColor Green
