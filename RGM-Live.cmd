@echo off
title RGM Live (Claude)
cd /d "C:\Users\HP\Desktop\royl grand market"
set LOG=C:\Users\HP\Desktop\royl grand market\deploy-live.log
echo RGM live run %date% %time% > "%LOG%"
call npx vercel --prod --yes >> "%LOG%" 2>&1
if errorlevel 1 ( echo RESULT: LIVE_FAILED >> "%LOG%" & exit /b 1 )
echo RESULT: LIVE_OK >> "%LOG%"
