<#
.SYNOPSIS
  Sube la base de datos de BarberKing a Cloudflare D1 y deja wrangler.toml listo.

.DESCRIPTION
  1. Comprueba la sesión de Cloudflare (npx wrangler whoami).
  2. Busca o crea la base de datos D1 indicada.
  3. Escribe el database_id real en wrangler.toml.
  4. Aplica d1/schema.sql y d1/seed.sql en remoto (--remote).
  5. Verifica las tablas y los datos semilla.
  6. Opcionalmente despliega el Worker (-DeployWorker) y configura el secreto ADMIN_PIN.
  7. Opcionalmente publica el sitio estático y el panel en Cloudflare Pages (-DeployPages).
  8. Muestra los valores que debes pegar en .env para la API PHP.

.EXAMPLE
  npx wrangler login
  powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1 -Login -DeployWorker -DatabaseName barberking-db

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\deploy-cloudflare.ps1 -AccountId ab64078d392dae383a5028e2373162d6 -DeployWorker -DeployPages

.NOTES
  Requiere Node.js (npx) y sesión de Cloudflare, o la variable de entorno
  CLOUDFLARE_API_TOKEN con permisos de D1 Edit + Workers Scripts Edit (si usas -DeployWorker).
  Si tu login tiene varias cuentas, indica -AccountId o define CLOUDFLARE_ACCOUNT_ID.
  Los comandos de Wrangler se ejecutan fuera de la carpeta del proyecto para que el
  CF_API_TOKEN (solo D1) del archivo .env no interfiera con la sesión OAuth al desplegar.
