: << 'CMDBLOCK'
@echo off
REM Cross-platform polyglot wrapper — prefers Node .mjs (Windows/macOS/Linux).
REM Usage: run-hook.cmd <script-name> [args...]

if "%~1"=="" (
    echo run-hook.cmd: missing script name >&2
    exit /b 1
)

set "HOOK_DIR=%~dp0"

if exist "%HOOK_DIR%%~1.mjs" (
    node "%HOOK_DIR%%~1.mjs" %2 %3 %4 %5 %6 %7 %8 %9
    exit /b %ERRORLEVEL%
)

if exist "C:\Program Files\Git\bin\bash.exe" (
    "C:\Program Files\Git\bin\bash.exe" "%HOOK_DIR%%~1" %2 %3 %4 %5 %6 %7 %8 %9
    exit /b %ERRORLEVEL%
)
if exist "C:\Program Files (x86)\Git\bin\bash.exe" (
    "C:\Program Files (x86)\Git\bin\bash.exe" "%HOOK_DIR%%~1" %2 %3 %4 %5 %6 %7 %8 %9
    exit /b %ERRORLEVEL%
)

where bash >nul 2>nul
if %ERRORLEVEL% equ 0 (
    bash "%HOOK_DIR%%~1" %2 %3 %4 %5 %6 %7 %8 %9
    exit /b %ERRORLEVEL%
)

exit /b 0
CMDBLOCK

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPT_NAME="$1"
shift
if [ -f "${SCRIPT_DIR}/${SCRIPT_NAME}.mjs" ]; then
  exec node "${SCRIPT_DIR}/${SCRIPT_NAME}.mjs" "$@"
fi
if [ -f "${SCRIPT_DIR}/${SCRIPT_NAME}" ]; then
  exec bash "${SCRIPT_DIR}/${SCRIPT_NAME}" "$@"
fi
echo "run-hook.cmd: script not found: ${SCRIPT_NAME}" >&2
exit 1
