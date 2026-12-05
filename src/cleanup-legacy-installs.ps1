param(
  [string]$CurrentGuid = "9f33d902-200f-5e78-8775-5f756a652fac",
  [string]$CurrentInstallDir = "",
  [switch]$Elevated,
  [switch]$CheckOnly,
  [switch]$SkipElevated
)

$ErrorActionPreference = "SilentlyContinue"

if ([string]::IsNullOrWhiteSpace($CurrentInstallDir)) {
  $CurrentInstallDir = Join-Path $env:LOCALAPPDATA "Programs\mace-command"
}
$safeCurrentDir = $CurrentInstallDir.Trim().Trim('"').TrimEnd('\')

function Normalize-Dir([string]$raw) {
  if ([string]::IsNullOrWhiteSpace($raw)) { return "" }
  $s = $raw.Trim().Trim('"').TrimEnd('\')
  return $s
}

function Get-DirFromUninstall([string]$installLoc, [string]$uninstStr) {
  $loc = Normalize-Dir $installLoc
  if ($loc) { return $loc }
  if ([string]::IsNullOrWhiteSpace($uninstStr)) { return "" }
  $exePath = ""
  if ($uninstStr -match '^\s*"([^"]+)"') {
    $exePath = $Matches[1]
  } elseif ($uninstStr -match '^\s*([^\s]+)') {
    $exePath = $Matches[1]
  }
  if ($exePath) {
    try { return (Split-Path -Path $exePath -Parent).TrimEnd('\') } catch { return "" }
  }
  return ""
}

function Stop-ProcessesInDir([string]$dirPath) {
  $d = Normalize-Dir $dirPath
  if (-not $d) { return }
  $prefix = $d.ToLowerInvariant() + "\"
  Get-Process -ErrorAction SilentlyContinue | ForEach-Object {
    try {
      $p = $_.Path
      if ($p -and $p.ToLowerInvariant().StartsWith($prefix)) {
        Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
      }
    } catch {}
  }
  Start-Sleep -Milliseconds 300
}

function Get-LegacyHklmKeys {
  $paths = @(
    "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
    "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*"
  )
  return @(Get-ItemProperty -Path $paths -ErrorAction SilentlyContinue | Where-Object {
    ($_.DisplayName -match '^Mace Command\b') -and
    (([string]::IsNullOrWhiteSpace($_.Publisher)) -or ($_.Publisher -match 'Justin Mace|Mace Audio'))
  })
}

function Test-LegacyAdminNeeded {
  if ((Get-LegacyHklmKeys).Count -gt 0) { return $true }
  foreach ($pf in @("C:\Program Files\Mace Command", "C:\Program Files (x86)\Mace Command")) {
    if (Test-Path -LiteralPath $pf) { return $true }
  }
  $hklmRun = Get-ItemProperty -Path "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run" -ErrorAction SilentlyContinue
  if ($hklmRun) {
    foreach ($p in $hklmRun.PSObject.Properties) {
      if ($p.Name -in @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')) { continue }
      $val = [string]$p.Value
      if ($p.Name -in @('electron.app.UniFi','com.mace.command','com.minuzle.macecommand') -or $val -match 'Program Files(\s*\(x86\))?\\Mace Command\\') {
        return $true
      }
    }
  }
  return $false
}

# Read-only check mode (used by src\main.js to decide whether to ask the user)
if ($CheckOnly) {
  if (Test-LegacyAdminNeeded) {
    Write-Output "LEGACY_ADMIN_NEEDED"
    exit 2
  }
  Write-Output "CLEAN"
  exit 0
}

# ==========================================
# ELEVATED MODE: Remove legacy HKLM / Program Files installs
# ==========================================
if ($Elevated) {
  $dirsToRemove = New-Object System.Collections.Generic.List[string]
  foreach ($pf in @("C:\Program Files\Mace Command", "C:\Program Files (x86)\Mace Command")) {
    if (Test-Path -LiteralPath $pf) { $dirsToRemove.Add($pf) }
  }

  foreach ($entry in (Get-LegacyHklmKeys)) {
    $entryDir = Get-DirFromUninstall $entry.InstallLocation $entry.UninstallString
    if ($entryDir -and ($entryDir.ToLowerInvariant() -ne $safeCurrentDir.ToLowerInvariant()) -and ($entryDir -match 'Mace Command')) {
      if (-not $dirsToRemove.Contains($entryDir)) { $dirsToRemove.Add($entryDir) }
    }
    if ($entry.PSPath) {
      Remove-Item -Path $entry.PSPath -Recurse -Force -ErrorAction SilentlyContinue
    }
  }

  foreach ($dir in $dirsToRemove) {
    if ($dir.ToLowerInvariant() -eq $safeCurrentDir.ToLowerInvariant()) { continue }
    if (Test-Path -LiteralPath $dir) {
      Stop-ProcessesInDir $dir
      Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue
    }
  }

  $hklmRunPath = "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run"
  $hklmRun = Get-ItemProperty -Path $hklmRunPath -ErrorAction SilentlyContinue
  if ($hklmRun) {
    foreach ($p in $hklmRun.PSObject.Properties) {
      if ($p.Name -in @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')) { continue }
      $val = [string]$p.Value
      if ($p.Name -in @('electron.app.UniFi','com.mace.command','com.minuzle.macecommand') -or $val -match 'Program Files(\s*\(x86\))?\\Mace Command\\') {
        Remove-ItemProperty -Path $hklmRunPath -Name $p.Name -Force -ErrorAction SilentlyContinue
      }
    }
  }

  $wsh = New-Object -ComObject WScript.Shell
  $pubDirs = @(
    "C:\Users\Public\Desktop",
    "C:\ProgramData\Microsoft\Windows\Start Menu\Programs"
  )
  foreach ($sd in $pubDirs) {
    if (-not (Test-Path -LiteralPath $sd)) { continue }
    Get-ChildItem -Path $sd -Filter "*Mace Command*.lnk" -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
      try {
        $sc = $wsh.CreateShortcut($_.FullName)
        if ($sc.TargetPath -match 'Program Files(\s*\(x86\))?\\Mace Command\\') {
          Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
        }
      } catch {}
    }
  }
  exit 0
}

# ==========================================
# PHASE 1 (NON-ADMIN, SILENT): Clean stale HKCU keys, user folders, and shortcuts
# ==========================================
$hkcuRunPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
$hkcuRun = Get-ItemProperty -Path $hkcuRunPath -ErrorAction SilentlyContinue
if ($hkcuRun) {
  foreach ($p in $hkcuRun.PSObject.Properties) {
    if ($p.Name -in @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')) { continue }
    $val = [string]$p.Value
    $isStaleName = $p.Name -in @('electron.app.UniFi', 'com.mace.command', 'com.minuzle.macecommand')
    $isProgramFilesTarget = $val -match 'Program Files(\s*\(x86\))?\\Mace Command\\'
    if ($isStaleName -or $isProgramFilesTarget) {
      Remove-ItemProperty -Path $hkcuRunPath -Name $p.Name -Force -ErrorAction SilentlyContinue
    }
  }
}

$hkcuUninstalls = Get-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue | Where-Object {
  ($_.DisplayName -match '^Mace Command\b') -and
  (([string]::IsNullOrWhiteSpace($_.Publisher)) -or ($_.Publisher -match 'Justin Mace|Mace Audio')) -and
  ($_.PSChildName -ne $CurrentGuid)
}

foreach ($entry in @($hkcuUninstalls)) {
  $entryDir = Get-DirFromUninstall $entry.InstallLocation $entry.UninstallString
  # Only delete the folder if it is a DIFFERENT per-user install folder (never delete the active install dir!)
  if ($entryDir -and ($entryDir.ToLowerInvariant() -ne $safeCurrentDir.ToLowerInvariant())) {
    $localProgs = (Join-Path $env:LOCALAPPDATA "Programs").ToLowerInvariant()
    if ($entryDir.ToLowerInvariant().StartsWith($localProgs + "\") -and ($entryDir -match 'Mace|UniFi') -and (Test-Path -LiteralPath $entryDir)) {
      Stop-ProcessesInDir $entryDir
      Remove-Item -LiteralPath $entryDir -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
  if ($entry.PSPath) {
    Remove-Item -Path $entry.PSPath -Recurse -Force -ErrorAction SilentlyContinue
  }
}

# Repoint or remove stale user shortcuts pointing to Program Files\Mace Command
try {
  $wsh = New-Object -ComObject WScript.Shell
  $currentExe = Join-Path $safeCurrentDir "Mace Command.exe"
  $pinnedDir = Join-Path $env:APPDATA "Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"
  $userShortcutDirs = @(
    [Environment]::GetFolderPath('Desktop'),
    (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"),
    $pinnedDir
  )
  foreach ($sd in $userShortcutDirs) {
    if (-not $sd -or -not (Test-Path -LiteralPath $sd)) { continue }
    Get-ChildItem -Path $sd -Filter "*Mace Command*.lnk" -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
      try {
        $sc = $wsh.CreateShortcut($_.FullName)
        if ($sc.TargetPath -match 'Program Files(\s*\(x86\))?\\Mace Command\\') {
          if ($_.DirectoryName.ToLowerInvariant() -eq $pinnedDir.ToLowerInvariant() -and (Test-Path -LiteralPath $currentExe)) {
            $sc.TargetPath = $currentExe
            $sc.WorkingDirectory = $safeCurrentDir
            $sc.Save()
          } else {
            Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
          }
        }
      } catch {}
    }
  }
} catch {}

# ==========================================
# PHASE 2 (CONDITIONAL UAC): Prompt for Admin ONLY if HKLM / Program Files leftovers exist
# ==========================================
if (-not $SkipElevated -and (Test-LegacyAdminNeeded)) {
  try {
    $argList = @(
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy", "Bypass",
      "-WindowStyle", "Hidden",
      "-File", "`"$PSCommandPath`"",
      "-Elevated",
      "-CurrentGuid", "`"$CurrentGuid`"",
      "-CurrentInstallDir", "`"$safeCurrentDir`""
    )
    Start-Process -FilePath "powershell.exe" -ArgumentList $argList -Verb RunAs -WindowStyle Hidden -Wait
  } catch {
    # User declined UAC — continue installing the new version without failing
  }
}

exit 0
