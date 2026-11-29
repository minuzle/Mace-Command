Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectDir

$pkgPath = Join-Path $projectDir "package.json"
$readmePath = Join-Path $projectDir "README.md"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

function Invoke-PreFlightChecks {
    param(
        [Parameter(Mandatory = $true)]
        [string]$RootDir,
        [Parameter(Mandatory = $true)]
        [System.Text.Encoding]$Encoding
    )

    Write-Host "Running pre-flight checks..." -ForegroundColor Cyan

    $pkgFile = Join-Path $RootDir "package.json"
    if (-not (Test-Path $pkgFile)) {
        throw "Pre-flight failed: package.json is missing."
    }

    # 1. Validate package.json
    $pkgContent = [System.IO.File]::ReadAllText($pkgFile, $Encoding)
    try {
        $null = $pkgContent | ConvertFrom-Json
        Write-Host "  [OK] package.json - valid JSON" -ForegroundColor Green
    } catch {
        throw "Pre-flight failed: package.json contains invalid JSON ($($_.Exception.Message))."
    }

    # 2. Scan core files for stray \vert{} corruption
    $scanTargets = @("package.json", "src\main.js", "src\preload.js", "src\shell.html", "scripts\post-build.js")
    foreach ($rel in $scanTargets) {
        $full = Join-Path $RootDir $rel
        if (-not (Test-Path $full)) {
            if ($rel -eq "scripts\post-build.js") { continue }
            throw "Pre-flight failed: required file missing ($rel)."
        }
        $text = [System.IO.File]::ReadAllText($full, $Encoding)
        if ($text -match '\\vert\{') {
            throw "Pre-flight failed: $rel contains stray '\vert{}' corruption."
        }
    }
    Write-Host "  [OK] Corruption scan passed" -ForegroundColor Green

    # 3. Run node --check on JavaScript files
    $jsTargets = @("src\main.js", "src\preload.js", "scripts\post-build.js")
    foreach ($rel in $jsTargets) {
        $full = Join-Path $RootDir $rel
        if (-not (Test-Path $full)) {
            if ($rel -eq "scripts\post-build.js") { continue }
            throw "Pre-flight failed: required JS file missing ($rel)."
        }
        & node --check $full
        if ($LASTEXITCODE -ne 0) {
            throw "Pre-flight failed: JavaScript syntax error in $rel."
        }
        Write-Host "  [OK] $rel - JS syntax valid" -ForegroundColor Green
    }

    # 4. Run node --check on inline <script> blocks in src\shell.html
    $shellFile = Join-Path $RootDir "src\shell.html"
    $shellHtml = [System.IO.File]::ReadAllText($shellFile, $Encoding)
    $scriptMatches = [regex]::Matches($shellHtml, '(?is)<script\b[^>]*>(.*?)</script>')
    $scriptIdx = 0
    foreach ($m in $scriptMatches) {
        $scriptBody = $m.Groups[1].Value
        if ([string]::IsNullOrWhiteSpace($scriptBody)) { continue }
        $scriptIdx++
        $tempJs = Join-Path ([System.IO.Path]::GetTempPath()) ("mace-preflight-shell-" + [guid]::NewGuid().ToString("N") + ".js")
        try {
            [System.IO.File]::WriteAllText($tempJs, $scriptBody, $Encoding)
            & node --check $tempJs
            if ($LASTEXITCODE -ne 0) {
                throw "Pre-flight failed: JavaScript syntax error in src\shell.html (<script> block #$scriptIdx)."
            }
        } finally {
            if (Test-Path $tempJs) {
                Remove-Item -Path $tempJs -Force -ErrorAction SilentlyContinue
            }
        }
    }
    Write-Host "  [OK] src\shell.html - inline script syntax valid" -ForegroundColor Green
}

