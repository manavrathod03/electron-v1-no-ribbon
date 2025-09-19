const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Add any API methods you want to expose to the renderer process
  sendMessage: (message) => ipcRenderer.send('message', message),
  onMessage: (callback) => ipcRenderer.on('message', callback),
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
  
  // App info
  getAppInfo: () => ({
    name: 'Emmar POS',
    version: '1.0.0',
    platform: process.platform
  }),
  
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  
  // Logging
  log: (level, message) => ipcRenderer.send('log', { level, message })
});

// Log when preload script is loaded
console.log('Preload script loaded for Emmar POS');

// Handle any errors in the preload script
window.addEventListener('error', (event) => {
  console.error('Preload script error:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Preload script unhandled rejection:', event.reason);
});
