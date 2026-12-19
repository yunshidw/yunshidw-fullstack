@echo off
setlocal
cd /d "%~dp0"

net session >nul 2>&1
if errorlevel 1 (
  echo Requesting administrator permission to add a firewall rule...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo Adding Windows Firewall rule for Yunshi (TCP 8787)...
netsh advfirewall firewall delete rule name="Yunshi PWA 8787" >nul 2>&1
netsh advfirewall firewall add rule name="Yunshi PWA 8787" dir=in action=allow protocol=TCP localport=8787 profile=private,public >nul
if errorlevel 1 (
  echo.
  echo Failed to add the firewall rule.
  echo You can add it manually in Windows Security - Firewall and network protection.
  echo.
  pause
  exit /b 1
)

echo.
echo Done. Inbound TCP 8787 is now allowed on private and public networks.
echo Keep start-mobile.bat running, then open the LAN URL on your phone.
echo.
pause
