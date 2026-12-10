# NAGA HOUSE — verified Staging-only rollout, with tested-source recovery.
# Run from the project root:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\release-staging-safe.ps1
# Requires existing Cloudflare CLI login and permissions for the staging account.
# Never deploys Production, migrates remote D1, or modifies remote secrets.
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$branch = "fix/email-verification-20261206"
$accountId = "230da8f12c2a10e9502e0254b633f08c"
$knownGood = "1a41989c3013b45e9b08713d91ad50bdbc68e170"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$rollbackPath = $null
$worktreeAdded = $false
$deployStarted = $false
$deployCompleted = $false

function Invoke-Native {
    param([string]$Program, [string[]]$Arguments)
    Write-Host ("RUN " + $Program + " " + ($Arguments -join " ")) -ForegroundColor Cyan
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw ("Command failed (exit " + $LASTEXITCODE + "): " + $Program)
    }
}

function Assert-StagingBuild {
    $path = Join-Path (Get-Location).Path ".cloudflare/output/v1/config.json"
    if (-not (Test-Path $path)) { throw "No compiled Cloudflare Worker output." }
    $config = Get-Content $path -Raw | ConvertFrom-Json
    if ($config.buildContext.mode -ne "staging") {
        throw "STOP: build context is not staging."
    }
}

function Confirm-CleanWorkingTree {
    $changes = @(git status --porcelain --untracked-files=normal)
    if ($LASTEXITCODE -ne 0) { throw "git status failed." }
    if ($changes.Count -gt 0 -and ($changes -join "").Trim().Length -gt 0) {
        throw "STOP: local files have uncommitted changes. Preserve them before deployment."
    }
}

# Place npm cache and temporary recovery worktrees on the same roomy
# drive as the project. Do not consume C: when D: is available.
$rootDrive = [System.IO.Path]::GetPathRoot($root)
if ($rootDrive -eq "D:\") {
    $dDrive = Get-PSDrive -Name D -ErrorAction Stop
    if ($dDrive.Free -lt 10GB) {
        throw "D: needs at least 10 GiB free for build, deployment, and recovery worktree."
    }
    $deliveryTemp = "D:\NAGA-TEMP"
    $deliveryCache = "D:\NAGA-NPM-CACHE"
    New-Item -ItemType Directory -Path $deliveryTemp, $deliveryCache -Force | Out-Null
    $env:TEMP = $deliveryTemp
    $env:TMP = $deliveryTemp
    $env:npm_config_cache = $deliveryCache
    Write-Host "USING_D_DRIVE_FOR_BUILD_AND_RECOVERY" -ForegroundColor Green
} elseif ($rootDrive -eq "C:\") {
    $cDrive = Get-PSDrive -Name C -ErrorAction Stop
    if ($cDrive.Free -lt 5GB) {
        throw "STOP: C: has less than 5 GiB free. Run this script from the separate D:\NAGA-HOUSE-DELIVERY clone."
    }
}

