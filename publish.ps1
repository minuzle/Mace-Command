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

function Get-ReleaseDetailBullets {
    param(
        [string]$Version,
        [string[]]$CustomNotes
    )

    if ($CustomNotes -and $CustomNotes.Count -gt 0) {
        return @($CustomNotes | ForEach-Object {
            $line = [string]$_ -replace '^\s*-\s*', ''
            "- $line"
        })
    }

    $bullets = [System.Collections.Generic.List[string]]::new()
    try {
        $lastTag = ""
        $tagMatch = git tag --list "v*" --sort=-v:refname 2>$null | Select-Object -First 1
        if ($tagMatch) {
            $lastTag = [string]$tagMatch
        }

        $logLines = if ($lastTag) {
            git log "$lastTag..HEAD" --no-merges --pretty=format:"%s" 2>$null
        } else {
            git log -n 6 --no-merges --pretty=format:"%s" 2>$null
        }

        foreach ($msg in @($logLines)) {
            $clean = ([string]$msg).Trim()
            if (-not $clean) { continue }
            if ($clean -match '^Update build v' -or $clean -match '^Release v') { continue }
            if ($clean -match '^([^:]+):\s*(.+)$') {
                $bullets.Add("- **$($matches[1].Trim()):** $($matches[2].Trim())")
            } else {
                $formatted = $clean.Substring(0, 1).ToUpper() + $clean.Substring(1)
                $bullets.Add("- $formatted")
            }
        }
    } catch {
        # Fall back below if git log is unavailable
    }

    if ($bullets.Count -eq 0) {
        $bullets.Add("- **Release v${Version}:** Updated Mace Command build, release notes, and cross-platform packaging.")
    }

    return @($bullets | Select-Object -First 6)
}

