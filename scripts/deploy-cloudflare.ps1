<#
.SYNOPSIS
  Sube la base de datos de BarberKing a Cloudflare D1 y deja wrangler.toml listo.

.DESCRIPTION
  1. Comprueba la sesión de Cloudflare (npx wrangler whoami).
  2. Busca o crea la base de datos D1 indicada.
  3. Escribe el database_id real en wrangler.toml.
  4. Aplica d1/schema.sql y d1/seed.sql en remoto (--remote).
  5. Verifica las tablas y los datos semilla.
  6. Opcionalmente despliega el Worker (-DeployWorker).
  7. Muestra los valores que debes pegar en .env para la API PHP.

.EXAMPLE
  npx wrangler login
  powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1 -Login -DeployWorker -DatabaseName barberking-db

.NOTES
  Requiere Node.js (npx) y sesión de Cloudflare, o la variable de entorno
  CLOUDFLARE_API_TOKEN con permisos de D1 Edit + Workers (si usas -DeployWorker).
#>
[CmdletBinding()]
param(
  [string]$DatabaseName = "barberking-db",
  [string]$ConfigPath = "",
  [switch]$Login,
  [switch]$DeployWorker,
  [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"
$env:WRANGLER_SEND_METRICS = "false"
$env:WRANGLER_HIDE_BANNER = "true"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($ConfigPath)) {
  $ConfigPath = Join-Path $ProjectRoot "wrangler.toml"
}

function Write-Step([string]$Text) {
  Write-Host ""
  Write-Host ("=== " + $Text + " ===") -ForegroundColor Yellow
}

function Invoke-Npx {
  param(
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [switch]$AllowFail
  )
  Write-Host ("> npx " + ($Arguments -join " ")) -ForegroundColor DarkGray
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $raw = & npx @Arguments 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
  }
  $text = ($raw -join "`n")
  if ($raw) {
    $raw | ForEach-Object { Write-Host ("  " + $_) -ForegroundColor DarkGray }
  }
  if (-not $AllowFail -and $code -ne 0) {
    throw "El comando falló (código $code): npx $($Arguments -join ' ')"
  }
  return [pscustomobject]@{ Code = $code; Output = $text }
}

