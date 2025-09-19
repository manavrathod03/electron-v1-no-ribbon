const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('path');

// Configuration
const CONFIG = {
  // Change this URL to the website you want to load
  URL: 'file://' + path.join(__dirname, 'simple-test.html'),
  // URL:"http://10.159.10.124:3001",
  // Set to true for kiosk mode (no window controls, no taskbar)
  KIOSK_MODE: false,
  // Set to true to start in fullscreen
  FULLSCREEN: false,
  // Set to true to disable right-click context menu
  DISABLE_CONTEXT_MENU: true,
  // Set to true to disable developer tools
  DISABLE_DEV_TOOLS: false,
  // Set to true to disable navigation (back/forward)
  DISABLE_NAVIGATION: true
};

let mainWindow;

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    fullscreen: CONFIG.FULLSCREEN,
    kiosk: CONFIG.KIOSK_MODE,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: false,
      webSecurity: true,
      allowRunningInsecureContent: false
    },
    // Windows-specific options
    show: false, // Don't show until ready
    frame: !CONFIG.KIOSK_MODE, // Hide frame in kiosk mode
    titleBarStyle: CONFIG.KIOSK_MODE ? 'hidden' : 'default',
    autoHideMenuBar: CONFIG.KIOSK_MODE
  });

  // Load the URL
  console.log('Loading URL:', CONFIG.URL);
  mainWindow.loadURL(CONFIG.URL);
  
  // Wait for the page to load, then inject print functions
  mainWindow.webContents.once('did-finish-load', () => {
    console.log('Page loaded, injecting print functions...');
    
    // Inject print functions directly into the page
    mainWindow.webContents.executeJavaScript(`
      console.log('Injecting print functions...');
      
      // Create electronPrint object
      window.electronPrint = {
        print: async (html, title = 'Print Document') => {
          try {
            console.log('electronPrint.print called with:', { html: html.substring(0, 100) + '...', title });
            
            // Create a new window for printing
            const { ipcRenderer } = require('electron');
            const result = await ipcRenderer.invoke('print-content', { html, title });
            console.log('Print result:', result);
            return result;
          } catch (error) {
            console.error('Print error:', error);
            return { success: false, error: error.message };
          }
        },
        
        printAdvanced: async (html, options = {}) => {
          try {
            const { ipcRenderer } = require('electron');
            const result = await ipcRenderer.invoke('print-with-options', { html, printOptions: options });
            return result;
          } catch (error) {
            console.error('Print advanced error:', error);
            return { success: false, error: error.message };
          }
        },
        
        printSilent: async (html, printerName = null) => {
          try {
            const { ipcRenderer } = require('electron');
            const result = await ipcRenderer.invoke('print-silent', { html, printerName });
            return result;
          } catch (error) {
            console.error('Silent print error:', error);
            return { success: false, error: error.message };
          }
        }
      };
      
      console.log('electronPrint object created:', typeof window.electronPrint);
      console.log('Print functions injected successfully!');
    `);
  });

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    if (CONFIG.FULLSCREEN && !CONFIG.KIOSK_MODE) {
      mainWindow.setFullScreen(true);
    }
    
    // Open developer tools for debugging
    if (!CONFIG.DISABLE_DEV_TOOLS) {
      mainWindow.webContents.openDevTools();
    }
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Disable context menu if configured
  if (CONFIG.DISABLE_CONTEXT_MENU) {
    mainWindow.webContents.on('context-menu', (e) => {
      e.preventDefault();
    });
  }

  // Disable navigation if configured
  if (CONFIG.DISABLE_NAVIGATION) {
    mainWindow.webContents.on('will-navigate', (e, navigationUrl) => {
      // Allow navigation only within the same domain
      const currentUrl = new URL(mainWindow.webContents.getURL());
      const targetUrl = new URL(navigationUrl);
      
      if (currentUrl.origin !== targetUrl.origin) {
        e.preventDefault();
        shell.openExternal(navigationUrl);
      }
    });
  }

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Disable dev tools if configured
  if (CONFIG.DISABLE_DEV_TOOLS) {
    mainWindow.webContents.on('devtools-opened', () => {
      mainWindow.webContents.closeDevTools();
    });
  }

  // Handle certificate errors (for self-signed certificates)
  app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
    // In production, you might want to be more strict about certificates
    // For development or internal use, you can ignore certificate errors
    event.preventDefault();
    callback(true);
  });
}

