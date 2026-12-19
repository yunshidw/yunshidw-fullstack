@echo off
setlocal
cd /d "%~dp0"
set "HOST=0.0.0.0"
set "YUNSHI_NO_BROWSER=1"
title Yunshi - Mobile Access

echo.
echo Starting Yunshi for phone / LAN access...
echo 1. Keep this PC and your phone on the same Wi-Fi network.
echo 2. If Windows Firewall asks, allow Node.js on Private networks.
echo 3. Open the LAN URL printed below in your phone browser.
echo 4. If the phone cannot reach the page, run allow-firewall.bat once
echo    (it asks for administrator permission), then try again.
echo 5. This HTTP preview can search and download, but PWA installation
echo    and offline mode require an HTTPS deployment.
echo.

call "%~dp0start.bat"
