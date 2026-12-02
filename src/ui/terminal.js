/**
 * WEMU Terminal UI
 * xterm.js based terminal for QEMU serial console
 */

import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { WebLinksAddon } from 'xterm-addon-web-links';
import 'xterm/css/xterm.css';

export class TerminalUI {
  constructor(options = {}) {
    this.container = options.container || document.getElementById('terminal-container');
    this.qemu = options.qemu;

    this.terminal = null;
    this.fitAddon = null;
    this.webLinksAddon = null;

    this.inputBuffer = '';
    this.history = [];
    this.historyIndex = -1;

    this._initialize();
  }

  _initialize() {
    // Create terminal
    this.terminal = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: '"JetBrains Mono", "Fira Code", "Consolas", monospace',
      theme: {
        background: '#1e1e1e',
        foreground: '#d4d4d4',
        cursor: '#ffffff',
        selection: '#264f78',
        black: '#1e1e1e',
        red: '#f44747',
        green: '#6a9955',
        yellow: '#dcdcaa',
        blue: '#569cd6',
        magenta: '#c586c0',
        cyan: '#9cdcfe',
        white: '#d4d4d4',
        brightBlack: '#858585',
        brightRed: '#f44747',
        brightGreen: '#6a9955',
        brightYellow: '#dcdcaa',
        brightBlue: '#569cd6',
        brightMagenta: '#c586c0',
        brightCyan: '#9cdcfe',
        brightWhite: '#ffffff'
      },
      convertEol: true,
      scrollback: 10000,
      allowProposedApi: true
    });

    // Load addons
    this.fitAddon = new FitAddon();
    this.terminal.loadAddon(this.fitAddon);

    this.webLinksAddon = new WebLinksAddon();
    this.terminal.loadAddon(this.webLinksAddon);

    // Open in container
    this.terminal.open(this.container);
    this.fitAddon.fit();

    // Handle input
    this.terminal.onData(this._onData.bind(this));

    // Handle resize
    window.addEventListener('resize', () => this.fitAddon.fit());

    // Focus management
    this.container.addEventListener('click', () => this.terminal.focus());
  }

  _onData(data) {
    // Send to QEMU
    if (this.qemu && this.qemu.input) {
      this.qemu.input.inputBuffer += data;
    }
  }

  write(data) {
    this.terminal.write(data);
  }

  writeln(data) {
    this.terminal.writeln(data);
  }

  clear() {
    this.terminal.clear();
  }

  reset() {
    this.terminal.reset();
  }

  focus() {
    this.terminal.focus();
  }

  blur() {
    this.terminal.blur();
  }

  dispose() {
    this.terminal.dispose();
  }

  // ANSI color helpers
  red(text) { return `\x1b[31m${text}\x1b[0m`; }
  green(text) { return `\x1b[32m${text}\x1b[0m`; }
  yellow(text) { return `\x1b[33m${text}\x1b[0m`; }
  blue(text) { return `\x1b[34m${text}\x1b[0m`; }
  magenta(text) { return `\x1b[35m${text}\x1b[0m`; }
  cyan(text) { return `\x1b[36m${text}\x1b[0m`; }
  white(text) { return `\x1b[37m${text}\x1b[0m`; }
  bold(text) { return `\x1b[1m${text}\x1b[0m`; }
  dim(text) { return `\x1b[2m${text}\x1b[0m`; }
}

export default TerminalUI;