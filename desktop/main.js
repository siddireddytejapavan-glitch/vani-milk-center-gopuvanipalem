const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('path');

// Connects directly to the deployed HTTPS web application; zero secrets embedded.
const APP_URL =
  process.env.VANI_ADMIN_URL ||
  'https://vani-milk-center-gopuvanipalem.vercel.app/admin';

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 640,
    title: 'Vani Milk Center — Shop Counter & Admin',
    backgroundColor: '#FFF8E7',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadURL(APP_URL);

  // Open external WhatsApp / Google Maps links in the OS default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://wa.me/') || url.startsWith('https://maps.google') || url.startsWith('tel:')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  const menu = Menu.buildFromTemplate([
    {
      label: 'Shop Counter',
      submenu: [
        {
          label: 'Admin Dashboard',
          click: () => win.loadURL(APP_URL),
        },
        {
          label: 'Customer Storefront',
          click: () => win.loadURL(APP_URL.replace(/\/admin.*$/, '/')),
        },
        {
          label: 'Print Current View / Receipt',
          accelerator: 'CmdOrCtrl+P',
          click: () => win.webContents.print({ silent: false, printBackground: true }),
        },
        {
          label: 'Check & Apply App Update',
          click: async () => {
            await win.webContents.session.clearCache();
            win.webContents.reloadIgnoringCache();
          },
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'quit' },
      ],
    },
    {
      label: 'View',
      submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

ipcMain.handle('print-receipt', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    win.webContents.print({ silent: false, printBackground: true });
    return true;
  }
  return false;
});

ipcMain.handle('clear-cache-and-reload', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    await win.webContents.session.clearCache();
    win.webContents.reloadIgnoringCache();
    return true;
  }
  return false;
});

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
