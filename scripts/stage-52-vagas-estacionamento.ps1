# Staging seletivo — branch 52-vagas-de-estacionamento
# Requer autorização Git do agente (APP-GIT-COMMIT). Não usa git add .
# Pré-requisito: .gitignore atualizado; git rm --cached dos artefatos já aplicado.

$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))

$paths = @(
    '.gitignore',
    'docs',
    'database',
    'scripts',
    'MDs/md_appCondominium.json',
    '.agents/skills/listagens-sge-viewport/SKILL.md',
    '.cursor/skills/listagens-sge-viewport/SKILL.md',
    '.cursor/plans',
    '.cursor/rules/dev-encerrar-api-local.mdc',
    'frontend',
    'mobile',
    'WebApi',
    'tools'
)

foreach ($p in $paths) {
    if (Test-Path $p) {
        git add $p
    }
}

$excludeFromIndex = @(
    'database/scripts/diag-runner',
    'database/scripts/banco-schema-probe',
    '.cursor-local',
    'frontend/.cursor-local'
)
foreach ($e in $excludeFromIndex) {
    git reset HEAD -- $e 2>$null | Out-Null
}

# Remover cópias de appsettings.Development em árvores de build (se alguma entrar)
git diff --cached --name-only | Where-Object {
    $_ -match '(?i)appsettings\.Development\.json$' -and
    $_ -notmatch '^WebApi/AppCondominium\.API/appsettings\.Development\.json$'
} | ForEach-Object { git reset HEAD -- $_ }

Write-Host '--- git diff --cached --stat (últimas 20 linhas) ---'
git diff --cached --stat | Select-Object -Last 20
Write-Host '--- git diff --cached --check ---'
git diff --cached --check
Write-Host '--- git status -sb (primeiras 25 linhas) ---'
git status -sb | Select-Object -First 25