function Update-ReadmeVersion {
    param(
        [Parameter(Mandatory = $true)]
        [string]$FilePath,
        [Parameter(Mandatory = $true)]
        [string]$Version,
        [Parameter(Mandatory = $true)]
        [System.Text.Encoding]$Encoding
    )

    $newSection = "## What's New in v" + $Version + "`n`n- Maintenance release v" + $Version + "."

    if (-not (Test-Path $FilePath)) {
        $initialReadme = "# Mace Command (v" + $Version + ")`n`nA cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabs.`n`n---`n`n" + $newSection + "`n"
        [System.IO.File]::WriteAllText($FilePath, $initialReadme, $Encoding)
        return
    }

    $updated = [System.IO.File]::ReadAllText($FilePath, $Encoding)

    # 1. Update main title version in place (# Mace Command (vX.Y.Z))
    if ($updated -match '(?m)^#\s+Mace Command\s*\(v?[^)]+\)\s*
# Abort early before modifying any files if anything has a syntax or JSON error
Invoke-PreFlightChecks -RootDir $projectDir -Encoding $utf8NoBom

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
    try {
        $null = $updatedRaw | ConvertFrom-Json
    } catch {
        throw "Aborting: updated package.json is not valid JSON ($($_.Exception.Message))."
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
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*" -File -ErrorAction SilentlyContinue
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

# Keep only the 5 most recent GitHub Releases (prunes older installers + tags)
if (Get-Command gh -ErrorAction SilentlyContinue) {
    try {
        $keepCount = 5
        $releases = gh release list --limit 100 --json tagName,createdAt | ConvertFrom-Json
        if ($releases -and $releases.Count -gt $keepCount) {
            $toDelete = $releases | Sort-Object createdAt -Descending | Select-Object -Skip $keepCount
            foreach ($rel in $toDelete) {
                Write-Host "Pruning old GitHub release: $($rel.tagName)" -ForegroundColor DarkYellow
                gh release delete $rel.tagName --yes --cleanup-tag
            }
        }
    } catch {
        Write-Host "Warning: GitHub release cleanup skipped ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green) {
        $updated = [regex]::Replace($updated, '(?m)^#\s+Mace Command\s*\(v?[^)]+\)\s*
# Abort early before modifying any files if anything has a syntax or JSON error
Invoke-PreFlightChecks -RootDir $projectDir -Encoding $utf8NoBom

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
    try {
        $null = $updatedRaw | ConvertFrom-Json
    } catch {
        throw "Aborting: updated package.json is not valid JSON ($($_.Exception.Message))."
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
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*" -File -ErrorAction SilentlyContinue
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

# Keep only the 5 most recent GitHub Releases (prunes older installers + tags)
if (Get-Command gh -ErrorAction SilentlyContinue) {
    try {
        $keepCount = 5
        $releases = gh release list --limit 100 --json tagName,createdAt | ConvertFrom-Json
        if ($releases -and $releases.Count -gt $keepCount) {
            $toDelete = $releases | Sort-Object createdAt -Descending | Select-Object -Skip $keepCount
            foreach ($rel in $toDelete) {
                Write-Host "Pruning old GitHub release: $($rel.tagName)" -ForegroundColor DarkYellow
                gh release delete $rel.tagName --yes --cleanup-tag
            }
        }
    } catch {
        Write-Host "Warning: GitHub release cleanup skipped ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green, ("# Mace Command (v" + $Version + ")"), 1)
    } elseif ($updated -match '(?m)^#\s+Mace Command\s*
# Abort early before modifying any files if anything has a syntax or JSON error
Invoke-PreFlightChecks -RootDir $projectDir -Encoding $utf8NoBom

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
    try {
        $null = $updatedRaw | ConvertFrom-Json
    } catch {
        throw "Aborting: updated package.json is not valid JSON ($($_.Exception.Message))."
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
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*" -File -ErrorAction SilentlyContinue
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

# Keep only the 5 most recent GitHub Releases (prunes older installers + tags)
if (Get-Command gh -ErrorAction SilentlyContinue) {
    try {
        $keepCount = 5
        $releases = gh release list --limit 100 --json tagName,createdAt | ConvertFrom-Json
        if ($releases -and $releases.Count -gt $keepCount) {
            $toDelete = $releases | Sort-Object createdAt -Descending | Select-Object -Skip $keepCount
            foreach ($rel in $toDelete) {
                Write-Host "Pruning old GitHub release: $($rel.tagName)" -ForegroundColor DarkYellow
                gh release delete $rel.tagName --yes --cleanup-tag
            }
        }
    } catch {
        Write-Host "Warning: GitHub release cleanup skipped ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green) {
        $updated = [regex]::Replace($updated, '(?m)^#\s+Mace Command\s*
# Abort early before modifying any files if anything has a syntax or JSON error
Invoke-PreFlightChecks -RootDir $projectDir -Encoding $utf8NoBom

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
    try {
        $null = $updatedRaw | ConvertFrom-Json
    } catch {
        throw "Aborting: updated package.json is not valid JSON ($($_.Exception.Message))."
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
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*" -File -ErrorAction SilentlyContinue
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

# Keep only the 5 most recent GitHub Releases (prunes older installers + tags)
if (Get-Command gh -ErrorAction SilentlyContinue) {
    try {
        $keepCount = 5
        $releases = gh release list --limit 100 --json tagName,createdAt | ConvertFrom-Json
        if ($releases -and $releases.Count -gt $keepCount) {
            $toDelete = $releases | Sort-Object createdAt -Descending | Select-Object -Skip $keepCount
            foreach ($rel in $toDelete) {
                Write-Host "Pruning old GitHub release: $($rel.tagName)" -ForegroundColor DarkYellow
                gh release delete $rel.tagName --yes --cleanup-tag
            }
        }
    } catch {
        Write-Host "Warning: GitHub release cleanup skipped ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green, ("# Mace Command (v" + $Version + ")"), 1)
    }

    # 2. Only insert a What's New section if this version isn't already documented
    $headingPattern = "(?m)^#{2,3}\s+What's New in v" + [regex]::Escape($Version) + "\b"
    if ($updated -notmatch $headingPattern) {
        if ($updated -match '(?m)^---\s*
# Abort early before modifying any files if anything has a syntax or JSON error
Invoke-PreFlightChecks -RootDir $projectDir -Encoding $utf8NoBom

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
    try {
        $null = $updatedRaw | ConvertFrom-Json
    } catch {
        throw "Aborting: updated package.json is not valid JSON ($($_.Exception.Message))."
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
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*" -File -ErrorAction SilentlyContinue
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

# Keep only the 5 most recent GitHub Releases (prunes older installers + tags)
if (Get-Command gh -ErrorAction SilentlyContinue) {
    try {
        $keepCount = 5
        $releases = gh release list --limit 100 --json tagName,createdAt | ConvertFrom-Json
        if ($releases -and $releases.Count -gt $keepCount) {
            $toDelete = $releases | Sort-Object createdAt -Descending | Select-Object -Skip $keepCount
            foreach ($rel in $toDelete) {
                Write-Host "Pruning old GitHub release: $($rel.tagName)" -ForegroundColor DarkYellow
                gh release delete $rel.tagName --yes --cleanup-tag
            }
        }
    } catch {
        Write-Host "Warning: GitHub release cleanup skipped ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green) {
            $updated = [regex]::Replace($updated, '(?m)^(---\s*\r?\n)', ("`$1`n" + $newSection + "`n`n---`n"), 1)
        } elseif ($updated -match '(?m)^#\s+Mace Command.*
# Abort early before modifying any files if anything has a syntax or JSON error
Invoke-PreFlightChecks -RootDir $projectDir -Encoding $utf8NoBom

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
    try {
        $null = $updatedRaw | ConvertFrom-Json
    } catch {
        throw "Aborting: updated package.json is not valid JSON ($($_.Exception.Message))."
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
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*" -File -ErrorAction SilentlyContinue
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

# Keep only the 5 most recent GitHub Releases (prunes older installers + tags)
if (Get-Command gh -ErrorAction SilentlyContinue) {
    try {
        $keepCount = 5
        $releases = gh release list --limit 100 --json tagName,createdAt | ConvertFrom-Json
        if ($releases -and $releases.Count -gt $keepCount) {
            $toDelete = $releases | Sort-Object createdAt -Descending | Select-Object -Skip $keepCount
            foreach ($rel in $toDelete) {
                Write-Host "Pruning old GitHub release: $($rel.tagName)" -ForegroundColor DarkYellow
                gh release delete $rel.tagName --yes --cleanup-tag
            }
        }
    } catch {
        Write-Host "Warning: GitHub release cleanup skipped ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green) {
            $updated = [regex]::Replace($updated, '(?m)^(#\s+Mace Command.*\r?\n)', ("`$1`n" + $newSection + "`n"), 1)
        } else {
            $updated = $updated.TrimEnd() + "`n`n" + $newSection + "`n"
        }
    }

    $updated = $updated.TrimEnd() + "`n"
    [System.IO.File]::WriteAllText($FilePath, $updated, $Encoding)
}

# Abort early before modifying any files if anything has a syntax or JSON error
Invoke-PreFlightChecks -RootDir $projectDir -Encoding $utf8NoBom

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
    try {
        $null = $updatedRaw | ConvertFrom-Json
    } catch {
        throw "Aborting: updated package.json is not valid JSON ($($_.Exception.Message))."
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
    $oldInstallers = Get-ChildItem -Path $distDir -Filter "Mace Command Setup*" -File -ErrorAction SilentlyContinue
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

# Keep only the 5 most recent GitHub Releases (prunes older installers + tags)
if (Get-Command gh -ErrorAction SilentlyContinue) {
    try {
        $keepCount = 5
        $releases = gh release list --limit 100 --json tagName,createdAt | ConvertFrom-Json
        if ($releases -and $releases.Count -gt $keepCount) {
            $toDelete = $releases | Sort-Object createdAt -Descending | Select-Object -Skip $keepCount
            foreach ($rel in $toDelete) {
                Write-Host "Pruning old GitHub release: $($rel.tagName)" -ForegroundColor DarkYellow
                gh release delete $rel.tagName --yes --cleanup-tag
            }
        }
    } catch {
        Write-Host "Warning: GitHub release cleanup skipped ($($_.Exception.Message))" -ForegroundColor Yellow
    }
}
Write-Host "Done! Release v$targetVersion published and pushed to main." -ForegroundColor Green