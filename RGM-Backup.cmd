@echo off
title RGM Backup
cd /d "C:\Users\HP\Desktop\royl grand market"
echo Creating safe backup (no .env secrets)...
node scripts/backup-rgm.mjs
if errorlevel 1 (
  echo BACKUP_FAILED
  pause
  exit /b 1
)
echo.
echo Backup folder: %USERPROFILE%\Desktop\RGM-backups
pause
