$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$pythonExe = Join-Path $projectRoot "venv\Scripts\python.exe"

if (-not (Test-Path $pythonExe)) {
    Write-Host "Virtual environment Python was not found at $pythonExe" -ForegroundColor Red
    exit 1
}

Set-Location $projectRoot
& $pythonExe -m uvicorn main:app --reload
