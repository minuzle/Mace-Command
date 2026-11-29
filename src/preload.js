const { contextBridge, ipcRenderer } = require('electron');

function onChannel(channel, callback) {
  if (typeof callback !== 'function') return () => {};
  const listener = (_, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('unifiAPI', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  saveConfig: (partial) => ipcRenderer.invoke('save-config', partial),
  saveProfile: (name) => ipcRenderer.invoke('save-profile', name),
  applyProfile: (name) => ipcRenderer.invoke('apply-profile', name),
  deleteProfile: (name) => ipcRenderer.invoke('delete-profile', name),
  exportConfig: () => ipcRenderer.invoke('export-config'),
  importConfig: (rawText) => ipcRenderer.invoke('import-config', rawText),
  clearSession: () => ipcRenderer.invoke('clear-session'),
  checkForUpdates: (overrideUrl) => ipcRenderer.invoke('check-for-updates', overrideUrl),
  downloadUpdate: (payload) => ipcRenderer.invoke('download-update', payload),
  applyPendingUpdate: () => ipcRenderer.invoke('apply-pending-update'),
  deferPendingUpdate: () => ipcRenderer.invoke('defer-pending-update'),
  switchTab: (id) => ipcRenderer.send('switch-tab', id),
  cycleTab: (dir) => ipcRenderer.send('cycle-tab', dir),
  setModalOpen: (open) => ipcRenderer.send('set-modal-open', open),
  markSetupComplete: () => ipcRenderer.send('mark-setup-complete'),
  toggleTheater: (force) => ipcRenderer.send('toggle-theater', force),
  toggleSplit: (force) => ipcRenderer.send('toggle-split', force),
  setSplitTab: (id) => ipcRenderer.send('set-split-tab', id),
  openPip: () => ipcRenderer.send('open-pip'),
  refreshStatuses: () => ipcRenderer.send('refresh-statuses'),
  sabTogglePause: () => ipcRenderer.send('sab-toggle-pause'),
  piholePause: (seconds) => ipcRenderer.send('pihole-pause', seconds),
  toggleMute: (id) => ipcRenderer.send('toggle-mute', id),
  zoomAction: (action) => ipcRenderer.send('zoom-action', action),
  navAction: (action) => ipcRenderer.send('nav-action', action),
  copyActiveUrl: () => ipcRenderer.send('copy-active-url'),
  openActiveExternal: () => ipcRenderer.send('open-active-external'),
  windowControl: (cmd) => ipcRenderer.send('window-control', cmd),
  testConnection: (payload) => ipcRenderer.invoke('test-connection', payload),
  getVaultSummary: () => ipcRenderer.invoke('get-vault-summary'),
  saveVaultCred: (payload) => ipcRenderer.invoke('save-vault-cred', payload),
  deleteVaultCred: (tabId) => ipcRenderer.invoke('delete-vault-cred', tabId),
  autofillActiveTab: () => ipcRenderer.invoke('autofill-active-tab'),
  getUnraidContainers: () => ipcRenderer.invoke('get-unraid-containers'),
  unraidContainerAction: (payload) => ipcRenderer.invoke('unraid-container-action', payload),
  onActiveTabChanged: (cb) => onChannel('active-tab-changed', cb),
  onTheaterModeChanged: (cb) => onChannel('theater-mode-changed', cb),
  onSplitStateChanged: (cb) => onChannel('split-state-changed', cb),
  onToast: (cb) => onChannel('toast', cb),
  onZoomChanged: (cb) => onChannel('zoom-changed', cb),
  onAudioState: (cb) => onChannel('audio-state', cb),
  onTabStatuses: (cb) => onChannel('tab-statuses', cb),
  onTabTelemetry: (cb) => onChannel('tab-telemetry', cb),
  onShowReadme: (cb) => onChannel('show-readme', cb),
  onFirstInstallSetup: (cb) => onChannel('first-install-setup', cb),
  onUpdateAvailable: (cb) => onChannel('update-available', cb),
  onUpdateDownloaded: (cb) => onChannel('update-downloaded', cb),
  onDownloadProgress: (cb) => onChannel('download-progress', cb),
  onViewState: (cb) => onChannel('view-state', cb),
  onToggleSettings: (cb) => onChannel('toggle-settings', cb),
  onWindowMaximized: (cb) => onChannel('window-maximized', cb)
});