// App event handlers
app.whenReady().then(() => {
  createWindow();

  // Hide menu bar in kiosk mode
  if (CONFIG.KIOSK_MODE) {
    Menu.setApplicationMenu(null);
  }

  app.on('activate', () => {
    // On macOS, re-create window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // On macOS, keep app running even when all windows are closed
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Security: Prevent new window creation
app.on('web-contents-created', (event, contents) => {
  contents.on('new-window', (event, navigationUrl) => {
    event.preventDefault();
    shell.openExternal(navigationUrl);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  // In production, you might want to restart the app or show an error dialog
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// IPC Handlers for Print Functionality
ipcMain.handle('print-content', async (event, options) => {
  try {
    const { html, title = 'Print Document' } = options;
    
    // Create a new window for printing
    const printWindow = new BrowserWindow({
      width: 800,
      height: 600,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true
      }
    });

    // Load HTML content
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    
    // Wait for content to load
    await new Promise(resolve => {
      printWindow.webContents.once('did-finish-load', resolve);
    });

    // Print options
    const printOptions = {
      silent: false,
      printBackground: true,
      color: true,
      margin: {
        marginType: 'printableArea'
      },
      landscape: false,
      pagesPerSheet: 1,
      collate: false,
      copies: 1,
      header: title,
      footer: ''
    };

    // Trigger print dialog
    const result = await printWindow.webContents.print(printOptions);
    
    // Close the print window after printing
    setTimeout(() => {
      printWindow.close();
    }, 1000);

    return { success: true, result };
  } catch (error) {
    console.error('Print error:', error);
    return { success: false, error: error.message };
  }
});

// Handle print with custom options
ipcMain.handle('print-with-options', async (event, options) => {
  try {
    const { html, printOptions = {} } = options;
    
    const printWindow = new BrowserWindow({
      width: 800,
      height: 600,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true
      }
    });

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    
    await new Promise(resolve => {
      printWindow.webContents.once('did-finish-load', resolve);
    });

    const defaultOptions = {
      silent: false,
      printBackground: true,
      color: true,
      margin: { marginType: 'printableArea' },
      landscape: false,
      pagesPerSheet: 1,
      collate: false,
      copies: 1
    };

    const finalOptions = { ...defaultOptions, ...printOptions };
    const result = await printWindow.webContents.print(finalOptions);
    
    setTimeout(() => {
      printWindow.close();
    }, 1000);

    return { success: true, result };
  } catch (error) {
    console.error('Print with options error:', error);
    return { success: false, error: error.message };
  }
});

// Handle silent print (no dialog)
ipcMain.handle('print-silent', async (event, options) => {
  try {
    const { html, printerName } = options;
    
    const printWindow = new BrowserWindow({
      width: 800,
      height: 600,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true
      }
    });

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    
    await new Promise(resolve => {
      printWindow.webContents.once('did-finish-load', resolve);
    });

    const printOptions = {
      silent: true,
      printBackground: true,
      color: true,
      margin: { marginType: 'printableArea' },
      landscape: false,
      pagesPerSheet: 1,
      collate: false,
      copies: 1
    };

    if (printerName) {
      printOptions.deviceName = printerName;
    }

    const result = await printWindow.webContents.print(printOptions);
    
    setTimeout(() => {
      printWindow.close();
    }, 1000);

    return { success: true, result };
  } catch (error) {
    console.error('Silent print error:', error);
    return { success: false, error: error.message };
  }
});