#>
[CmdletBinding()]
param(
  [string]$DatabaseName = "barberking-db",
  [string]$AccountId = "",
  [string]$ConfigPath = "",
  [string]$AdminPin = "",
  [string]$PagesProject = "barberking",
  [switch]$Login,
  [switch]$DeployWorker,
  [switch]$DeployPages,
  [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"
$env:WRANGLER_SEND_METRICS = "false"
$env:WRANGLER_HIDE_BANNER = "true"
if (-not [string]::IsNullOrWhiteSpace($AccountId)) {
  $env:CLOUDFLARE_ACCOUNT_ID = $AccountId
}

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
    [switch]$AllowFail,
    [string]$WorkDir = "",
    [string]$InputText = $null
  )
  Write-Host ("> npx " + ($Arguments -join " ")) -ForegroundColor DarkGray
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $pushed = $false
  try {
    if (-not [string]::IsNullOrWhiteSpace($WorkDir)) {
      Push-Location $WorkDir
      $pushed = $true
    }
    $npxArgs = @("--yes") + $Arguments
    if ($null -ne $InputText) {
      $raw = $InputText | & npx @npxArgs 2>&1 | ForEach-Object { "$_" }
    } else {
      $raw = & npx @npxArgs 2>&1 | ForEach-Object { "$_" }
    }
    $code = $LASTEXITCODE
  } finally {
    if ($pushed) { Pop-Location }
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

function Get-DotEnvValue([string]$Path, [string]$Key) {
  if (-not (Test-Path $Path)) { return "" }
  foreach ($line in [System.IO.File]::ReadAllLines($Path, [System.Text.Encoding]::UTF8)) {
    if ($line -match ('^\s*' + [regex]::Escape($Key) + '\s*=\s*(.*)$')) {
      return $Matches[1].Trim().Trim('"').Trim("'")
    }
  }
  return ""
}

function Find-D1DatabaseId([string]$Name, [string]$WorkDir) {
  $list = Invoke-Npx -Arguments @("wrangler", "d1", "list", "--json") -AllowFail -WorkDir $WorkDir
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
$WranglerTmp = Join-Path ([System.IO.Path]::GetTempPath()) ("barberking-wrangler-" + [guid]::NewGuid().ToString("N"))
try {
  New-Item -ItemType Directory -Force -Path $WranglerTmp | Out-Null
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
    Push-Location $WranglerTmp
    try {
      & npx --yes wrangler login
      $loginCode = $LASTEXITCODE
    } finally {
      Pop-Location
    }
    if ($loginCode -ne 0) { throw "No se pudo completar el inicio de sesión (wrangler login)." }
  }

  Write-Step "1/5 Verificando autenticación"
  $who = Invoke-Npx -Arguments @("wrangler", "whoami") -AllowFail -WorkDir $WranglerTmp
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
  $dbId = Find-D1DatabaseId -Name $DatabaseName -WorkDir $WranglerTmp

  if (-not $dbId) {
    $create = Invoke-Npx -Arguments @("wrangler", "d1", "create", $DatabaseName) -AllowFail -WorkDir $WranglerTmp
    if ($create.Code -ne 0) {
      # Puede existir ya (por ejemplo si otra cuenta o una ejecución previa la creó)
      $dbId = Find-D1DatabaseId -Name $DatabaseName -WorkDir $WranglerTmp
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
    if (-not $dbId) { $dbId = Find-D1DatabaseId -Name $DatabaseName -WorkDir $WranglerTmp }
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
  $schemaFile = Join-Path $ProjectRoot "d1\schema.sql"
  $seedFile = Join-Path $ProjectRoot "d1\seed.sql"
  Invoke-Npx -Arguments @("wrangler", "d1", "execute", $DatabaseName, "--remote", "--file=$schemaFile") -WorkDir $WranglerTmp | Out-Null
  Write-Host "Esquema aplicado (d1/schema.sql)." -ForegroundColor Green
  if (-not $SkipSeed) {
    Invoke-Npx -Arguments @("wrangler", "d1", "execute", $DatabaseName, "--remote", "--file=$seedFile") -WorkDir $WranglerTmp | Out-Null
    Write-Host "Datos semilla cargados (d1/seed.sql)." -ForegroundColor Green
  } else {
    Write-Host "Seed omitido por -SkipSeed." -ForegroundColor DarkYellow
  }

  Write-Step "5/5 Verificando contenido de la base"
  Invoke-Npx -Arguments @(
    "wrangler", "d1", "execute", $DatabaseName, "--remote",
    "--command", "SELECT (SELECT COUNT(*) FROM services) AS services, (SELECT COUNT(*) FROM barbers) AS barbers, (SELECT COUNT(*) FROM settings) AS settings;"
  ) -WorkDir $WranglerTmp | Out-Null
  Write-Host "Verificación ejecutada." -ForegroundColor Green

  if ($DeployWorker) {
    Write-Step "Desplegando el Worker (wrangler deploy)"
    Invoke-Npx -Arguments @("wrangler", "deploy", "--config", $ConfigPath) -WorkDir $WranglerTmp | Out-Null
    Write-Host "Worker desplegado. Revisa la URL que mostró wrangler arriba." -ForegroundColor Green

    $workerPin = $AdminPin
    if ([string]::IsNullOrWhiteSpace($workerPin)) {
      $workerPin = Get-DotEnvValue -Path (Join-Path $ProjectRoot ".env") -Key "ADMIN_PIN"
    }
    if (-not [string]::IsNullOrWhiteSpace($workerPin)) {
      Write-Step "Configurando secreto ADMIN_PIN en el Worker"
      Invoke-Npx -Arguments @("wrangler", "secret", "put", "ADMIN_PIN", "--config", $ConfigPath) -WorkDir $WranglerTmp -InputText $workerPin | Out-Null
      Write-Host "Secreto ADMIN_PIN cargado en el Worker." -ForegroundColor Green
    } else {
      Write-Host "No se encontró ADMIN_PIN (-AdminPin o .env). Defínelo con: npx wrangler secret put ADMIN_PIN" -ForegroundColor DarkYellow
    }

    foreach ($emailKey in @("RESEND_API_KEY", "EMAIL_FROM", "BREVO_API_KEY", "EMAIL_WEBHOOK_URL")) {
      $emailVal = Get-DotEnvValue -Path (Join-Path $ProjectRoot ".env") -Key $emailKey
      if (-not [string]::IsNullOrWhiteSpace($emailVal)) {
        Write-Step "Configurando secreto $emailKey en el Worker"
        Invoke-Npx -Arguments @("wrangler", "secret", "put", $emailKey, "--config", $ConfigPath) -WorkDir $WranglerTmp -InputText $emailVal | Out-Null
        Write-Host "Secreto $emailKey cargado en el Worker." -ForegroundColor Green
      }
    }
  }

  if ($DeployPages) {
    Write-Step "Publicando sitio y panel en Cloudflare Pages"
    foreach ($required in @("index.html", "admin.html", "assets\css\styles.css", "assets\css\admin.css", "assets\js\config.js", "assets\js\app.js", "assets\js\admin.js")) {
      if (-not (Test-Path (Join-Path $ProjectRoot $required))) {
        throw "Falta el archivo requerido para Pages: $required. Ejecuta 'php tools/build-static.php' si hace falta."
      }
    }

    $pagesList = Invoke-Npx -Arguments @("wrangler", "pages", "project", "list", "--json") -AllowFail -WorkDir $WranglerTmp
    $pagesExists = $pagesList.Code -eq 0 -and ($pagesList.Output -match ('"Project Name":\s*"' + [regex]::Escape($PagesProject) + '"'))
    if (-not $pagesExists) {
      Invoke-Npx -Arguments @("wrangler", "pages", "project", "create", $PagesProject, "--production-branch=main", "--force") -WorkDir $WranglerTmp | Out-Null
      Write-Host "Proyecto de Pages '$PagesProject' creado." -ForegroundColor Green
    }

    $stage = Join-Path $WranglerTmp "pages-stage"
    New-Item -ItemType Directory -Force -Path (Join-Path $stage "assets\css"), (Join-Path $stage "assets\js"), (Join-Path $stage "images") | Out-Null
    Copy-Item (Join-Path $ProjectRoot "index.html") -Destination $stage
    Copy-Item (Join-Path $ProjectRoot "admin.html") -Destination $stage
    Copy-Item (Join-Path $ProjectRoot "assets\css\*") -Destination (Join-Path $stage "assets\css")
    Copy-Item (Join-Path $ProjectRoot "assets\js\*") -Destination (Join-Path $stage "assets\js")
    Copy-Item (Join-Path $ProjectRoot "images\*.webp") -Destination (Join-Path $stage "images")

    Invoke-Npx -Arguments @(
      "wrangler", "pages", "deploy", $stage,
      "--project-name=$PagesProject",
      "--branch=main",
      "--commit-dirty=true",
      "--commit-message=BarberKing: sitio y panel conectados a Cloudflare D1"
    ) -WorkDir $WranglerTmp | Out-Null
    Write-Host "Sitio y panel publicados en Cloudflare Pages (proyecto '$PagesProject')." -ForegroundColor Green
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
    Write-Host "  - Define el PIN secreto:  npx wrangler secret put ADMIN_PIN (o usa -AdminPin)"
    Write-Host "  - Pega la URL del Worker en: Panel del Dueño -> Ajustes -> URL del backend"
    Write-Host ""
  } else {
    Write-Host "El Worker ya está desplegado. Copia su URL (https://barberking.<subdominio>.workers.dev) en assets/js/config.js -> backendUrl." -ForegroundColor Cyan
    Write-Host ""
  }
  if ($DeployPages) {
    Write-Host "Pages: proyecto '$PagesProject' actualizado. Revisa arriba la URL publicada (sitio en / y panel en /admin)." -ForegroundColor Cyan
    Write-Host ""
  } else {
    Write-Host "Pages (opcional): vuelve a ejecutar con -DeployPages para publicar index.html y admin.html en Cloudflare Pages." -ForegroundColor DarkGray
    Write-Host ""
  }
} finally {
  Pop-Location
  if (Test-Path $WranglerTmp) {
    Remove-Item -Recurse -Force -Path $WranglerTmp -ErrorAction SilentlyContinue
  }
}
