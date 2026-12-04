const { ipcRenderer } = require("electron");

const houseODealsBridge = {
  getState: () => ipcRenderer.invoke("deals:getState"),
  refresh: () => ipcRenderer.invoke("deals:refresh"),
  openExternal: (url) => ipcRenderer.invoke("deals:openExternal", url)
};

module.exports = { houseODealsBridge };
