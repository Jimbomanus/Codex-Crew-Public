'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('crewHost', {
  postMessage(message) { ipcRenderer.send('crew:op', message); },
});
