# NAGA HOUSE: copy ONE reviewed public-event proposal to NEW Production D1 as DRAFT.
# No user/account/session rows; never writes to Staging or publishes automatically.
# Run after production owner login succeeds.
# Dry-run: .\scripts\seed-rixos-production-draft.ps1
# Apply: powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\seed-rixos-production-draft.ps1 -Apply
[CmdletBinding()]
param([switch]$Apply)
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$account = "230da8f12c2a10e9502e0254b633f08c"
$prodDb = "6eef5aff-5045-4c4c-b2ce-bb7b41b9dbc1"
$stageDb = "403eb830-9185-46d3-96eb-d004e0fb563d"
$branch = "fix/email-verification-20261206"
$slug = "new-year-gala-dinner-rixos-obhur-jeddah-2026"
$env:CLOUDFLARE_ACCOUNT_ID = $account
$env:TEMP = "D:\NAGA-TEMP"
$env:TMP = "D:\NAGA-TEMP"
$env:npm_config_cache = "D:\NAGA-NPM-CACHE"

function SqlText {
    param([AllowNull()][string]$Value)
    if ($null -eq $Value) { return "NULL" }
    $bytes = [Text.Encoding]::UTF8.GetBytes($Value)
    $hex = [BitConverter]::ToString($bytes).Replace("-", "")
    return "CAST(X'$hex' AS TEXT)"
}
function RunD1 {
    param([string]$Database, [string]$Query)
    if ($Database -ne $prodDb) { throw "STOP: remote writes permitted only to the new Production D1." }
    $ErrorActionPreference = "Continue"
    try {
        & npx.cmd --no-install cf d1 query $Database --sql $Query
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = "Stop" }
    if ($code -ne 0) { throw "STOP: remote D1 query failed (exit $code); inspect above. No retry without reviewing target row." }
}
if ($root -ne "D:\NAGA-HOUSE-DELIVERY") { throw "STOP: only D:\NAGA-HOUSE-DELIVERY." }
Push-Location $root
try {
    if ((& git branch --show-current).Trim() -ne $branch) { throw "STOP: wrong Git branch." }
    if (($(& git status --porcelain --untracked-files=normal) -join "").Trim()) {
        throw "STOP: uncommitted changes; do not overwrite."
    }
    $cfg = [IO.File]::ReadAllText((Join-Path $root "cloudflare.config.ts"))
    if (-not $cfg.Contains($prodDb) -or -not $cfg.Contains($stageDb) -or $prodDb -eq $stageDb) {
        throw "STOP: D1 environment boundary not verified."
    }
    $draftPath = Join-Path $root "docs/staging-event-drafts/rixos-obhur-gala-2026.json"
    $data = Get-Content $draftPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($data.slug -cne $slug -or $data.status -cne "draft" -or
        $data.ticketProvider -cne "platinumlist" -or
        $data.category -cne "dining" -or
        $data.eventDate -cne "2026-12-31" -or
        $data.amountFrom -ne 299) {
        throw "STOP: proposed event metadata changed; must review source."
    }
    $u = [Uri]::new([string]$data.ticketUrl)
    $image = [Uri]::new([string]$data.imageUrl)
    if ($u.Scheme -ne "https" -or $u.Host -ne "jeddah.platinumlist.net" -or
        -not $u.AbsolutePath.Contains("/110469/") -or
        $image.Scheme -ne "https" -or $image.Host -ne "images.unsplash.com") {
        throw "STOP: event-specific official ticket or approved illustrative image URL failed validation."
    }
    $day = [DateTime]::ParseExact([string]$data.startAt, "yyyy-MM-dd'T'HH:mm", [Globalization.CultureInfo]::InvariantCulture)
    $utc = ([DateTimeOffset]::new($day, [TimeSpan]::FromHours(3))).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fff'Z'", [Globalization.CultureInfo]::InvariantCulture)
    if ($utc -ne "2026-12-31T16:00:00.000Z") { throw "STOP: 19:00 Saudi time conversion failed." }

    Write-Host "READY: One real Rixos 31 Dec 2026 event; official Platinumlist ticket; illustrative Unsplash image." -ForegroundColor Cyan
    Write-Host "TARGET Production D1: $prodDb (Staging not modified)" -ForegroundColor Cyan
    Write-Host "EVENT STATUS: DRAFT ONLY. No public listing and no ticket sales within NAGA HOUSE." -ForegroundColor Yellow
    if (-not $Apply) {
        Write-Host "DRY_RUN_ONLY: pass -Apply to create one draft with a unique slug. No database writes performed." -ForegroundColor Green
        return
    }
    $confirmed = Read-Host "Type IMPORT-ONE-RIXOS-DRAFT to authorize one Production D1 draft insert"
    if ($confirmed -cne "IMPORT-ONE-RIXOS-DRAFT") { throw "Import cancelled; no database writes." }

    # UTF-8 text is encoded as SQLite X'hex' so Windows native-command quoting
    # cannot corrupt Arabic content or introduce SQL injection.
    $eventId = [Guid]::NewGuid().ToString()
    $cols = @("id","slug","title_ar","title_en","description_ar","image_url",
      "category","city","venue","start_at","event_date","schedule_label",
      "amount_from","ticket_provider","ticket_url","status","featured")
    $val = @(
      (SqlText $eventId), (SqlText $slug), (SqlText ([string]$data.titleAr)),
      (SqlText ([string]$data.titleEn)), (SqlText ([string]$data.descriptionAr)),
      (SqlText ([string]$data.imageUrl)), (SqlText "dining"), (SqlText "jeddah"),
      (SqlText ([string]$data.venue)), (SqlText $utc),
      (SqlText "2026-12-31"), (SqlText ([string]$data.scheduleLabel)),
      "299", (SqlText "platinumlist"), (SqlText ([string]$data.ticketUrl)),
      (SqlText "draft"), "0"
    )
    if ($cols.Count -ne $val.Count) { throw "STOP: internal field-count mismatch." }
    $sql = "INSERT INTO events (" + ($cols -join ",") + ") SELECT " + ($val -join ",") +
        " WHERE NOT EXISTS (SELECT 1 FROM events WHERE slug=" + (SqlText $slug) + ")"
    RunD1 $prodDb $sql
    # Preserve an explicit operations audit with no impersonated admin actor.
    # An existing slug never creates an extra audit record: we use the new UUID.
    $auditId = [Guid]::NewGuid().ToString()
    $auditAfter = '{"slug":"new-year-gala-dinner-rixos-obhur-jeddah-2026","status":"draft","origin":"reviewed_editorial_proposal"}'
    $auditSql = "INSERT INTO admin_audit_logs (id,actor_admin_id,action,entity_type,entity_id,after_json) SELECT " +
        (SqlText $auditId) + ",NULL," + (SqlText "event.ops_import") + "," +
        (SqlText "event") + "," + (SqlText $eventId) + "," + (SqlText $auditAfter) +
        " FROM events WHERE id=" + (SqlText $eventId)
    RunD1 $prodDb $auditSql
    $checkSql = "SELECT slug, status, event_date, start_at, amount_from, ticket_provider FROM events WHERE slug=" + (SqlText $slug) + " LIMIT 1"
    RunD1 $prodDb $checkSql
    Write-Host "PRODUCTION_RIXOS_DRAFT_INSERT_ATTEMPTED" -ForegroundColor Green
    Write-Host "Check the result above for status=draft. Review and publish via authenticated Production admin; never publish without editorial verification." -ForegroundColor Yellow
    Write-Host "NO_STAGING_WRITES_NO_DEPLOY_NO_SECRET_ROTATION" -ForegroundColor Green
} finally {
    Pop-Location
}
