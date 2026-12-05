!macro customInit
  InitPluginsDir
  File "/oname=$PLUGINSDIR\cleanup-legacy.ps1" "${PROJECT_DIR}\src\cleanup-legacy-installs.ps1"
  nsExec::Exec 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "$PLUGINSDIR\cleanup-legacy.ps1" -CurrentGuid "${UNINSTALL_APP_KEY}" -CurrentInstallDir "$INSTDIR"'
!macroend
