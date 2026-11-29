Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectDir

$pkgPath = Join-Path $projectDir "package.json"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$pkgRaw = [System.IO.File]::ReadAllText($pkgPath, $utf8NoBom)
$pkg = $pkgRaw | ConvertFrom-Json
$currentVersion = [string]$pkg.version

$parts = $currentVersion.Split(".")
if ($parts.Length -ge 3 -and ($parts[2] -match '^\d+$')) {
    $nextPatch = [int]$parts[2] + 1
    $suggestedVersion = "$($parts[0]).$($parts[1]).$nextPatch"
} else {
    $suggestedVersion = $currentVersion
}

Write-Host "Current Mace Command version: v$currentVersion" -ForegroundColor Yellow
$inputVersion = Read-Host "Enter new version or press Enter for v$suggestedVersion"
$targetVersion = if ([string]::IsNullOrWhiteSpace($inputVersion)) { $suggestedVersion } else { $inputVersion.Trim() }

$versionChanged = $false
if ($targetVersion -ne $currentVersion) {
    $escapedCurrent = [regex]::Escape($currentVersion)
    $updatedRaw = [regex]::Replace($pkgRaw, '("version"\s*:\s*")' + $escapedCurrent + '(")', '${1}' + $targetVersion + '${2}', 1)
    if ($updatedRaw -eq $pkgRaw) {
        throw "Could not update version field in package.json."
    }
    [System.IO.File]::WriteAllText($pkgPath, $updatedRaw, $utf8NoBom)
    Write-Host "Updated package.json version: v$currentVersion -> v$targetVersion" -ForegroundColor Green
    $versionChanged = $true
} else {
    Write-Host "Keeping version: v$targetVersion" -ForegroundColor Cyan
}

Write-Host "Building & publishing Mace Command v$targetVersion..." -ForegroundColor Cyan
npm.cmd run publish-release
if ($LASTEXITCODE -ne 0) {
    throw "Build or release publish failed (exit code $LASTEXITCODE)."
}

Write-Host "Committing and pushing changes to origin/main..." -ForegroundColor Cyan
git add -A

$statusLines = git status --porcelain
if ($statusLines) {
    $commitMsg = if ($versionChanged) { "Release v$targetVersion" } else { "Update build v$targetVersion" }
    git commit -m $commitMsg
} else {
    Write-Host "No uncommitted repository changes to commit." -ForegroundColor DarkGray
}

git push -u origin main
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green