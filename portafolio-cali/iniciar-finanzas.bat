@echo off
REM Finanzas privadas de Cali Anez: solo en esta computadora. No cierres esta ventana mientras las usas.
cd /d "%~dp0"
start "" /min powershell -NoProfile -Command "for($i=0;$i -lt 60;$i++){ try { Invoke-WebRequest http://127.0.0.1:4322 -UseBasicParsing -TimeoutSec 2 | Out-Null; Start-Process http://127.0.0.1:4322; break } catch { Start-Sleep 1 } }"
node scripts\finanzas.mjs
echo.
echo Finanzas se detuvo. Si fue un error, copia el texto de arriba y envialo a Claude.
pause
