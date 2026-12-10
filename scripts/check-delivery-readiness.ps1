# NAGA HOUSE delivery readiness audit. READ ONLY: no deploy, database query/write,
# migration, authentication changes, or secret values read.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\check-delivery-readiness.ps1
[CmdletBinding()]
param([switch]$SkipCloudflare)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$account = "230da8f12c2a10e9502e0254b633f08c"
$stagingDb = "403eb830-9185-46d3-96eb-d004e0fb563d"
$productionDb = "38587d26-d654-48f2-89a4-f8cf667d0ee8"
$errorsFound = New-Object System.Collections.Generic.List[string]
$diskLow = $false

function Pass([string]$Message) { Write-Host ("PASS " + $Message) -ForegroundColor Green }
function Block([string]$Message) {
    Write-Host ("BLOCK " + $Message) -ForegroundColor Red
    $script:errorsFound.Add($Message)
}
function Invoke-ReadOnly {
    param([string]$Program, [string[]]$Arguments)
    # Cloudflare CLI/npm can write informational notices to native stderr.
    # In Windows PowerShell 5.1, stderr redirected under Stop raises a
    # terminating NativeCommandError even when the process exit code is zero.
    # Scope Continue to this command only and judge the actual exit code.
    # Never print raw output: it may contain account metadata.
    $previousPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = "Continue"
        $lines = @(& $Program @Arguments 2>&1)
        $code = $LASTEXITCODE
        $outputText = ($lines | ForEach-Object { [string]$_ }) -join [Environment]::NewLine
        return @{ Success = ($code -eq 0); Output = $outputText }
    } catch {
        return @{ Success = $false; Output = "" }
    } finally {
        $ErrorActionPreference = $previousPreference
    }
}

Push-Location $root
try {
    $currentBranch = (& git branch --show-current).Trim()
    if ($LASTEXITCODE -ne 0) { Block "Git branch could not be read." }
    elseif ($currentBranch -ne "fix/email-verification-20261206") {
        Block ("Expected reviewed branch fix/email-verification-20261206; found " + $currentBranch)
    } else { Pass ("Reviewed branch " + $currentBranch) }

    $changes = @(git status --porcelain --untracked-files=normal)
    if ($LASTEXITCODE -ne 0) { Block "Git status failed." }
    elseif (($changes -join "").Trim()) { Block "Local working tree has uncommitted changes; preserve before a release." }
    else { Pass "Git working tree clean" }

    $config = Get-Content (Join-Path $root "cloudflare.config.ts") -Raw
    if ($stagingDb -eq $productionDb) { Block "Staging and Production D1 IDs are identical." }
    elseif ($config -notmatch [regex]::Escape($stagingDb) -or $config -notmatch [regex]::Escape($productionDb)) {
        Block "Expected Staging/Production D1 IDs are not present in Cloudflare config."
    } else { Pass "Distinct Staging and Production D1 IDs in source configuration" }

    if ($env:CLOUDFLARE_ACCOUNT_ID -and $env:CLOUDFLARE_ACCOUNT_ID -ne $account) {
        Block "CLOUDFLARE_ACCOUNT_ID points to a different account."
    } else { $env:CLOUDFLARE_ACCOUNT_ID = $account }

    $cDrive = Get-PSDrive -Name C -ErrorAction SilentlyContinue
    if ($cDrive -and $cDrive.Free -lt 5GB) {
        $freeGiB = [Math]::Round($cDrive.Free / 1GB, 2)
        $diskLow = $true
        Write-Warning ("C: has only " + $freeGiB + " GiB available. Read-only Cloudflare checks can continue, but do NOT build or deploy until at least 5 GiB is free.")
    } elseif ($cDrive) { Pass "C: available space at least 5 GiB" }

    $nodeVersion = & node -p "process.versions.node.split('.')[0]"
    if ($LASTEXITCODE -ne 0 -or [int]$nodeVersion -lt 24) { Block "Node.js >=24 is required." }
    else { Pass "Node.js >=24" }

    if (-not $SkipCloudflare -and $errorsFound.Count -eq 0) {
        $auth = Invoke-ReadOnly "npx" @("--no-install", "cf", "auth", "whoami")
        if (-not $auth.Success) {
            Block "Cloudflare CLI authentication failed. Reconnect with: npx --no-install cf auth login"
        } else { Pass "Cloudflare authenticated" }

        if ($auth.Success) {
            # cf d1 list returns remote metadata only, never database contents.
            $staging = Invoke-ReadOnly "npx" @("--no-install", "cf", "d1", "list", "--name", "naga-house-staging-db")
            if (-not $staging.Success -or -not $staging.Output.Contains($stagingDb)) {
                Block "Staging D1 UUID absent or unreadable in the connected Cloudflare account."
            } else { Pass "Staging D1 UUID verified in connected account" }

            $prod = Invoke-ReadOnly "npx" @("--no-install", "cf", "d1", "list", "--name", "naga-house-db")
            if (-not $prod.Success -or -not $prod.Output.Contains($productionDb)) {
                Block "Production D1 UUID absent or unreadable in the connected Cloudflare account. Never deploy Production without reconciling it."
            } else { Pass "Production D1 UUID verified in connected account" }

            $secrets = Invoke-ReadOnly "npx" @("--no-install", "cf", "workers", "secrets", "list", "--worker", "naga-house")
            if (-not $secrets.Success) {
                Block "Production Worker secret names cannot be listed / Worker may not exist. Do not deploy yet."
            } else {
                $required = @("AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "AUTH_SECRET", "ADMIN_BOOTSTRAP_EMAIL", "RESEND_API_KEY", "AUTH_EMAIL_FROM")
                $missing = @($required | Where-Object { -not $secrets.Output.Contains($_) })
                if ($missing.Count -gt 0) { Block ("Production Worker required secret NAMES missing: " + ($missing -join ", ")) }
                else { Pass "Production Worker required secret names present (values NOT tested)" }
            }
        }
    } elseif ($SkipCloudflare) {
        Write-Host "SKIP Cloudflare metadata checks (--SkipCloudflare): Production cannot be approved." -ForegroundColor Yellow
    }

    Write-Host ""
    if ($errorsFound.Count -eq 0 -and -not $SkipCloudflare) {
        Write-Host "REMOTE_METADATA_PREFLIGHT_PASSED" -ForegroundColor Green
        if ($diskLow) { Write-Warning "LOCAL_BUILD_DEPLOY_BLOCKED_LOW_DISK_SPACE: free at least 5 GiB on C: before a release." }
        Write-Host "This is NOT Production approval: verify backup restore, real event, Google OAuth callbacks, domain/SEO, legal copy, and rollback." -ForegroundColor Yellow
    } elseif ($errorsFound.Count -eq 0) {
        Write-Host "LOCAL_PREFLIGHT_PASSED_ONLY" -ForegroundColor Yellow
    } else {
        Write-Host ("DELIVERY_PREFLIGHT_BLOCKED: " + $errorsFound.Count + " issue(s)") -ForegroundColor Red
        exit 1
    }
} finally {
    Pop-Location
}
