@echo off
title Kuyumcu Yonetim - Masaustu Uygulamasi
cd /d "%~dp0uygulama"
call npx tsx src/desktop/baslat.ts #/tezgah