function Update-ReadmeVersion {
    param(
        [Parameter(Mandatory = $true)]
        [string]$FilePath,
        [Parameter(Mandatory = $true)]
        [string]$Version,
        [Parameter(Mandatory = $true)]
        [System.Text.Encoding]$Encoding,
        [string[]]$Notes
    )

    if (-not (Test-Path $FilePath)) {
        return
    }

    $raw = [System.IO.File]::ReadAllText($FilePath, $Encoding)
    $nl = if ($raw.Contains("`r`n")) { "`r`n" } else { "`n" }
    $text = $raw.Replace("`r`n", "`n")

    # Remove any stray "## Current Version:" lines
    $text = [regex]::Replace($text, '(?m)^## Current Version:.*\n?', '')

    # Update main title in place: "# Mace Command (vX.Y.Z)"
    if ($text -match '(?m)^#\s+Mace Command\s*\(v?[^)]+\)\s*$') {
        $text = [regex]::Replace($text, '(?m)^#\s+Mace Command\s*\(v?[^)]+\)\s*$', ("# Mace Command (v" + $Version + ")"), 1)
    } elseif ($text -match '(?m)^#\s+Mace Command\s*$') {
        $text = [regex]::Replace($text, '(?m)^#\s+Mace Command\s*$', ("# Mace Command (v" + $Version + ")"), 1)
    }

    # Split out Key Features if present so it stays intact at the bottom
    $keyFeaturesMarker = "## Key Features"
    $kfIdx = $text.IndexOf($keyFeaturesMarker)
    $keyFeaturesBlock = if ($kfIdx -ge 0) { $text.Substring($kfIdx).Trim() } else { "" }
    $headerAndNotes = if ($kfIdx -ge 0) { $text.Substring(0, $kfIdx) } else { $text }

    # Extract existing "## What's New in v..." blocks
    $blockMatches = [regex]::Matches($headerAndNotes, '(?ms)^## What''s New in v[^\r\n]+\n.*?(?=^(?:## What''s New in v|---\s*\n+## Key Features|\z))')
    $entries = [System.Collections.Generic.List[hashtable]]::new()
    $seenVersions = @{}

    # Preserve existing "## What's New in v$Version" block if already written in README.md
    $existingCurrent = $null
    foreach ($m in $blockMatches) {
        $b = $m.Value.Trim()
        if ($b -match '^## What''s New in v([^\s\r\n]+)' -and $matches[1] -eq $Version) {
            $existingCurrent = $b
            break
        }
    }

    if ($existingCurrent -and (-not $Notes -or $Notes.Count -eq 0)) {
        $currentBlock = $existingCurrent
    } else {
        try { git fetch --tags --quiet 2>$null } catch {}
        $detailBullets = Get-ReleaseDetailBullets -Version $Version -CustomNotes $Notes
        $currentBlock = "## What's New in v" + $Version + "`n`n" + ($detailBullets -join "`n")
    }
    $entries.Add(@{ Version = $Version; Body = $currentBlock })
    $seenVersions[$Version] = $true

    foreach ($m in $blockMatches) {
        $b = $m.Value.Trim()
        $b = [regex]::Replace($b, '(?m)^---\s*\n(?:\s*\n)+^---\s*$', '---')
        if ($b -match '^## What''s New in v([^\s\r\n]+)') {
            $ver = $matches[1]
            if (-not $seenVersions.ContainsKey($ver)) {
                $seenVersions[$ver] = $true
                $entries.Add(@{ Version = $ver; Body = $b })
            }
        }
    }

    # Keep only the 3 most recent release blocks
    $kept = @($entries | Select-Object -First 3)

    # Extract top title/subtitle before first "---"
    $firstRuleIdx = $headerAndNotes.IndexOf("`n---")
    $topIntro = if ($firstRuleIdx -ge 0) { $headerAndNotes.Substring(0, $firstRuleIdx).Trim() } else { "# Mace Command (v$Version)" }

    $parts = [System.Collections.Generic.List[string]]::new()
    $parts.Add($topIntro)
    foreach ($item in $kept) {
        $parts.Add("---")
        $parts.Add($item.Body.Trim())
    }
    if ($keyFeaturesBlock) {
        $parts.Add("---")
        $parts.Add($keyFeaturesBlock)
    }

    $finalText = ($parts -join "`n`n").TrimEnd() + "`n"
    $finalText = [regex]::Replace($finalText, '(?m)^---\s*\n(?:\s*\n)+^---\s*$', '---')
    if ($nl -eq "`r`n") {
        $finalText = $finalText.Replace("`n", "`r`n")
    }
    [System.IO.File]::WriteAllText($FilePath, $finalText, $Encoding)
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

Write-Host "Committing and pushing version & README changes before publishing release..." -ForegroundColor Cyan
git add -A

$statusLines = git status --porcelain
if ($statusLines) {
    $commitMsg = if ($versionChanged) { "Release v$targetVersion" } else { "Update build v$targetVersion" }
    git commit -m $commitMsg
    if ($LASTEXITCODE -ne 0) {
        throw "git commit failed (exit code $LASTEXITCODE)."
    }
} else {
    Write-Host "No uncommitted repository changes to commit." -ForegroundColor DarkGray
}

git push -u origin main
if ($LASTEXITCODE -ne 0) {
    throw "git push failed before release build (exit code $LASTEXITCODE)."
}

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

# Push any post-publish artifacts/changes if created
git add -A
$postStatus = git status --porcelain
if ($postStatus) {
    git commit -m "Post-publish sync v$targetVersion"
    git push -u origin main
}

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
# Watch the macOS GitHub Actions build so we know when the .dmg is ready
if (Get-Command gh -ErrorAction SilentlyContinue) {
    Write-Host "`nWaiting for macOS GitHub Actions build (build-mac.yml) to start..." -ForegroundColor Cyan
    $runId = $null
    for ($i = 0; $i -lt 12; $i++) {
        Start-Sleep -Seconds 5
        try {
            $runs = gh run list --workflow "build-mac.yml" --limit 1 --json databaseId,status | ConvertFrom-Json
            if ($runs -and $runs.Count -gt 0 -and ($runs[0].status -in @("queued", "in_progress", "waiting", "pending", "requested"))) {
                $runId = $runs[0].databaseId
                break
            }
        } catch {}
    }

    if ($runId) {
        Write-Host "Watching macOS build run #$runId (Ctrl+C stops watching without cancelling the build)..." -ForegroundColor Cyan
        gh run watch $runId --exit-status
        if ($LASTEXITCODE -eq 0) {
            Write-Host "`nmacOS .dmg for v$targetVersion is live! Ready to trigger the update on your Mac." -ForegroundColor Green
        } else {
            Write-Host "`nmacOS build failed (exit code $LASTEXITCODE). Check GitHub Actions for details." -ForegroundColor Red
        }
    } else {
        Write-Host "No active build-mac.yml run detected yet. You can run 'gh run watch' manually in a moment." -ForegroundColor Yellow
    }
}
