# NAGA HOUSE isolated Production prelaunch. Never modifies Staging.
# Run on Windows PowerShell 5.1 from D:\NAGA-HOUSE-DELIVERY:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\release-production-safe.ps1
# Add -Deploy only to explicitly upload the new production Worker and secrets.
# Secrets are collected privately only after all local build checks have passed.
[CmdletBinding()]
param([switch]$Deploy)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$branch = "fix/email-verification-20261206"
$accountId = "230da8f12c2a10e9502e0254b633f08c"
$productionDb = "6eef5aff-5045-4c4c-b2ce-bb7b41b9dbc1"
$stagingDb = "403eb830-9185-46d3-96eb-d004e0fb563d"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$secretDirectory = $null
$secretFile = $null

function Invoke-Checked {
    param([string]$Program, [string[]]$Arguments)
    Write-Host ("RUN " + $Program + " " + ($Arguments -join " ")) -ForegroundColor Cyan
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw ("Command failed with exit " + $LASTEXITCODE + ": " + $Program)
    }
}

function Read-PrivateString {
    param([string]$Message)
    $value = Read-Host $Message -AsSecureString
    if ($null -eq $value) { throw "A required secret was not entered." }
    $ptr = [IntPtr]::Zero
    try {
        $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($value)
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    } finally {
        if ($ptr -ne [IntPtr]::Zero) {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
        }
        $value.Dispose()
    }
}

function Assert-CleanGit {
    $changes = @(& git status --porcelain --untracked-files=normal)
    if ($LASTEXITCODE -ne 0 -or (($changes -join "").Trim()).Length -ne 0) {
        throw "STOP: uncommitted files exist. Nothing has been deployed."
    }
}

function Assert-ProductionOutput {
    $path = Join-Path $root ".cloudflare/output/v1/config.json"
    if (-not (Test-Path -LiteralPath $path)) { throw "Missing compiled production Worker output." }
    $raw = [IO.File]::ReadAllText($path)
    $manifest = $raw | ConvertFrom-Json
    if ($manifest.buildContext.mode -ne "production") { throw "STOP: build is not in Production mode." }
    if (-not $raw.Contains($productionDb) -or $raw.Contains($stagingDb)) {
        throw "STOP: Worker Build Output does not identify ONLY the expected Production D1 UUID."
    }
    if (-not $raw.Contains("naga-house")) {
        throw "STOP: expected Production Worker name missing from Build Output."
    }
    Write-Host "PRODUCTION_BUILD_BINDINGS_VERIFIED" -ForegroundColor Green
}

# Hard stop on insufficient storage or executing in the original C: workspace.
if ([IO.Path]::GetPathRoot($root) -ne "D:\") {
    throw "Use D:\NAGA-HOUSE-DELIVERY; C: has insufficient free space."
}
$drive = Get-PSDrive -Name D -ErrorAction Stop
if ($drive.Free -lt 10GB) { throw "D: must have at least 10 GiB free." }

$env:TEMP = "D:\NAGA-TEMP"
$env:TMP = "D:\NAGA-TEMP"
$env:npm_config_cache = "D:\NAGA-NPM-CACHE"
New-Item -ItemType Directory -Path $env:TEMP, $env:npm_config_cache -Force | Out-Null
if ($env:CLOUDFLARE_ACCOUNT_ID -and $env:CLOUDFLARE_ACCOUNT_ID -ne $accountId) {
    throw "STOP: Cloudflare account environment points to a different account."
}
$env:CLOUDFLARE_ACCOUNT_ID = $accountId

