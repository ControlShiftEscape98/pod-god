const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
    runPython: (script, args) => ipcRenderer.invoke('run-python', { script, args }),
});