function Get-TomlDatabaseId([string]$Path) {
  if (-not (Test-Path $Path)) { return "" }
  $content = [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
  if ($content -match '(?m)^\s*database_id\s*=\s*"([^"]*)"') { return $Matches[1] }
  return ""
}

function Find-D1DatabaseId([string]$Name) {
  $list = Invoke-Npx -Arguments @("wrangler", "d1", "list", "--json") -AllowFail
  if ($list.Code -ne 0) { return "" }
  $jsonText = $list.Output
  $start = $jsonText.IndexOf("[")
  $end = $jsonText.LastIndexOf("]")
  if ($start -lt 0 -or $end -le $start) { return "" }
  try {
    $databases = $jsonText.Substring($start, $end - $start + 1) | ConvertFrom-Json
    $found = $databases | Where-Object { $_.name -eq $Name } | Select-Object -First 1
    if ($found) {
      if ($found.uuid) { return [string]$found.uuid }
      if ($found.database_id) { return [string]$found.database_id }
    }
  } catch {
    return ""
  }
  return ""
}

Push-Location $ProjectRoot
try {
  Write-Host "BarberKing -> Cloudflare D1" -ForegroundColor Cyan
  Write-Host ("Proyecto: " + $ProjectRoot)

  if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
    throw "No se encontró npx. Instala Node.js 18+ desde https://nodejs.org y vuelve a intentarlo."
  }
  foreach ($required in @("wrangler.toml", "d1\schema.sql", "d1\seed.sql")) {
    if (-not (Test-Path (Join-Path $ProjectRoot $required))) {
      throw "Falta el archivo requerido: $required"
    }
  }

  if ($Login) {
    Write-Step "Iniciando sesión en Cloudflare"
    & npx wrangler login
    if ($LASTEXITCODE -ne 0) { throw "No se pudo completar el inicio de sesión (wrangler login)." }
  }

  Write-Step "1/5 Verificando autenticación"
  $who = Invoke-Npx -Arguments @("wrangler", "whoami") -AllowFail
  if ($who.Code -ne 0 -or $who.Output -match "not authenticated|not logged in|You are not authenticated") {
    Write-Host ""
    Write-Host "No hay una sesión activa de Cloudflare." -ForegroundColor Red
    Write-Host "Ejecuta primero:" -ForegroundColor White
    Write-Host "  npx wrangler login" -ForegroundColor Cyan
    Write-Host "o vuelve a correr este script con el parámetro -Login:" -ForegroundColor White
    Write-Host "  powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1 -Login" -ForegroundColor Cyan
    Write-Host "También puedes definir CLOUDFLARE_API_TOKEN en tu entorno." -ForegroundColor DarkGray
    exit 1
  }

  $accountId = ""
  if ($env:CLOUDFLARE_ACCOUNT_ID) {
    $accountId = $env:CLOUDFLARE_ACCOUNT_ID
  } elseif ($who.Output -match '\b[0-9a-f]{32}\b') {
    $accountId = $Matches[0]
  }

  Write-Step "2/5 Buscando o creando la base D1 '$DatabaseName'"
  $dbId = Find-D1DatabaseId -Name $DatabaseName

  if (-not $dbId) {
    $create = Invoke-Npx -Arguments @("wrangler", "d1", "create", $DatabaseName) -AllowFail
    if ($create.Code -ne 0) {
      # Puede existir ya (por ejemplo si otra cuenta o una ejecución previa la creó)
      $dbId = Find-D1DatabaseId -Name $DatabaseName
      if (-not $dbId) {
        throw "No se pudo crear la base D1 '$DatabaseName'. Revisa el mensaje de wrangler arriba."
      }
    }
    if (-not $dbId -and $create.Output -match 'database_id\s*=\s*"([^"]+)"') {
      $dbId = $Matches[1]
    }
    if (-not $dbId -and $create.Output -match '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})') {
      $dbId = $Matches[1]
    }
    if (-not $dbId) { $dbId = Find-D1DatabaseId -Name $DatabaseName }
  }

  if (-not $dbId) {
    $configured = Get-TomlDatabaseId -Path $ConfigPath
    if ($configured -and $configured -notmatch '^REEMPLAZA') {
      $dbId = $configured
      Write-Host "Usando el database_id ya presente en wrangler.toml." -ForegroundColor DarkYellow
    }
  }
  if (-not $dbId) {
    throw "No se obtuvo el database_id de '$DatabaseName'. Ejecuta 'npx wrangler d1 list' y revisa tu cuenta."
  }
  Write-Host ("Base D1 lista: " + $DatabaseName + " (" + $dbId + ")") -ForegroundColor Green

  Write-Step "3/5 Actualizando wrangler.toml"
  $toml = [System.IO.File]::ReadAllText($ConfigPath, [System.Text.Encoding]::UTF8)
  $newToml = [regex]::Replace(
    $toml,
    '(?m)^(\s*database_id\s*=\s*")[^"]*(")',
    { param($m) $m.Groups[1].Value + $dbId + $m.Groups[2].Value }
  )
  $newToml = [regex]::Replace(
    $newToml,
    '(?m)^(\s*database_name\s*=\s*")[^"]*(")',
    { param($m) $m.Groups[1].Value + $DatabaseName + $m.Groups[2].Value }
  )
  if ($newToml -ne $toml) {
    [System.IO.File]::WriteAllText($ConfigPath, $newToml, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "wrangler.toml actualizado con el database_id real." -ForegroundColor Green
  } else {
    Write-Host "wrangler.toml ya estaba actualizado."
  }

  Write-Step "4/5 Aplicando esquema y datos semilla en D1 remoto"
  Invoke-Npx -Arguments @("wrangler", "d1", "execute", $DatabaseName, "--remote", "--file=d1/schema.sql") | Out-Null
  Write-Host "Esquema aplicado (d1/schema.sql)." -ForegroundColor Green
  if (-not $SkipSeed) {
    Invoke-Npx -Arguments @("wrangler", "d1", "execute", $DatabaseName, "--remote", "--file=d1/seed.sql") | Out-Null
    Write-Host "Datos semilla cargados (d1/seed.sql)." -ForegroundColor Green
  } else {
    Write-Host "Seed omitido por -SkipSeed." -ForegroundColor DarkYellow
  }

  Write-Step "5/5 Verificando contenido de la base"
  Invoke-Npx -Arguments @(
    "wrangler", "d1", "execute", $DatabaseName, "--remote",
    "--command", "SELECT (SELECT COUNT(*) FROM services) AS services, (SELECT COUNT(*) FROM barbers) AS barbers, (SELECT COUNT(*) FROM settings) AS settings;"
  ) | Out-Null
  Write-Host "Verificación ejecutada." -ForegroundColor Green

  if ($DeployWorker) {
    Write-Step "Desplegando el Worker (wrangler deploy)"
    Invoke-Npx -Arguments @("wrangler", "deploy") | Out-Null
    Write-Host "Worker desplegado. Revisa la URL que mostró wrangler arriba." -ForegroundColor Green
  }

  Write-Host ""
  Write-Host "============================================================" -ForegroundColor Green
  Write-Host "  Cloudflare D1 lista para BarberKing" -ForegroundColor Green
  Write-Host "============================================================" -ForegroundColor Green
  Write-Host ("  D1 Database : " + $DatabaseName)
  Write-Host ("  Database ID : " + $dbId)
  if ($accountId) { Write-Host ("  Account ID  : " + $accountId) } else { Write-Host "  Account ID  : ejecuta 'npx wrangler whoami' para verlo" -ForegroundColor DarkYellow }
  Write-Host ""
  Write-Host "Siguiente paso (API PHP con Cloudflare D1):" -ForegroundColor Cyan
  Write-Host "  1. Crea un API Token en https://dash.cloudflare.com/profile/api-tokens"
  Write-Host "     Plantilla 'Custom token' con permiso: Account -> D1 -> Edit."
  Write-Host "  2. Crea un archivo .env en la raíz del proyecto con:"
  Write-Host "       CF_ACCOUNT_ID=$accountId"
  Write-Host "       CF_D1_DATABASE_ID=$dbId"
  Write-Host "       CF_API_TOKEN=tu_token_con_permiso_D1_Edit"
  Write-Host "       ADMIN_PIN=barberking2026"
  Write-Host "     (ver config/env.example)"
  Write-Host "  3. Abre admin.php (o admin.html): el panel detectará 'Cloudflare D1'."
  Write-Host ""
  if (-not $DeployWorker) {
    Write-Host "Worker (opcional):" -ForegroundColor Cyan
    Write-Host "  - Para desplegarlo ahora: vuelve a ejecutar con -DeployWorker"
    Write-Host "  - Define el PIN secreto:  npx wrangler secret put ADMIN_PIN"
    Write-Host "  - Pega la URL del Worker en: Panel del Dueño -> Ajustes -> URL del backend"
    Write-Host ""
  } else {
    Write-Host "Recuerda definir el PIN del Worker: npx wrangler secret put ADMIN_PIN" -ForegroundColor DarkYellow
    Write-Host ""
  }
} finally {
  Pop-Location
}
