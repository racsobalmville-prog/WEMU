/**
 * WEMU Main Application
 * Coordinates all components and provides the main UI
 */

import { createWEMU, QEMUCore } from '../core/index.js';
import { TerminalUI } from './terminal.js';
import { VirtualKeyboard } from './virtualKeyboard.js';

export class WEMUApp {
  constructor(options = {}) {
    this.options = {
      canvasId: 'wemu-canvas',
      terminalContainerId: 'terminal-container',
      keyboardContainerId: 'virtual-keyboard',
      toolbarId: 'wemu-toolbar',
      statusId: 'wemu-status',
      ...options
    };

    this.qemu = null;
    this.terminal = null;
    this.virtualKeyboard = null;
    this.toolbar = null;

    this.stats = {
      fps: 0,
      memoryUsed: 0,
      memoryTotal: 0,
      swapUsed: 0,
      swapTotal: 0
    };

    this.updateInterval = null;
  }

  async initialize() {
    this._createUI();
    this._bindEvents();

    // Show loading state
    this._setStatus('Initializing WEMU...', 'loading');

    try {
      // Create QEMU instance
      this.qemu = await createWEMU({
        canvas: document.getElementById(this.options.canvasId),
        memorySize: this.options.memorySize,
        cpuCores: this.options.cpuCores,
        arch: this.options.arch,
        diskImage: this.options.diskImage,
        kernel: this.options.kernel,
        initrd: this.options.initrd,
        cmdline: this.options.cmdline,
        onOutput: this._onQEMUOutput.bind(this),
        onStateChange: this._onStateChange.bind(this),
        onError: this._onError.bind(this)
      });

      // Initialize terminal
      this.terminal = new TerminalUI({
        container: document.getElementById(this.options.terminalContainerId),
        qemu: this.qemu
      });

      // Initialize virtual keyboard
      this.virtualKeyboard = new VirtualKeyboard({
        container: document.getElementById(this.options.keyboardContainerId),
        inputManager: this.qemu.input
      });

      // Set up keyboard toggle callback
      this.qemu.input.onVirtualKeyboardToggle = (visible) => {
        this._updateKeyboardButton(visible);
      };

      // Set up mouse lock callback
      this.qemu.input.onMouseLockChange = (locked) => {
        this._updateMouseLockButton(locked);
      };

      // Start stats update loop
      this._startStatsLoop();

      this._setStatus('Ready', 'ready');
      this._enableToolbar();

      // Auto-start if configured
      if (this.options.autoStart !== false) {
        this.start();
      }

      return this.qemu;
    } catch (error) {
      // Don't re-throw if it's the "QEMU not built" error - let app continue in demo mode
      if (error.message.includes('QEMU WASM not built')) {
        this._setStatus('Demo Mode: QEMU WASM not built', 'warning');
        this._initDemoMode();
        return null;
      }
      this._setStatus(`Error: ${error.message}`, 'error');
      throw error;
    }
  }

  _initDemoMode() {
    // Initialize terminal only (no QEMU)
    this.terminal = new TerminalUI({
      container: document.getElementById(this.options.terminalContainerId),
      qemu: null
    });

    // Initialize virtual keyboard
    this.virtualKeyboard = new VirtualKeyboard({
      container: document.getElementById(this.options.keyboardContainerId),
      inputManager: null
    });

    this._enableToolbar();
  }

  _createUI() {
    // Create toolbar
    this.toolbar = document.getElementById(this.options.toolbarId);
    if (this.toolbar) {
      this.toolbar.innerHTML = this._getToolbarHTML();
      this._bindToolbarEvents();
    }
  }

