<#
.SYNOPSIS
    Regelungstechnik-Labor auf https://liebler.iui.hs-osnabrueck.de/rtlab/ ausrollen:
    Vorabprüfungen, Build, Hochladen, Eintrag in nginx, Prüfung von außen. Die vorige Version bleibt als Rückweg.
.EXAMPLE
    .\deploy\deploy.ps1             # prüfen, bauen, ausrollen
.EXAMPLE
    .\deploy\deploy.ps1 -NurPruefen # ändert nichts
.EXAMPLE
    .\deploy\deploy.ps1 -Zurueck    # vorige Version wieder einspielen
#>
param(
    [string] $Ziel = "srvadmin@liebler.iui.hs-osnabrueck.de",
    [string] $Schluessel = "$env:USERPROFILE\.ssh\id_ed25519_liebler_iui_hs_osnabrueck",
    [switch] $NurPruefen,
    [switch] $Zurueck
)

$ErrorActionPreference = "Stop"
$adresse = "https://liebler.iui.hs-osnabrueck.de/rtlab/"
$app = Split-Path $PSScriptRoot
$seite = Join-Path $app "dist\index.html"
$kit = "/tmp/rtlab-kit"
$sshArgs = @("-o", "ConnectTimeout=10")
if (Test-Path $Schluessel) { $sshArgs += @("-i", $Schluessel) }

function Pruefe([string] $fehler) { if ($LASTEXITCODE -ne 0) { throw $fehler } }
function Schritt([string] $text) { Write-Host "» $text" -ForegroundColor Cyan }
function Auf-Server([string] $aktion) {
    ssh @sshArgs $Ziel "sudo bash $kit/server.sh $aktion"
    Pruefe "Schritt '$aktion' auf dem Server fehlgeschlagen (Meldung oben)."
}

Schritt "Vorabprüfungen"
foreach ($programm in "npm", "ssh", "scp") {
    if (-not (Get-Command $programm -ErrorAction SilentlyContinue)) { throw "$programm fehlt auf diesem Rechner." }
}
ssh @sshArgs $Ziel "rm -rf $kit && mkdir -m 700 $kit"
Pruefe "Server nicht erreichbar. SSH geht nur im Hochschulnetz oder über VPN."
scp @sshArgs -q (Join-Path $PSScriptRoot "server.sh") (Join-Path $PSScriptRoot "rtlab.conf") "${Ziel}:$kit/"
Pruefe "Hochladen fehlgeschlagen."
Auf-Server "pruefen"
if ($NurPruefen) { return }
if ($Zurueck) { Auf-Server "zurueck"; return }

Schritt "Bauen"
Push-Location $app
try {
    if (-not (Test-Path "node_modules")) { npm install; Pruefe "npm install fehlgeschlagen." }
    npm run build
    Pruefe "Build fehlgeschlagen."
} finally { Pop-Location }

Schritt "Ausrollen"
scp @sshArgs -q $seite "${Ziel}:$kit/"
Pruefe "Hochladen fehlgeschlagen."
Auf-Server "einspielen"
ssh @sshArgs $Ziel "rm -rf $kit"

Schritt "Prüfung von diesem Rechner"
$antwort = Invoke-WebRequest $adresse -UseBasicParsing
if ($antwort.StatusCode -ne 200 -or $antwort.Content -notmatch "<title>Regelungstechnik-Labor</title>") { throw "$adresse liefert nicht die erwartete Seite." }
Write-Host "✓ ausgerollt: $adresse" -ForegroundColor Green
