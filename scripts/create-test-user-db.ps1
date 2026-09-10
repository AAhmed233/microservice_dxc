<#
.SYNOPSIS
  Insere l'utilisateur de test dans auth-db, puis teste la connexion reelle.

.DESCRIPTION
  Equivalent PowerShell de scripts/create-test-user-db.sh -- meme comportement :
    0. Affiche la structure reelle de la table app_user (noms de colonnes Hibernate)
    1. Insere l'utilisateur via scripts/create-test-user.sql (idempotent, ON CONFLICT DO NOTHING)
    2. Teste la connexion via l'endpoint reellement utilise par le frontend (POST /auth/login)
    3. Decode l'entete et la charge utile du JWT recu (signature non verifiee ici)

  Ne modifie AUCUN schema de base de donnees : le fichier SQL execute est le
  meme scripts/create-test-user.sql qu'en bash (un simple INSERT + SELECT).

.PARAMETER DbContainer
  Nom du conteneur Docker PostgreSQL d'auth-db. Par defaut : auth-db.

.PARAMETER Gateway
  URL de base de la passerelle HAProxy. Par defaut : http://localhost:8080.

.EXAMPLE
  .\scripts\create-test-user-db.ps1

.EXAMPLE
  .\scripts\create-test-user-db.ps1 -Gateway http://localhost:8080 -DbContainer auth-db
#>

[CmdletBinding()]
param(
    [string]$DbContainer = $(if ($env:DB_CONTAINER) { $env:DB_CONTAINER } else { 'auth-db' }),
    [string]$Gateway     = $(if ($env:GATEWAY)      { $env:GATEWAY }      else { 'http://localhost:8080' })
)

$ErrorActionPreference = 'Stop'

$Username = 'test.transfer'
$Password = 'TestTransfer123!'

# Dossier du script : equivalent de $(dirname "$0") en bash.
$ScriptDir = $PSScriptRoot
$SqlFile   = Join-Path $ScriptDir 'create-test-user.sql'

function Write-Section([string]$Text) {
    Write-Host ''
    Write-Host "== $Text =="
}

# =============================================================================
# 0. Structure reelle de la table (les noms de colonnes viennent d'Hibernate)
# =============================================================================
Write-Section '0. Structure reelle de la table (les noms de colonnes viennent d''Hibernate)'
docker exec -i $DbContainer psql -U auth -d auth -c '\d app_user'
if ($LASTEXITCODE -ne 0) {
    Write-Error "Impossible de lire la structure de app_user dans le conteneur '$DbContainer'."
    exit 1
}

# =============================================================================
# 1. Insertion (idempotente : ON CONFLICT (username) DO NOTHING dans le .sql)
# =============================================================================
Write-Section '1. Insertion'
if (-not (Test-Path $SqlFile)) {
    Write-Error "Fichier SQL introuvable : $SqlFile"
    exit 1
}
Get-Content -Raw $SqlFile | docker exec -i $DbContainer psql -U auth -d auth -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) {
    Write-Error 'Echec de l''insertion SQL.'
    exit 1
}

# =============================================================================
# 2. Test de connexion via l'endpoint utilise par le frontend
# =============================================================================
Write-Section '2. Test de connexion via l''endpoint utilise par le frontend'

$loginBody = @{ username = $Username; password = $Password } | ConvertTo-Json -Compress
$statusCode = $null
$responseBody = $null

try {
    $resp = Invoke-WebRequest -Uri "$Gateway/auth/login" -Method Post `
        -ContentType 'application/json' -Body $loginBody -UseBasicParsing
    $statusCode   = [int]$resp.StatusCode
    $responseBody = $resp.Content
}
catch {
    # PowerShell leve une exception sur les codes HTTP d'erreur (4xx/5xx) :
    # on recupere quand meme le code et le corps, comme le ferait curl.
    if ($_.Exception.Response) {
        $statusCode = [int]$_.Exception.Response.StatusCode.value__
        try {
            $stream = $_.Exception.Response.GetResponseStream()
            $reader = New-Object System.IO.StreamReader($stream)
            $responseBody = $reader.ReadToEnd()
        } catch { $responseBody = '' }
    }
    else {
        Write-Error "Gateway injoignable sur $Gateway : $($_.Exception.Message)"
        exit 1
    }
}

Write-Host "HTTP $statusCode"
Write-Host $responseBody

if ($statusCode -ne 200) {
    Write-Host ''
    Write-Host 'ECHEC de la connexion. Pistes :'
    Write-Host '  - auth-service met en cache ? redemarrez-le :  docker compose restart auth-service'
    Write-Host '  - le hachage n''a pas ete insere tel quel (guillemets du shell) : verifiez la longueur = 60'
    exit 1
}

# =============================================================================
# 3. Contenu du JWT (entete et charge utile, signature non verifiee ici)
# =============================================================================
Write-Section '3. Contenu du JWT (entete et charge utile, signature non verifiee ici)'

function ConvertFrom-Base64Url([string]$Segment) {
    $s = $Segment.Replace('-', '+').Replace('_', '/')
    $padding = (4 - ($s.Length % 4)) % 4
    if ($padding -gt 0) { $s += ('=' * $padding) }
    $bytes = [Convert]::FromBase64String($s)
    return [System.Text.Encoding]::UTF8.GetString($bytes)
}

$tokenMatch = [regex]::Match($responseBody, '"accessToken"\s*:\s*"([^"]*)"')
if ($tokenMatch.Success) {
    $token = $tokenMatch.Groups[1].Value
    $parts = $token.Split('.')
    for ($i = 0; $i -lt 2 -and $i -lt $parts.Length; $i++) {
        try {
            ConvertFrom-Base64Url $parts[$i] | Write-Host
        } catch {
            Write-Warning "Impossible de decoder le segment $($i + 1) du JWT : $($_.Exception.Message)"
        }
    }
} else {
    Write-Warning 'accessToken introuvable dans la reponse.'
}
