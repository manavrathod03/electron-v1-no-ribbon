const { contextBridge, ipcRenderer } = require('electron');

console.log('Simple preload script loaded');

// Simple test to make sure contextBridge works
contextBridge.exposeInMainWorld('electronAPI', {
  test: () => 'Hello from Electron!',
  printContent: (options) => ipcRenderer.invoke('print-content', options),
  printWithOptions: (options) => ipcRenderer.invoke('print-with-options', options),
  printSilent: (options) => ipcRenderer.invoke('print-silent', options)
});

// Direct window assignment (less secure but more reliable for testing)
window.electronPrint = {
  print: async (html, title = 'Print Document') => {
    try {
      console.log('Print function called');
      const result = await window.electronAPI.printContent({ html, title });
      return result;
    } catch (error) {
      console.error('Print error:', error);
      return { success: false, error: error.message };
    }
  },
  
  printAdvanced: async (html, options = {}) => {
    try {
      const result = await window.electronAPI.printWithOptions({ html, printOptions: options });
      return result;
    } catch (error) {
      console.error('Print advanced error:', error);
      return { success: false, error: error.message };
    }
  },
  
  printSilent: async (html, printerName = null) => {
    try {
      const result = await window.electronAPI.printSilent({ html, printerName });
      return result;
    } catch (error) {
      console.error('Silent print error:', error);
      return { success: false, error: error.message };
    }
  }
};

console.log('electronPrint object created:', typeof window.electronPrint);