  _getToolbarHTML() {
    return `
      <div class="wemu-toolbar">
        <div class="toolbar-group">
          <button id="btn-start" class="toolbar-btn" title="Start VM (Ctrl+Enter)" disabled>
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>
            Start
          </button>
          <button id="btn-pause" class="toolbar-btn" title="Pause VM (Ctrl+P)" disabled>
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
            Pause
          </button>
          <button id="btn-stop" class="toolbar-btn" title="Stop VM (Ctrl+S)" disabled>
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M6 6h12v12H6z"/></svg>
            Stop
          </button>
          <button id="btn-reset" class="toolbar-btn" title="Reset VM">
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/></svg>
            Reset
          </button>
        </div>
        <div class="toolbar-group">
          <button id="btn-mouse-lock" class="toolbar-btn" title="Toggle Mouse Capture (Ctrl+Alt)">
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M10 17l5-5-5-5v10zm-2.83-8.83L14.83 5H13V3h6v6h-2v-3.17L7.17 11.17z"/></svg>
            Mouse
          </button>
          <button id="btn-keyboard" class="toolbar-btn" title="Toggle Virtual Keyboard (Ctrl+Shift+K)">
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm4 0h2v2h-2V8zm-8 4h2v2H7v-2zm4 0h2v2h-2v-2zm0 4h2v2h-2v-2zm4-4h2v2h-2v-2zm4 0h2v2h-2v-2z"/></svg>
            Keyboard
          </button>
          <button id="btn-fullscreen" class="toolbar-btn" title="Toggle Fullscreen (F11)">
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
            Fullscreen
          </button>
        </div>
        <div class="toolbar-group toolbar-spacer"></div>
        <div class="toolbar-group">
          <button id="btn-save-state" class="toolbar-btn" title="Save VM State">
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"/></svg>
            Save
          </button>
          <button id="btn-load-state" class="toolbar-btn" title="Load VM State">
            <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
            Load
          </button>
        </div>
        <div class="toolbar-group">
          <div id="wemu-stats" class="toolbar-stats">
            <span id="stat-fps">FPS: --</span>
            <span id="stat-memory">Mem: --</span>
            <span id="stat-swap">Swap: --</span>
          </div>
        </div>
      </div>
    `;
  }

