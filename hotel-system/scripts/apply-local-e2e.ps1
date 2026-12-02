Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# La CLI usa TCP local; no necesita acceso al socket de Docker Desktop.
$schema = Join-Path $PSScriptRoot '../supabase/local-only'
$files = @(
  '00_tables.sql', '10_functions.sql', '11_functions.sql',
  '12_functions.sql', '13_functions.sql', '20_constraints.sql',
  '30_derived.sql', '40_permissions_auth.sql', '50_catalog.sql'
)
foreach ($file in $files) {
  if (-not (Test-Path -LiteralPath (Join-Path $schema $file))) {
    throw "Falta el archivo local: $file"
  }
}

$netstat = @(netstat -ano -p tcp)
foreach ($port in @(55421, 55422, 55423, 55424, 55427)) {
  $listeners = @($netstat | ForEach-Object {
    $parts = $_.Trim() -split '\s+'
    if ($parts.Count -ge 5 -and $parts[0] -eq 'TCP' -and
        $parts[1] -match ":$port$" -and $parts[3] -in @('LISTENING', 'ESCUCHANDO')) {
      $parts[1]
    }
  })
  if ($port -in @(55421, 55422) -and $listeners.Count -eq 0) {
    throw "La API o la BD local no escucha en el puerto $port."
  }
  if (@($listeners | Where-Object { $_ -notin @("127.0.0.1:$port", "[::1]:$port") }).Count -gt 0) {
    throw "El puerto $port está publicado fuera de loopback."
  }
}

$project = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$previousHome = $env:SUPABASE_HOME
$env:SUPABASE_HOME = Join-Path $project '../.supabase-home'
$compiled = Join-Path $env:TEMP ('hotel-e2e-' + [guid]::NewGuid().ToString('N') + '.sql')
try {
  Push-Location $project
  try {
    # La CLI escribe el destino en stderr incluso cuando la consulta sale bien.
    $ErrorActionPreference = 'Continue'
    $probe = @(npx supabase db query --read-only "SELECT current_database() AS database, current_user AS role" 2>&1)
    if ($LASTEXITCODE -ne 0 -or (($probe | Out-String) -notmatch 'Target: local stack \(127\.0\.0\.1:55422\)')) {
      throw 'La CLI no apunta a la base local del hotel en 127.0.0.1:55422.'
    }
    node (Join-Path $PSScriptRoot 'compile-local-e2e-sql.mjs') $compiled
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo compilar el esquema local.' }
    npx supabase db query --file $compiled
    if ($LASTEXITCODE -ne 0) { throw 'Falló la importación local; la transacción fue revertida.' }
    $ErrorActionPreference = 'Stop'
  } finally { Pop-Location }
} finally {
  if (Test-Path -LiteralPath $compiled) { Remove-Item -LiteralPath $compiled }
  $env:SUPABASE_HOME = $previousHome
}
Write-Host 'Esquema y catálogos ficticios instalados únicamente en Supabase local.'
