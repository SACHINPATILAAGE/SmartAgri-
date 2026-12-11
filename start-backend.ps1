$uvVenv = Join-Path $PSScriptRoot "backend\.venv-uv\Scripts\uvicorn.exe"
$tmpVenv = "C:\tmp\smart-verify\venv\Scripts\uvicorn.exe"
$uvicorn = if (Test-Path $uvVenv) { $uvVenv } else { $tmpVenv }

Set-Location (Join-Path $PSScriptRoot "backend")
Write-Host "Starting FastAPI backend on http://localhost:8000 using $uvicorn ..."
& $uvicorn main:app --host 0.0.0.0 --port 8000

