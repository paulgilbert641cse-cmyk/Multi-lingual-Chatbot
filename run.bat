@echo off
set "PROJECT_ROOT=%~dp0"
set "PYTHON_EXE=%PROJECT_ROOT%venv\Scripts\python.exe"

if not exist "%PYTHON_EXE%" (
  echo Virtual environment Python was not found at "%PYTHON_EXE%"
  exit /b 1
)

cd /d "%PROJECT_ROOT%"
"%PYTHON_EXE%" -m uvicorn main:app --reload
