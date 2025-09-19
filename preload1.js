const { contextBridge, ipcRenderer } = require('electron');

console.log('Preload script loaded successfully');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Print functions
  printContent: (options) => ipcRenderer.invoke('print-content', options),
  printWithOptions: (options) => ipcRenderer.invoke('print-with-options', options),
  printSilent: (options) => ipcRenderer.invoke('print-silent', options),
  
  // Utility functions
  isElectron: () => true,
  getVersion: () => process.versions.electron
});

console.log('electronAPI exposed to main world');

// Also expose a global function for easy access from iframes
window.electronPrint = {
  // Simple print function
  print: async (html, title = 'Print Document') => {
    try {
      console.log('electronPrint.print called with:', { html: html.substring(0, 100) + '...', title });
      const result = await window.electronAPI.printContent({ html, title });
      console.log('Print result:', result);
      return result;
    } catch (error) {
      console.error('Print error:', error);
      return { success: false, error: error.message };
    }
  },
  
  // Print with custom options
  printAdvanced: async (html, options = {}) => {
    try {
      const result = await window.electronAPI.printWithOptions({ 
        html, 
        printOptions: options 
      });
      return result;
    } catch (error) {
      console.error('Print advanced error:', error);
      return { success: false, error: error.message };
    }
  },
  
  // Silent print (no dialog)
  printSilent: async (html, printerName = null) => {
    try {
      const result = await window.electronAPI.printSilent({ 
        html, 
        printerName 
      });
      return result;
    } catch (error) {
      console.error('Silent print error:', error);
      return { success: false, error: error.message };
    }
  }
};

// Make it available globally for iframes
window.addEventListener('DOMContentLoaded', () => {
  // Ensure the print functions are available
  if (typeof window.electronPrint === 'undefined') {
    console.warn('Electron print functions not available');
  } else {
    console.log('Electron print functions are available');
  }
});

// Also log immediately when the script loads
console.log('electronPrint object created:', typeof window.electronPrint);
