const { ipcMain } = require('electron');
const { historyStore } = require('../store/history');

let mainWindow = null;

const requireEntryId = (value) => {
  if (typeof value !== 'string' || value === '') {
    throw new Error('id must be a non-empty string');
  }
  return value;
};

// Pushed to the renderer after each append so an open History section refreshes.
const emitHistoryChanged = () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('main:history:changed');
};

const registerHistoryIpc = (window) => {
  mainWindow = window;

  ipcMain.handle('history:list', () => {
    return historyStore.listEntries();
  });

  ipcMain.handle('history:delete', (_event, params) => {
    const id = requireEntryId(params?.id);
    return { deleted: historyStore.deleteEntry(id) };
  });

  ipcMain.handle('history:clear', () => {
    return { cleared: historyStore.clearEntries() };
  });
};

module.exports = { registerHistoryIpc, emitHistoryChanged };