Push-Location $root
try {
    $currentBranch = (git branch --show-current).Trim()
    if ($LASTEXITCODE -ne 0 -or $currentBranch -ne $branch) {
        throw ("STOP: select branch " + $branch + " without discarding local changes.")
    }
    Confirm-CleanWorkingTree

    if ($env:CLOUDFLARE_ACCOUNT_ID -and $env:CLOUDFLARE_ACCOUNT_ID -ne $accountId) {
        throw "STOP: Cloudflare account environment currently points to a different account."
    }
    $env:CLOUDFLARE_ACCOUNT_ID = $accountId

    if ($env:CLOUDFLARE_API_TOKEN) {
        Write-Warning "CLOUDFLARE_API_TOKEN is set and overrides an interactive Cloudflare login. Check token permissions if deployment returns 401."
    }
    # Check authentication before expensive local builds or any asset upload.
    try {
        Invoke-Native "npx" @("--no-install", "cf", "auth", "whoami")
    } catch {
        throw "Cloudflare authentication preflight failed. Run: npx --no-install cf auth login, then retry. Do not share any token."
    }

    $nodeMajor = [int](& node -p "process.versions.node.split('.')[0]")
    if ($LASTEXITCODE -ne 0 -or $nodeMajor -lt 24) {
        throw "Node.js 24 or newer is required."
    }

    Invoke-Native "git" @("pull", "--ff-only", "origin", $branch)
    Confirm-CleanWorkingTree
    Invoke-Native "git" @("cat-file", "-e", "$knownGood^{commit}")

    Invoke-Native "npm" @("ci")
    Invoke-Native "npx" @("--no-install", "cf", "workers", "types")
    Invoke-Native "node" @("--test")
    Invoke-Native "npm" @("run", "lint")
    Invoke-Native "npx" @("--no-install", "tsc", "--noEmit")

    # The compiled local Worker must pass before any deployment.
    Invoke-Native "node" @("scripts/diagnose-local-worker.mjs")
    # Verify that the currently deployed target is healthy before changing it.
    Invoke-Native "node" @("scripts/smoke-staging.mjs")

    Invoke-Native "npx" @("--no-install", "vite", "build", "--mode", "staging")
    Assert-StagingBuild

    try {
        Write-Host "DEPLOYING STAGING ONLY. Remote D1 migrations and Production are untouched." -ForegroundColor Yellow
        $deployStarted = $true
        Invoke-Native "npx" @("--no-install", "cf", "deploy", "--mode", "staging", "--prebuilt")
        $deployCompleted = $true
        Invoke-Native "node" @("scripts/smoke-staging.mjs")
        Write-Host "STAGING_RELEASE_PASSED" -ForegroundColor Green
    } catch {
        Write-Warning ("Staging deploy or smoke failed: " + $_.Exception.Message)
        Write-Warning "A Cloudflare API 401/10000 points to credentials or API authorization. Check 'cf auth whoami' and refresh with 'cf auth login' before trying again."
        $shouldRestore = $deployCompleted
        if ($deployStarted -and -not $deployCompleted) {
            # An API 401 may fail before activation while the previous Worker
            # is perfectly healthy. Never overwrite a healthy deployment.
            try {
                Invoke-Native "node" @("scripts/smoke-staging.mjs")
                Write-Warning "STAGING_STILL_HEALTHY_NO_ROLLBACK: deploy failed but live smoke passed."
            } catch {
                Write-Warning "Live staging smoke failed after the deploy error; recovery is required."
                $shouldRestore = $true
            }
        }
        if ($shouldRestore) {
            Write-Warning "Attempting to restore the previously tested staging source..."
            $rollbackPath = Join-Path $env:TEMP ("naga-stage-restore-" + [Guid]::NewGuid().ToString("N"))
            try {
                Invoke-Native "git" @("worktree", "add", "--detach", $rollbackPath, $knownGood)
                $worktreeAdded = $true
                Push-Location $rollbackPath
                try {
                    Invoke-Native "npm" @("ci")
                    Invoke-Native "npx" @("--no-install", "cf", "workers", "types")
                    Invoke-Native "npx" @("--no-install", "vite", "build", "--mode", "staging")
                    Assert-StagingBuild
                    Invoke-Native "npx" @("--no-install", "cf", "deploy", "--mode", "staging", "--prebuilt")
                } finally {
                    Pop-Location
                }
                Invoke-Native "node" @("scripts/smoke-staging.mjs")
                Write-Host "STAGING_RESTORED_PREVIOUS_SOURCE" -ForegroundColor Yellow
            } catch {
                Write-Warning ("URGENT: automatic Staging recovery failed: " + $_.Exception.Message)
                Write-Warning "Manually investigate staging. Production has not been touched."
            }
        }
        throw "Staging rollout did not pass. Do not promote this version."
    }
} finally {
    if ($worktreeAdded -and $rollbackPath) {
        try { Invoke-Native "git" @("worktree", "remove", "--force", $rollbackPath) }
        catch { Write-Warning ("Temporary recovery worktree remains at " + $rollbackPath) }
    }
    Pop-Location
}
