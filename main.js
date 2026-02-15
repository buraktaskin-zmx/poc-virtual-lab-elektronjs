/**
 * Main Electron Process
 * Replaces NW.js functionality with Electron
 */

const { app, BrowserWindow, ipcMain, session } = require("electron");
const path = require("path");

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: "Virtual Tool Lab",
    center: true,
    webPreferences: {
      // Enable Node.js integration in the renderer process
      nodeIntegration: true,
      contextIsolation: false,
      // Enable webview tag
      webviewTag: true,
      // Allow loading local resources
      webSecurity: true,
    },
  });

  // Load the main HTML file
  mainWindow.loadFile("index.html");

  // Open DevTools in development (optional)
  // mainWindow.webContents.openDevTools();

  mainWindow.on("closed", function () {
    mainWindow = null;
  });
}

// This method will be called when Electron has finished initialization
app.whenReady().then(() => {
  createWindow();

  app.on("activate", function () {
    // On macOS it's common to re-create a window when the dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed (except on macOS)
app.on("window-all-closed", function () {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// Handle webview-related IPC messages if needed
ipcMain.on("webview-ready", (event, toolKey) => {
  console.log("Webview ready for:", toolKey);
});
