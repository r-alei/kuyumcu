# Yalnız bu Node programına, iki yerel porta ve yerel alt ağa izin verir.
$ErrorActionPreference = 'Stop'
$telefonKimlik = [Security.Principal.WindowsIdentity]::GetCurrent()
$telefonYetki = [Security.Principal.WindowsPrincipal]::new($telefonKimlik)
if (-not $telefonYetki.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'Bu komutu Yönetici olarak açılan PowerShell içinde çalıştırın. Güvenlik duvarı kapatılmaz.'
}
$telefonKok = Split-Path -Parent $PSScriptRoot
$telefonAyar = Get-Content -LiteralPath (Join-Path $telefonKok '.yerel-https/ayarlar.json') -Raw | ConvertFrom-Json
if ($telefonAyar.ip -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)') { throw 'Yerel IP yapılandırması gerekli.' }
$telefonNodeYolu = (& node -p 'process.execPath').Trim()
if (-not (Test-Path -LiteralPath $telefonNodeYolu -PathType Leaf)) { throw 'Node programı bulunamadı.' }
$telefonKuralAdi = 'Kuyumcu-Yerel-Telefon-8787-8790'
if (Get-NetFirewallRule -Name $telefonKuralAdi -ErrorAction SilentlyContinue) {
  Remove-NetFirewallRule -Name $telefonKuralAdi
}
New-NetFirewallRule -Name $telefonKuralAdi -DisplayName 'Kuyumcu yerel telefon okuyucu' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8788,8790 -LocalAddress $telefonAyar.ip -RemoteAddress LocalSubnet -Program $telefonNodeYolu -Profile Any | Out-Null
Write-Output 'Yerel telefon izni hazır. Yalnız aynı alt ağdan 8788/8790 erişimine izin verildi.'
