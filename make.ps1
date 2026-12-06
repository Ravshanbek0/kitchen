# Qozon task runner for Windows (mirror of the Makefile).
# Usage:  ./make.ps1 <target>     e.g.  ./make.ps1 up
# Targets: help up down logs ps migrate seed test test-backend test-frontend
#          lint lint-backend lint-frontend fmt fmt-backend fmt-frontend
#          api-client build-frontend dev-customer dev-courier dev-pos dev-admin
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [string]$Target = "help"
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$compose = @("compose", "-f", "infra/docker-compose.yml")

# Prefer the project venv's Python if present.
$venvPy = Join-Path $root "backend/.venv/Scripts/python.exe"
$py = if (Test-Path $venvPy) { $venvPy } else { "python" }

function Invoke-Compose { param([string[]]$Args) $all = $compose + $Args; & docker @all }
function Backend { param([string[]]$Args) Push-Location (Join-Path $root "backend"); try { & $Args[0] @($Args[1..($Args.Count - 1)]) } finally { Pop-Location } }
function Pnpm { param([string[]]$Args) $all = @("--dir", "frontend") + $Args; & pnpm @all }

switch ($Target) {
    "help" {
        Write-Host "Qozon targets:"
        Write-Host "  up down logs ps migrate seed"
        Write-Host "  test test-backend test-frontend"
        Write-Host "  lint lint-backend lint-frontend"
        Write-Host "  fmt fmt-backend fmt-frontend"
        Write-Host "  api-client build-frontend dev-customer dev-courier dev-pos dev-admin"
    }
    "up"    { Invoke-Compose @("up", "-d", "--build") }
    "down"  { Invoke-Compose @("down") }
    "logs"  { Invoke-Compose @("logs", "-f") }
    "ps"    { Invoke-Compose @("ps") }
    "migrate" { Invoke-Compose @("exec", "api", "python", "manage.py", "migrate") }
    "seed"  { Write-Host "seed: demo data is added in phase 02 (menu, zones, staff)." }

    "test"          { & $PSCommandPath "test-backend"; & $PSCommandPath "test-frontend" }
    "test-backend"  { Backend @($py, "-m", "pytest") }
    "test-frontend" { Pnpm @("-r", "test") }

    "lint"          { & $PSCommandPath "lint-backend"; & $PSCommandPath "lint-frontend" }
    "lint-backend"  { Backend @("ruff", "check", ".") }
    "lint-frontend" { Pnpm @("-r", "lint"); Pnpm @("-r", "typecheck") }

    "fmt"          { & $PSCommandPath "fmt-backend"; & $PSCommandPath "fmt-frontend" }
    "fmt-backend"  { Backend @("ruff", "check", "--fix", "."); Backend @("ruff", "format", ".") }
    "fmt-frontend" { Pnpm @("format") }

    "api-client"     { Pnpm @("--filter", "@qozon/api", "generate") }
    "build-frontend" { Pnpm @("-r", "build") }
    "dev-customer"   { Pnpm @("dev:customer") }
    "dev-courier"    { Pnpm @("dev:courier") }
    "dev-pos"        { Pnpm @("dev:pos") }
    "dev-admin"      { Pnpm @("dev:admin") }

    default {
        Write-Error "Unknown target '$Target'. Run './make.ps1 help' for the list."
        exit 1
    }
}
