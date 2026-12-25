# Encerra instâncias locais da API que bloqueiam rebuild no Visual Studio (MSB3027).
$ErrorActionPreference = 'SilentlyContinue'
Get-Process -Name 'AppCondominium.API' | Stop-Process -Force
Get-CimInstance Win32_Process -Filter "Name='dotnet.exe'" |
  Where-Object { $_.CommandLine -match 'AppCondominium\.API' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$left = @(Get-Process -Name 'AppCondominium.API').Count
if ($left -eq 0) { Write-Host 'AppCondominium.API: nenhum processo em execução.' }
else { Write-Host "Ainda em execução: $left processo(s)."; exit 1 }