  _bindToolbarEvents() {
    const buttons = {
      'btn-start': () => this.start(),
      'btn-pause': () => this.pause(),
      'btn-stop': () => this.stop(),
      'btn-reset': () => this.reset(),
      'btn-mouse-lock': () => this.toggleMouseLock(),
      'btn-keyboard': () => this.toggleKeyboard(),
      'btn-fullscreen': () => this.toggleFullscreen(),
      'btn-save-state': () => this.saveState(),
      'btn-load-state': () => this.loadState()
    };

    Object.entries(buttons).forEach(([id, handler]) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', handler);
    });
  }

  _bindEvents() {
    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Don't intercept if typing in input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        this.start();
      } else if (e.ctrlKey && e.key === 'p') {
        e.preventDefault();
        this.pause();
      } else if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        this.stop();
      } else if (e.ctrlKey && e.shiftKey && e.key === 'K') {
        e.preventDefault();
        this.toggleKeyboard();
      }
    });

    // Canvas click to focus
    const canvas = document.getElementById(this.options.canvasId);
    if (canvas) {
      canvas.addEventListener('click', () => canvas.focus());
    }
  }

  _onQEMUOutput(data) {
    if (this.terminal) {
      this.terminal.write(data);
    }
  }

  _onStateChange(state) {
    this._updateToolbarState(state);
    this._setStatus(this._getStateMessage(state), state);
  }

  _onError(error) {
    console.error('QEMU Error:', error);
    this._setStatus(`Error: ${error.message}`, 'error');
    this.terminal?.writeln(`\r\n\x1b[31mError: ${error.message}\x1b[0m\r\n`);
  }

  _getStateMessage(state) {
    const messages = {
      initializing: 'Initializing...',
      ready: 'Ready',
      running: 'Running',
      paused: 'Paused',
      stopped: 'Stopped',
      error: 'Error'
    };
    return messages[state] || state;
  }

  _updateToolbarState(state) {
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    const btnStop = document.getElementById('btn-stop');
    const btnReset = document.getElementById('btn-reset');

    // Demo mode - all VM control buttons disabled
    if (!this.qemu) {
      btnStart?.setAttribute('disabled', 'true');
      btnPause?.setAttribute('disabled', 'true');
      btnStop?.setAttribute('disabled', 'true');
      btnReset?.setAttribute('disabled', 'true');
      return;
    }

    if (state === 'running') {
      btnStart?.setAttribute('disabled', 'true');
      btnPause?.removeAttribute('disabled');
      btnStop?.removeAttribute('disabled');
      btnReset?.removeAttribute('disabled');
    } else if (state === 'paused') {
      btnStart?.removeAttribute('disabled');
      btnPause?.setAttribute('disabled', 'true');
      btnStop?.removeAttribute('disabled');
      btnReset?.removeAttribute('disabled');
    } else if (state === 'ready' || state === 'stopped') {
      btnStart?.removeAttribute('disabled');
      btnPause?.setAttribute('disabled', 'true');
      btnStop?.setAttribute('disabled', 'true');
      btnReset?.removeAttribute('disabled');
    } else {
      btnStart?.setAttribute('disabled', 'true');
      btnPause?.setAttribute('disabled', 'true');
      btnStop?.setAttribute('disabled', 'true');
      btnReset?.setAttribute('disabled', 'true');
    }
  }

  _enableToolbar() {
    document.querySelectorAll('.toolbar-btn').forEach(btn => {
      btn.removeAttribute('disabled');
    });
  }

  _setStatus(message, type = 'info') {
    const statusEl = document.getElementById(this.options.statusId);
    if (statusEl) {
      statusEl.textContent = message;
      statusEl.className = `wemu-status ${type}`;
    }
  }

  _updateKeyboardButton(visible) {
    const btn = document.getElementById('btn-keyboard');
    if (btn) {
      btn.classList.toggle('active', visible);
      btn.setAttribute('aria-pressed', visible);
    }
  }

  _updateMouseLockButton(locked) {
    const btn = document.getElementById('btn-mouse-lock');
    if (btn) {
      btn.classList.toggle('active', locked);
      btn.setAttribute('aria-pressed', locked);
    }
  }

  _startStatsLoop() {
    this.updateInterval = setInterval(() => this._updateStats(), 1000);
  }

  _updateStats() {
    if (!this.qemu) return;

    const stats = this.qemu.getStats();
    this.stats = stats;

    document.getElementById('stat-fps').textContent = `FPS: ${stats.fps}`;
    document.getElementById('stat-memory').textContent =
      `Mem: ${(stats.memoryUsed / 1024 / 1024).toFixed(0)}MB / ${(stats.memoryTotal / 1024 / 1024).toFixed(0)}MB`;
    document.getElementById('stat-swap').textContent =
      `Swap: ${(stats.swapUsed / 1024 / 1024).toFixed(0)}MB / ${(stats.swapTotal / 1024 / 1024).toFixed(0)}MB`;
  }

  // Public API
  start() {
    if (this.qemu && this.qemu.state !== 'running') {
      this.qemu.start();
    }
  }

  pause() {
    if (this.qemu && this.qemu.state === 'running') {
      this.qemu.pause();
    }
  }

  stop() {
    if (this.qemu) {
      this.qemu.stop();
    }
  }

  reset() {
    if (this.qemu) {
      this.stop();
      setTimeout(() => this.start(), 500);
    }
  }

  toggleMouseLock() {
    if (this.qemu?.input) {
      if (this.qemu.input.mouse.locked) {
        this.qemu.input.releaseMouseLock();
      } else {
        this.qemu.input.requestMouseLock();
      }
    }
  }

  toggleKeyboard() {
    if (this.virtualKeyboard) {
      this.virtualKeyboard.toggle();
    }
  }

  toggleFullscreen() {
    const canvas = document.getElementById(this.options.canvasId);
    if (!document.fullscreenElement) {
      canvas?.requestFullscreen().catch(console.error);
    } else {
      document.exitFullscreen();
    }
  }

  async saveState() {
    if (this.qemu) {
      this._setStatus('Saving state...', 'loading');
      try {
        await this.qemu.saveState();
        this._setStatus('State saved', 'ready');
      } catch (error) {
        this._setStatus(`Save failed: ${error.message}`, 'error');
      }
    }
  }

  async loadState() {
    if (this.qemu) {
      this._setStatus('Loading state...', 'loading');
      try {
        await this.qemu.loadState();
        this._setStatus('State loaded', 'ready');
      } catch (error) {
        this._setStatus(`Load failed: ${error.message}`, 'error');
      }
    }
  }

  getStats() {
    return this.stats;
  }

  destroy() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    this.qemu?.stop();
    this.terminal?.dispose();
  }
}

export default WEMUApp;