Push-Location $root
try {
    if ((& git branch --show-current).Trim() -ne $branch) {
        throw ("STOP: expected Git branch " + $branch)
    }
    Assert-CleanGit
    Invoke-Checked "git.exe" @("pull", "--ff-only", "origin", $branch)
    Assert-CleanGit

    $source = [IO.File]::ReadAllText((Join-Path $root "cloudflare.config.ts"))
    if (-not $source.Contains($productionDb) -or -not $source.Contains($stagingDb)) {
        throw "STOP: expected distinct database identifiers absent from source."
    }

    Invoke-Checked "npx.cmd" @("--no-install", "cf", "auth", "whoami")
    Invoke-Checked "npm.cmd" @("ci")
    Invoke-Checked "npx.cmd" @("--no-install", "cf", "workers", "types")
    Invoke-Checked "node.exe" @("--test")
    Invoke-Checked "npm.cmd" @("run", "lint")
    Invoke-Checked "npx.cmd" @("--no-install", "tsc", "--noEmit")
    Invoke-Checked "node.exe" @("scripts/diagnose-local-worker.mjs")

    # Read-only remote D1 integrity; no migration or data-copy step.
    Invoke-Checked "npx.cmd" @("--no-install", "cf", "d1", "query", $productionDb, "--sql", "PRAGMA quick_check")
    Invoke-Checked "npx.cmd" @("--no-install", "cf", "d1", "migrations", "list", $productionDb)

    Invoke-Checked "npx.cmd" @("--no-install", "vite", "build", "--mode", "production")
    Assert-ProductionOutput
    Write-Host "PRODUCTION_PREFLIGHT_PASSED" -ForegroundColor Green

    if (-not $Deploy) {
        Write-Host "NO_UPLOAD_PERFORMED. To upload explicitly, run the script with -Deploy." -ForegroundColor Yellow
        return
    }

    Write-Host "PRODUCTION_WORKER=naga-house | PRODUCTION_D1=$productionDb" -ForegroundColor Yellow
    Write-Host "This publishes a new Workers.dev Production preview with an EMPTY production event database." -ForegroundColor Yellow
    Write-Host "Google OAuth is still in Testing mode. Staging and legacy data are NOT migrated." -ForegroundColor Yellow
    $confirmation = Read-Host "Type DEPLOY-NAGA-PRODUCTION to authorize the isolated upload"
    if ($confirmation -cne "DEPLOY-NAGA-PRODUCTION") { throw "Upload cancelled before any secret was requested." }

    $googleId = (Read-Host "Paste Google Production Client ID (visible, NOT the secret)").Trim()
    if ($googleId -notmatch '^[A-Za-z0-9-]+\.apps\.googleusercontent\.com
    $googleSecret = Read-PrivateString "Paste NEW Google Production Client Secret (hidden)"
    if ([string]::IsNullOrWhiteSpace($googleSecret) -or $googleSecret.Length -lt 10) {
        throw "Invalid Google Client Secret length."
    }
    $ownerEmail = "housenaga95@gmail.com"

    # Generate an independent 512-bit Production session signing key.
    $random = New-Object byte[] 64
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($random) } finally { $rng.Dispose() }
    $sessionSecret = [Convert]::ToBase64String($random).TrimEnd('=').Replace('+','-').Replace('/','_')
    [Array]::Clear($random, 0, $random.Length)

    # The temporary JSON must be OUTSIDE Git, readable only by this Windows user.
    # Unlike dotenv, JSON does not expand dollar signs in client-secret values.
    $secretDirectory = Join-Path $env:TEMP ("naga-prod-secrets-" + [Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $secretDirectory -ErrorAction Stop | Out-Null
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $acl = Get-Acl -LiteralPath $secretDirectory
    $acl.SetAccessRuleProtection($true, $false)
    $acl.SetOwner($identity.User)
    $rule = [Security.AccessControl.FileSystemAccessRule]::new(
        $identity.User, "FullControl", "ContainerInherit, ObjectInherit", "None", "Allow"
    )
    $acl.AddAccessRule($rule)
    Set-Acl -LiteralPath $secretDirectory -AclObject $acl -ErrorAction Stop
    $secretFile = Join-Path $secretDirectory "production.json"
    $values = [ordered]@{
        AUTH_GOOGLE_ID = $googleId
        AUTH_GOOGLE_SECRET = $googleSecret
        AUTH_SECRET = $sessionSecret
        ADMIN_BOOTSTRAP_EMAIL = $ownerEmail
    }
    $json = $values | ConvertTo-Json -Compress
    [IO.File]::WriteAllText($secretFile, $json, (New-Object Text.UTF8Encoding($false)))
    $json = $null
    $googleSecret = $null
    $sessionSecret = $null
    $values.Clear()

    Write-Host "Uploading only Worker naga-house. Temporary secrets JSON is access-restricted and removed after upload." -ForegroundColor Yellow
    Invoke-Checked "npx.cmd" @("--no-install", "cf", "deploy", "--mode", "production", "--prebuilt", "--no-provision", "--secrets-file", $secretFile)
    Write-Host "PRODUCTION_WORKER_UPLOADED" -ForegroundColor Green
    Invoke-Checked "node.exe" @("scripts/smoke-production.mjs")
    Write-Host "PRODUCTION_PRELAUNCH_RELEASE_PASSED" -ForegroundColor Green
    Write-Host "Next: manually test Google ADMIN and VISITOR login. This is NOT final public-launch approval."
} finally {
    # Remove ephemeral plaintext secrets even after a failed deployment.
    if ($secretFile -and (Test-Path -LiteralPath $secretFile)) {
        try { Remove-Item -LiteralPath $secretFile -Force -ErrorAction Stop }
        catch { Write-Warning "URGENT: temporary secret file cleanup failed. Delete the file manually." }
    }
    if ($secretDirectory -and (Test-Path -LiteralPath $secretDirectory)) {
        try { Remove-Item -LiteralPath $secretDirectory -Recurse -Force -ErrorAction Stop }
        catch { Write-Warning "Secret temp directory could not be deleted; check it manually." }
    }
    Pop-Location
}
) {
        throw "Invalid Production Google Client ID format."
    }
    if (-not $googleId.StartsWith("991431014730-o24", [StringComparison]::OrdinalIgnoreCase)) {
        throw "STOP: this does not match the NAGA HOUSE Production OAuth client shown in Google Cloud. Do not paste Staging client ID."
    }
    $googleSecret = Read-PrivateString "Paste NEW Google Production Client Secret (hidden)"
    if ([string]::IsNullOrWhiteSpace($googleSecret) -or $googleSecret.Length -lt 10) {
        throw "Invalid Google Client Secret length."
    }
    $ownerEmail = "housenaga95@gmail.com"

    # Generate an independent 512-bit Production session signing key.
    $random = New-Object byte[] 64
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($random) } finally { $rng.Dispose() }
    $sessionSecret = [Convert]::ToBase64String($random).TrimEnd('=').Replace('+','-').Replace('/','_')
    [Array]::Clear($random, 0, $random.Length)

    # The temporary JSON must be OUTSIDE Git, readable only by this Windows user.
    # Unlike dotenv, JSON does not expand dollar signs in client-secret values.
    $secretDirectory = Join-Path $env:TEMP ("naga-prod-secrets-" + [Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $secretDirectory -ErrorAction Stop | Out-Null
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $acl = Get-Acl -LiteralPath $secretDirectory
    $acl.SetAccessRuleProtection($true, $false)
    $acl.SetOwner($identity.User)
    $rule = [Security.AccessControl.FileSystemAccessRule]::new(
        $identity.User, "FullControl", "ContainerInherit, ObjectInherit", "None", "Allow"
    )
    $acl.AddAccessRule($rule)
    Set-Acl -LiteralPath $secretDirectory -AclObject $acl -ErrorAction Stop
    $secretFile = Join-Path $secretDirectory "production.json"
    $values = [ordered]@{
        AUTH_GOOGLE_ID = $googleId
        AUTH_GOOGLE_SECRET = $googleSecret
        AUTH_SECRET = $sessionSecret
        ADMIN_BOOTSTRAP_EMAIL = $ownerEmail
    }
    $json = $values | ConvertTo-Json -Compress
    [IO.File]::WriteAllText($secretFile, $json, (New-Object Text.UTF8Encoding($false)))
    $json = $null
    $googleSecret = $null
    $sessionSecret = $null
    $values.Clear()

    Write-Host "Uploading only Worker naga-house. Temporary secrets JSON is access-restricted and removed after upload." -ForegroundColor Yellow
    Invoke-Checked "npx.cmd" @("--no-install", "cf", "deploy", "--mode", "production", "--prebuilt", "--no-provision", "--secrets-file", $secretFile)
    Write-Host "PRODUCTION_WORKER_UPLOADED" -ForegroundColor Green
    Invoke-Checked "node.exe" @("scripts/smoke-production.mjs")
    Write-Host "PRODUCTION_PRELAUNCH_RELEASE_PASSED" -ForegroundColor Green
    Write-Host "Next: manually test Google ADMIN and VISITOR login. This is NOT final public-launch approval."
} finally {
    # Remove ephemeral plaintext secrets even after a failed deployment.
    if ($secretFile -and (Test-Path -LiteralPath $secretFile)) {
        try { Remove-Item -LiteralPath $secretFile -Force -ErrorAction Stop }
        catch { Write-Warning "URGENT: temporary secret file cleanup failed. Delete the file manually." }
    }
    if ($secretDirectory -and (Test-Path -LiteralPath $secretDirectory)) {
        try { Remove-Item -LiteralPath $secretDirectory -Recurse -Force -ErrorAction Stop }
        catch { Write-Warning "Secret temp directory could not be deleted; check it manually." }
    }
    Pop-Location
}
