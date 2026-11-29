@echo off
title RGM Preview (Claude)
cd /d "C:\Users\HP\Desktop\royl grand market"
set LOG=C:\Users\HP\Desktop\royl grand market\deploy-preview.log
echo RGM preview run %date% %time% > "%LOG%"
echo ---- npm test ---- >> "%LOG%"
call npm test >> "%LOG%" 2>&1
if errorlevel 1 ( echo RESULT: TESTS_FAILED >> "%LOG%" & exit /b 1 )
echo ---- npm run build ---- >> "%LOG%"
call npm run build >> "%LOG%" 2>&1
if errorlevel 1 ( echo RESULT: BUILD_FAILED >> "%LOG%" & exit /b 1 )
echo ---- vercel preview ---- >> "%LOG%"
call npx vercel --yes >> "%LOG%" 2>&1
if errorlevel 1 ( echo RESULT: DEPLOY_FAILED >> "%LOG%" & exit /b 1 )
echo RESULT: PREVIEW_OK >> "%LOG%"
