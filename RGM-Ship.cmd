@echo off
title RGM Ship (Claude)
cd /d "C:\Users\HP\Desktop\royl grand market"
set LOG=C:\Users\HP\Desktop\royl grand market\deploy-ship.log
echo RGM ship run %date% %time% > "%LOG%"
echo ---- npm test ---- >> "%LOG%"
call npm test >> "%LOG%" 2>&1
if errorlevel 1 ( echo RESULT: TESTS_FAILED >> "%LOG%" & exit /b 1 )
echo ---- npm run build ---- >> "%LOG%"
call npm run build >> "%LOG%" 2>&1
if errorlevel 1 ( echo RESULT: BUILD_FAILED >> "%LOG%" & exit /b 1 )
echo ---- vercel production ---- >> "%LOG%"
call npx vercel --prod --yes >> "%LOG%" 2>&1
if errorlevel 1 ( echo RESULT: LIVE_FAILED >> "%LOG%" & exit /b 1 )
echo RESULT: LIVE_OK >> "%LOG%"
