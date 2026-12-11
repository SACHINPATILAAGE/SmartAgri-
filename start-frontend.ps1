$wsNext = Join-Path $PSScriptRoot "frontend\node_modules\next\dist\bin\next"
$env:NODE_OPTIONS = "--max-old-space-size=2048"
if (Test-Path $wsNext) {
  Set-Location (Join-Path $PSScriptRoot "frontend")
  $mode = if (Test-Path ".next\prerender-manifest.json") { "start" } else { "dev" }
  Write-Host "Starting Next.js frontend ($mode) on http://localhost:3000 from workspace..."
  node $wsNext $mode -p 3000
} else {
  $stageDir = "C:\tmp\smart-verify\fe6"
  Copy-Item (Join-Path $PSScriptRoot "frontend\src\*") (Join-Path $stageDir "src\") -Recurse -Force
  Copy-Item (Join-Path $PSScriptRoot "frontend\.env.local") (Join-Path $stageDir ".env.local") -Force
  Set-Location $stageDir
  $mode = if (Test-Path ".next\prerender-manifest.json") { "start" } else { "dev" }
  Write-Host "Starting Next.js frontend ($mode) on http://localhost:3000 via clean runtime ($stageDir)..."
  node node_modules/next/dist/bin/next $mode -p 3000
}
