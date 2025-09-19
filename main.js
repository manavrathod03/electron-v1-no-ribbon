const { app, BrowserWindow, session, globalShortcut ,ipcMain} = require('electron');
const path = require('path');

// Keep a global reference of the window object
let mainWindow;

// Disable security warnings
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

// Enable remote debugging
app.commandLine.appendSwitch('remote-debugging-port', '9222');
app.commandLine.appendSwitch('disable-web-security');
app.commandLine.appendSwitch('disable-features', 'VizDisplayCompositor');
app.commandLine.appendSwitch('disable-site-isolation-trials');
app.commandLine.appendSwitch('allow-running-insecure-content');
app.commandLine.appendSwitch('ignore-certificate-errors');
app.commandLine.appendSwitch('ignore-ssl-errors');
app.commandLine.appendSwitch('ignore-certificate-errors-spki-list');
app.commandLine.appendSwitch('disable-feature-policy');
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');
app.commandLine.appendSwitch('disable-features', 'OutOfBlinkCors');

function createWindow() {
  console.log('Creating main window...');
  
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    autoHideMenuBar: true, // Hide the menu bar
    frame: false, // Remove the window frame (title bar, minimize, maximize, close buttons)
    fullscreen: true, // Open in fullscreen mode
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      webSecurity: false,
      allowRunningInsecureContent: true,
      experimentalFeatures: true,
      preload: path.join(__dirname, 'preload.js')
    },
    show: false, // Don't show until ready
    title: 'Emmar POS'
  });

  // Load the React app
  // const reactAppUrl = 'http://localhost:5173/';
  // const reactAppUrl = 'https://beta-pm.peoplematters.in';
  const reactAppUrl = 'http://10.159.10.124:3001';

  console.log(`Loading React app from: ${reactAppUrl}`);

  
  // mainWindow.loadURL(reactAppUrl);

  mainWindow.loadURL('file://' + path.join(__dirname, 'test-print.html'),);

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    console.log('Window ready to show');
    mainWindow.show();
    
    // Open DevTools in development
    if (process.argv.includes('--dev')) {
      console.log('Opening DevTools for development...');
      mainWindow.webContents.openDevTools();
    }
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    console.log('Main window closed');
    mainWindow = null;
  });

  // Handle page load errors
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('Failed to load:', validatedURL);
    console.error('Error code:', errorCode);
    console.error('Error description:', errorDescription);
    
    // Retry loading after a delay
    setTimeout(() => {
      console.log('Retrying to load React app...');
      mainWindow.loadURL(reactAppUrl);
    }, 2000);
  });

  // Handle page load success
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('React app loaded successfully');
  });

  // Handle console messages from the web page
  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    const levels = ['', 'INFO', 'WARNING', 'ERROR'];
    console.log(`[${levels[level] || 'LOG'}] ${message} (${sourceId}:${line})`);
  });

  // Handle certificate errors
  app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
    console.log('Certificate error ignored:', error);
    event.preventDefault();
    callback(true); // Allow the certificate
  });

  // Handle CORS preflight requests
  app.on('web-contents-created', (event, contents) => {
    contents.on('new-window', (event, navigationUrl) => {
      event.preventDefault();
      contents.loadURL(navigationUrl);
    });
  });

  // Handle new window requests
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    console.log('New window requested:', url);
    return { action: 'allow' };
  });
}

// This method will be called when Electron has finished initialization
app.whenReady().then(() => {
  console.log('Electron app ready');
  
  // Disable security features and handle CORS
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = {
      ...details.responseHeaders,
      'Content-Security-Policy': ['default-src * \'unsafe-inline\' \'unsafe-eval\' data: blob:'],
      'Access-Control-Allow-Origin': ['*'],
      'Access-Control-Allow-Methods': ['GET, POST, PUT, DELETE, OPTIONS'],
      'Access-Control-Allow-Headers': ['*'],
      'Access-Control-Allow-Credentials': ['true']
    };

    // Remove any existing CORS headers that might conflict
    delete responseHeaders['Access-Control-Allow-Origin'];
    delete responseHeaders['Access-Control-Allow-Methods'];
    delete responseHeaders['Access-Control-Allow-Headers'];
    delete responseHeaders['Access-Control-Allow-Credentials'];

    callback({ responseHeaders });
  });

  // Handle preflight requests
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders['Origin'] = 'http://10.159.10.124:3001';
    callback({ requestHeaders: details.requestHeaders });
  });

  createWindow();

  // Register F12 shortcut to open DevTools
  globalShortcut.register('F12', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.toggleDevTools();
    }
  });

  app.on('activate', () => {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) {
      console.log('Recreating window on activate');
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  console.log('All windows closed');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Handle app quit
app.on('before-quit', () => {
  console.log('App quitting...');
  // Unregister all shortcuts
  globalShortcut.unregisterAll();
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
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
