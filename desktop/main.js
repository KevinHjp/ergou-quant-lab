const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage } = require('electron');
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');

const BACKEND_HOST = '127.0.0.1';
const BACKEND_PORT = 8000;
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

function findPythonExecutable() {
  const rootDir = path.resolve(__dirname, '..');
  const venvWin = path.join(rootDir, 'backend', '.venv', 'Scripts', 'python.exe');
  const venvPosix = path.join(rootDir, 'backend', '.venv', 'bin', 'python');
  if (fs.existsSync(venvWin)) return venvWin;
  if (fs.existsSync(venvPosix)) return venvPosix;
  return process.platform === 'win32' ? 'python' : 'python3';
}

async function ensureBackendRunning() {
  if (await checkBackendAlive()) {
    return true;
  }
  const rootDir = app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..');
  const backendDir = path.join(rootDir, 'backend');
  const pythonBin = findPythonExecutable();

  backendProc = spawn(
    pythonBin,
    ['-m', 'uvicorn', 'app.main:app', '--host', BACKEND_HOST, '--port', String(BACKEND_PORT)],
    {
      cwd: backendDir,
      windowsHide: true,
      stdio: 'ignore',
    }
  );

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 400));
    if (await checkBackendAlive()) {
      return true;
    }
  }
  return false;
}

function createTray() {
  const svgIcon = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="7" fill="#2563eb"/>
      <rect x="7" y="17" width="4" height="8" rx="1" fill="#ffffff"/>
      <rect x="14" y="11" width="4" height="14" rx="1" fill="#34d399"/>
      <rect x="21" y="7" width="4" height="18" rx="1" fill="#ffffff"/>
    </svg>`;
  const img = nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svgIcon).toString('base64')}`
  );
  tray = new Tray(img);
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
    backgroundColor: '#080d17',
    title: 'ERGOU QUANT · 二狗量化实验室 V1.0',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Load dark splash screen while backend initializes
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

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  createTray();
  await createWindow();
});

app.on('before-quit', () => {
  isQuitting = true;
  if (backendProc && !backendProc.killed) {
    backendProc.kill();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
