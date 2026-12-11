param([int]$Port = 8001)

$uvVenv = Join-Path $PSScriptRoot "backend\.venv-uv\Scripts\uvicorn.exe"
$tmpVenv = "C:\tmp\smart-verify\venv\Scripts\uvicorn.exe"
$uvicorn = if (Test-Path $uvVenv) { $uvVenv } else { $tmpVenv }

Set-Location (Join-Path $PSScriptRoot "backend")
Write-Host "Starting FastAPI backend on http://localhost:$Port using $uvicorn ..."
& $uvicorn main:app --host 127.0.0.1 --port $Port

