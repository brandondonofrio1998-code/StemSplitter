const { ipcRenderer, contextBridge, webUtils } = require("electron");
contextBridge.exposeInMainWorld("studio", {
  call: (...a) => ipcRenderer.invoke("studio", ...a),
  listen: (f) => ipcRenderer.on("event", (_, ...a) => f(...a)),
  path: (f) => webUtils.getPathForFile(f),
});
