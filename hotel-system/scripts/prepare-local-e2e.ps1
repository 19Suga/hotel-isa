Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$project = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$secrets = Join-Path $project 'supabase/.temp/start-secrets/supabase_edge_runtime_hotel-system/env/docker.env'
$destination = Join-Path $project '.env.e2e'
if (-not (Test-Path -LiteralPath $secrets)) { throw 'No se encontraron las claves de la instancia local del hotel.' }
if (Test-Path -LiteralPath $destination) { throw '.env.e2e ya existe; no se sobrescribe.' }

$values = @{}
foreach ($line in [IO.File]::ReadAllLines($secrets)) {
  if ($line -match '^([A-Z_]+)=(.*)$') {
    $values[$Matches[1]] = $Matches[2].Trim('"', "'")
  }
}
foreach ($key in @('SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY')) {
  if (-not $values.ContainsKey($key) -or -not $values[$key]) { throw "Falta $key en los secretos locales." }
}

$randomBytes = [byte[]]::new(24)
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($randomBytes)
$password = [BitConverter]::ToString($randomBytes).Replace('-', '')
$content = @(
  'E2E_SUPABASE_URL=http://127.0.0.1:55421'
  "E2E_SUPABASE_ANON_KEY=$($values['SUPABASE_ANON_KEY'])"
  "E2E_SUPABASE_SERVICE_ROLE_KEY=$($values['SUPABASE_SERVICE_ROLE_KEY'])"
  'E2E_ADMIN_EMAIL=admin@hotel-isa.test'
  "E2E_ADMIN_PASSWORD=$password"
  'E2E_CLIENT_EMAIL=cliente@hotel-isa.test'
  "E2E_CLIENT_PASSWORD=$password"
)
[IO.File]::WriteAllText($destination, ($content -join "`n") + "`n", [Text.UTF8Encoding]::new($false))
Write-Host 'Credenciales sintéticas locales preparadas en .env.e2e (archivo ignorado por Git).'
