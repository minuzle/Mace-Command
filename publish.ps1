Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectDir

$pkgPath = Join-Path $projectDir "package.json"
$readmePath = Join-Path $projectDir "README.md"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

function Update-ReadmeVersion {
    param(
        [Parameter(Mandatory = $true)]
        [string]$FilePath,
        [Parameter(Mandatory = $true)]
        [string]$Version,
        [Parameter(Mandatory = $true)]
        [System.Text.Encoding]$Encoding
    )

    $bulletLine = "* **Release v" + $Version + ":** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements."
    $newSection = "### What's New in v" + $Version + "`n" + $bulletLine

    if (-not (Test-Path $FilePath)) {
        $initialReadme = "# Mace Command`n`nNative Windows desktop dashboard built with Electron for managing UniFi Network, UniFi Protect, unRAID, and Docker web UIs in a single window.`n`n## Current Version: v" + $Version + "`n`n" + $newSection + "`n"
        [System.IO.File]::WriteAllText($FilePath, $initialReadme, $Encoding)
        return
    }

    $raw = [System.IO.File]::ReadAllText($FilePath, $Encoding)
    $updated = $raw

    if ($updated -match '(?m)^## Current Version:\s*v?.+$') {
        $updated = [regex]::Replace($updated, '(?m)^## Current Version:\s*v?.+$', ("## Current Version: v" + $Version), 1)
    } else {
        $updated = ("## Current Version: v" + $Version + "`n`n") + $updated
    }

    $headingPattern = "(?m)^### What's New in v" + [regex]::Escape($Version) + "\b"
    if ($updated -notmatch $headingPattern) {
        if ($updated -match '(?m)^## Current Version:\s*v?.+$') {
            $updated = [regex]::Replace(
                $updated,
                '(?m)^(## Current Version:\s*v?.+$)',
                ("`$1`n`n" + $newSection),
                1
            )
        } else {
            $updated = $updated.TrimEnd() + "`n`n" + $newSection + "`n"
        }
    }

    $updated = $updated.TrimEnd() + "`n"
    [System.IO.File]::WriteAllText($FilePath, $updated, $Encoding)
}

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
    $updatedRaw = [regex]::Replace($pkgRaw, '("version"\s*:\s*")' + $escapedCurrent + '(")', ('${1}' + $targetVersion + '${2}'), 1)
    if ($updatedRaw -eq $pkgRaw) {
        throw "Could not update version field in package.json."
    }
    [System.IO.File]::WriteAllText($pkgPath, $updatedRaw, $utf8NoBom)
    Write-Host "Updated package.json version: v$currentVersion -> v$targetVersion" -ForegroundColor Green
    $versionChanged = $true
} else {
    Write-Host "Keeping version: v$targetVersion" -ForegroundColor Cyan
}

Update-ReadmeVersion -FilePath $readmePath -Version $targetVersion -Encoding $utf8NoBom
Write-Host "Updated README.md for v$targetVersion" -ForegroundColor Green

$distDir = Join-Path $projectDir "dist"
if (Test-Path $distDir) {
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*.exe" -File -ErrorAction SilentlyContinue
    if ($oldInstallers) {
        Write-Host "Cleaning old installer files from dist..." -ForegroundColor Cyan
        foreach ($exe in $oldInstallers) {
            Remove-Item -Path $exe.FullName -Force
            Write-Host "  Removed: $($exe.Name)" -ForegroundColor DarkGray
        }
    }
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