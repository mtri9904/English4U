@echo off
setlocal
set "PATH=%LOCALAPPDATA%\Microsoft\dotnet;%PATH%"
set "ASPNETCORE_ENVIRONMENT=Development"
set "DOTNET_ENVIRONMENT=Development"
set "ASPNETCORE_URLS=http://localhost:5000"
set "DOTNET_ROLL_FORWARD=Major"

echo [*] Dang tat tien trinh backend cu tren port 5000 (neu co)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000" ^| findstr "LISTENING"') do taskkill /f /pid %%a 2>nul
timeout /t 1 /nobreak >nul

rem Keep generated bin and obj outside Windows protected Documents.
set "ARTIFACTS=%TEMP%\English4U\backend\artifacts"
cd /d "%~dp0EnglishExamApp.API" || exit /b 1
echo [*] Dang build Backend...
dotnet build EnglishExamApp.API.csproj -c Debug --artifacts-path "%ARTIFACTS%"
if errorlevel 1 (
  echo [!] Build that bai!
  pause
  exit /b 1
)

rem SQLite needs a writable directory for journals. Seed once, never replace local data.
set "DATA_DIR=%LOCALAPPDATA%\English4U\backend\data"
if not exist "%DATA_DIR%" mkdir "%DATA_DIR%" || exit /b 1
if not defined ConnectionStrings__DefaultConnection (
  call :seed "english4u.db" "english4u.db" || exit /b 1
  set "ConnectionStrings__DefaultConnection=Data Source=%DATA_DIR%\english4u.db"
)
if not defined NewsTranslation__Database (
  call :seed "App_Data\news-translations.db" "news-translations.db" || exit /b 1
  set "NewsTranslation__Database=%DATA_DIR%\news-translations.db"
)
echo [*] Local data: %DATA_DIR%
echo [*] Dang chay Backend English4U (SQLite) tai http://localhost:5000...
title EnglishExamApp Backend
dotnet "%ARTIFACTS%\bin\EnglishExamApp.API\debug\EnglishExamApp.API.dll" --urls "http://localhost:5000"
pause
exit /b

:seed
if exist "%DATA_DIR%\%~2" exit /b 0
if not exist "%~1" exit /b 0
if exist "%~1-wal" goto :busy
if exist "%~1-journal" goto :busy
copy /b "%~1" "%DATA_DIR%\%~2.tmp" /y >nul || exit /b 1
ren "%DATA_DIR%\%~2.tmp" "%~2" || exit /b 1
exit /b 0
:busy
echo [!] Close SQLite connections and checkpoint %~1 before copying.
exit /b 1
