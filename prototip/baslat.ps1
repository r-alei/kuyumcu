$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
Write-Host 'Mizan örnek prototip: http://127.0.0.1:8765'
Write-Host 'Durdurmak için Ctrl+C. Sunucu yalnız bu bilgisayardan erişilir.'
python -m http.server 8765 --bind 127.0.0.1 --directory $PSScriptRoot
