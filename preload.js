const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('monitorAPI', {
    // Check website status
    checkWebsite: (url) => ipcRenderer.invoke('check-website', url),
    
    // Save monitoring history
    saveHistory: (history) => ipcRenderer.invoke('save-history', history),
    
    // Load monitoring history
    loadHistory: () => ipcRenderer.invoke('load-history')
});

