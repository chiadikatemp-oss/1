const { app, BrowserWindow, dialog, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const APP_ID = "com.policyguard.offline";
const APP_ROOT = path.join(__dirname, "..");
/** Set only by the desktop smoke test: where the screenshots are written. */
const SMOKE_OUT = process.env.POLICYGUARD_SMOKE_OUT || "";

app.setName("PolicyGuard");

if (SMOKE_OUT) {
  // Software rendering so the test also runs on machines without a display or GPU.
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch("disable-gpu");
  app.commandLine.appendSwitch("no-sandbox");
}

let mainWindow = null;

function fail(title, error) {
  const detail = error && error.stack ? error.stack : String(error);
  console.error(`${title}: ${detail}`);
  if (SMOKE_OUT) {
    app.exit(6);
    return;
  }
  dialog.showErrorBox(title, detail);
}

function openExternal(url) {
  try {
    const { protocol } = new URL(url);
    if (protocol === "https:" || protocol === "http:") {
      void shell.openExternal(url);
    }
  } catch {
    // Anything that is not a web address is ignored rather than opened.
  }
}

function createWindow() {
  const window = new BrowserWindow({
    title: "PolicyGuard",
    width: 1360,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#06060b",
    icon: path.join(APP_ROOT, "dist", "icon-512.png"),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: false,
    },
  });

  mainWindow = window;
  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });

  // Links to the guidelines open in the system browser, never inside the app window.
  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (url !== window.webContents.getURL()) {
      event.preventDefault();
      openExternal(url);
    }
  });

  // A file URL keeps working when the install path contains spaces or non-ASCII characters.
  const page = pathToFileURL(path.join(APP_ROOT, "dist", "index.html")).toString();
  window.loadURL(page).catch((error) => fail("PolicyGuard could not load its interface", error));

  if (SMOKE_OUT) require("./smoke.cjs").start(window, SMOKE_OUT);
}

process.on("uncaughtException", (error) => fail("PolicyGuard hit an unexpected error", error));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_ID);
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
