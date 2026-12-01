const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, dialog } = require('electron');
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');

const BACKEND_HOST = '127.0.0.1';
const BACKEND_PORT = app.isPackaged ? 18088 : 8000;
const APP_URL = `http://${BACKEND_HOST}:${BACKEND_PORT}`;

let mainWindow = null;
let tray = null;
let backendProc = null;
let isQuitting = false;

function checkBackendAlive() {
  return new Promise((resolve) => {
    const req = http.get(`${APP_URL}/api/health`, { timeout: 1500 }, (res) => {
      resolve(res.statusCode === 200);
      res.resume();
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

function findDevPythonExecutable() {
  const rootDir = path.resolve(__dirname, '..');
  const venvWin = path.join(rootDir, 'backend', '.venv', 'Scripts', 'python.exe');
  const venvPosix = path.join(rootDir, 'backend', '.venv', 'bin', 'python');
  if (fs.existsSync(venvWin)) return venvWin;
  if (fs.existsSync(venvPosix)) return venvPosix;
  return process.platform === 'win32' ? 'python' : 'python3';
}

function preparePackagedDataDir() {
  const dataDir = path.join(app.getPath('userData'), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const targetDb = path.join(dataDir, 'ergou_quant.db');
  const seedDb = path.join(process.resourcesPath, 'seed', 'ergou_quant.db');
  if (!fs.existsSync(targetDb) && fs.existsSync(seedDb)) {
    try {
      fs.copyFileSync(seedDb, targetDb);
    } catch {
      // Backend will auto-initialize a fresh DB if copy fails
    }
  }
  return dataDir;
}

async function ensureBackendRunning() {
  if (await checkBackendAlive()) {
    return true;
  }

  if (app.isPackaged) {
    const backendExe = path.join(process.resourcesPath, 'backend', 'ergou-backend.exe');
    const frontendDist = path.join(process.resourcesPath, 'frontend', 'dist');
    const dataDir = preparePackagedDataDir();

    backendProc = spawn(backendExe, [], {
      cwd: path.join(process.resourcesPath, 'backend'),
      windowsHide: true,
      stdio: 'ignore',
      env: {
        ...process.env,
        ERGOU_HOST: BACKEND_HOST,
        ERGOU_PORT: String(BACKEND_PORT),
        ERGOU_FRONTEND_DIST: frontendDist,
        ERGOU_DATA_DIR: dataDir,
      },
    });
  } else {
    const rootDir = path.resolve(__dirname, '..');
    const backendDir = path.join(rootDir, 'backend');
    const pythonBin = findDevPythonExecutable();

    backendProc = spawn(
      pythonBin,
      ['-m', 'uvicorn', 'app.main:app', '--host', BACKEND_HOST, '--port', String(BACKEND_PORT)],
      {
        cwd: backendDir,
        windowsHide: true,
        stdio: 'ignore',
      }
    );
  }

  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 350));
    if (await checkBackendAlive()) {
      return true;
    }
  }
  return false;
}

function getAppIcon() {
  const icoPath = path.join(__dirname, 'icon.png');
  if (fs.existsSync(icoPath)) {
    return nativeImage.createFromPath(icoPath);
  }
  return undefined;
}

function createTray() {
  const icon = getAppIcon();
  if (!icon) return;
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('ERGOU QUANT · 二狗量化实验室 V1.0');
  const menu = Menu.buildFromTemplate([
    {
      label: '打开二狗量化实验室',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: '退出客户端并停止引擎',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1180,
    minHeight: 720,
    frame: false,
    icon: path.join(__dirname, 'icon.ico'),
    backgroundColor: '#080d17',
    title: 'ERGOU QUANT · 二狗量化实验室 V1.0',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent(`
        <!doctype html>
        <html>
          <body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#080d17;color:#e2e8f0;font-family:'Microsoft YaHei',sans-serif;">
            <div style="font-size:22px;font-weight:700;letter-spacing:2px;color:#fff;">ERGOU QUANT · 二狗量化实验室 V1.0</div>
            <div style="margin-top:12px;font-size:13px;color:#60a5fa;">正在启动本地统一金融量化引擎与真实行情服务...</div>
          </body>
        </html>`)
  );
  mainWindow.once('ready-to-show', () => mainWindow.show());

  const ok = await ensureBackendRunning();
  if (ok && mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(APP_URL);
  } else {
    dialog.showErrorBox('启动失败', '本地量化后端引擎未能在超时时间内就绪，请检查端口占用后重试。');
  }

  mainWindow.on('close', (e) => {
    if (!isQuitting && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:toggle-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window:close', () => {
  isQuitting = true;
  app.quit();
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    createTray();
    await createWindow();
  });
}

app.on('before-quit', () => {
  isQuitting = true;
  if (backendProc && !backendProc.killed) {
    try {
      backendProc.kill();
    } catch {
      // ignore
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
