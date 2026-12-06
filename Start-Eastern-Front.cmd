@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto missing
where corepack >nul 2>nul
if errorlevel 1 goto missing
if not exist node_modules\.bin\vite.cmd (
  call corepack pnpm install --frozen-lockfile
  if errorlevel 1 goto failed
)
call corepack pnpm build-only
if errorlevel 1 goto failed
echo(
echo Historical viewer: http://127.0.0.1:4173/eastern-front-1941
echo Leave this window open while using the viewer.
call corepack pnpm preview --host 127.0.0.1 --port 4173 --strictPort --open /eastern-front-1941
if errorlevel 1 goto failed
exit /b 0

:missing
echo Install Node.js 22.12 or later and Corepack, then run this file again.
pause
exit /b 1

:failed
echo Eastern Front 1941 could not start. Check the output above.
pause
exit /b 1
