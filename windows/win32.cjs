'use strict';

const path = require('node:path');
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
const DWMWA_EXTENDED_FRAME_BOUNDS = 9;
const DWMWA_CLOAKED = 14;

function windowLocator() {
  if (process.platform !== 'win32') return () => null;
  try {
    const koffi = require('koffi');
    const system = path.win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
    const user = koffi.load(path.win32.join(system, 'user32.dll'));
    const kernel = koffi.load(path.win32.join(system, 'kernel32.dll'));
    const dwm = koffi.load(path.win32.join(system, 'dwmapi.dll'));
    const rect = koffi.struct('CrewRect', { left: 'int32_t', top: 'int32_t', right: 'int32_t', bottom: 'int32_t' });
    const callback = koffi.proto('int __stdcall CrewEnumWindow(void *hwnd, intptr_t param)');
    const enumerate = user.func('EnumWindows', 'int', [koffi.pointer(callback), 'intptr_t']);
    const visible = user.func('int __stdcall IsWindowVisible(void *hwnd)');
    const minimized = user.func('int __stdcall IsIconic(void *hwnd)');
    const windowPid = user.func('uint32_t __stdcall GetWindowThreadProcessId(void *hwnd, _Out_ uint32_t *pid)');
    const bounds = dwm.func('int32_t __stdcall DwmGetWindowAttribute(void *hwnd, uint32_t attribute, _Out_ CrewRect *result, uint32_t length)');
    const cloak = dwm.func('DwmGetWindowAttribute', 'int32_t',
      ['void *', 'uint32_t', koffi.out(koffi.pointer('uint32_t')), 'uint32_t']);
    const open = kernel.func('void *__stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)');
    const close = kernel.func('int __stdcall CloseHandle(void *handle)');
    const query = kernel.func('int __stdcall QueryFullProcessImageNameW(void *handle, uint32_t flags, void *filename, _Inout_ uint32_t *length)');
    const images = new Map();

    function isCodex(pid) {
      const now = Date.now();
      const cached = images.get(pid);
      if (cached?.expires > now) return cached.matches;
      const handle = open(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
      if (!handle) return false;
      let matches = false;
      try {
        const length = [1024];
        const filename = Buffer.alloc(length[0] * 2);
        if (query(handle, 0, filename, length)) {
          const image = filename.toString('utf16le', 0, length[0] * 2).toLowerCase();
          const name = path.win32.basename(image);
          matches = name === 'codex.exe' || name === 'openai.codex.exe' ||
            (name === 'chatgpt.exe' && image.split('\\').some((part) => part.startsWith('openai.codex_')));
        }
      } finally {
        close(handle);
      }
      if (images.size >= 256) images.clear();
      images.set(pid, { matches, expires: now + 5000 });
      return matches;
    }

    return () => {
      let result = null;
      let count = 0;
      enumerate((hwnd) => {
        if (++count > 512) return 0;
        if (!visible(hwnd) || minimized(hwnd)) return 1;
        const pid = [0];
        if (!windowPid(hwnd, pid) || pid[0] === process.pid || !isCodex(pid[0])) return 1;
        const cloaked = [0];
        if (cloak(hwnd, DWMWA_CLOAKED, cloaked, 4) === 0 && cloaked[0]) return 1;
        const output = {};
        if (bounds(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, output, koffi.sizeof(rect)) !== 0) return 1;
        const { left, top, right, bottom } = output;
        const width = right - left;
        const height = bottom - top;
        if (width < 330 || height < 260) return 1;
        result = { x: left, y: top, width, height };
        return 0;
      }, 0);
      return result;
    };
  } catch {
    // Stay usable if native geometry is unavailable.
    return () => null;
  }
}

module.exports = { windowLocator };
