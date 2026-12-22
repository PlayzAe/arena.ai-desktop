// The only things the page may ask the app to do.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  platform: process.platform,
  saved: ipcRenderer.sendSync("ui-load"),
  save: (text) => ipcRenderer.send("ui-save", text),
  minimise: () => ipcRenderer.send("window", "minimise"),
  maximise: () => ipcRenderer.send("window", "maximise"),
  close: () => ipcRenderer.send("window", "close"),
  retry: () => ipcRenderer.send("window", "retry"),
  quit: () => ipcRenderer.send("window", "quit"),
  folder: (then) => {
    ipcRenderer.on("folder", (_e, at) => then(at));
    ipcRenderer.send("folder-ready");
  },
  icon: (png, plain) => ipcRenderer.send("icon", png, plain),
  life: (x) => ipcRenderer.send("life", { login: !!x.login, background: !!x.background }),
  activity: (a) => ipcRenderer.send("activity", a),
  machine: () => ipcRenderer.invoke("machine"),
  pickFolder: () => ipcRenderer.invoke("pick-folder"),
  // Only the window that removes the app gets these.
  ...(location.search.includes("view=Installer") && {
    setup: Object.fromEntries(["state", "start", "progress", "close", "open"].map((k) => [k, (x) => ipcRenderer.invoke("remover", k, x)]).concat([["paint", (...x) => ipcRenderer.invoke("remover", "paint", x)]])),
  }),
});
