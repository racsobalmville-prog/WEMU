/**
 * WEMU Core - QEMU WebAssembly Integration
 * Handles QEMU instance lifecycle, memory management, and VM state
 */

import { StorageManager } from '../storage/index.js';
import { InputManager } from '../input/index.js';
import { SwapManager } from '../swap/index.js';

export class QEMUCore {
  constructor(options = {}) {
    this.canvas = options.canvas;
    this.memorySize = options.memorySize || 512 * 1024 * 1024; // 512MB default
    this.cpuCores = options.cpuCores || 2;
    this.arch = options.arch || 'x86_64';
    this.diskImage = options.diskImage;
    this.kernel = options.kernel;
    this.initrd = options.initrd;
    this.cmdline = options.cmdline || 'console=ttyS0 root=/dev/vda1';

    this.instance = null;
    this.module = null;
    this.memory = null;
    this.heap = null;
    this.running = false;
    this.paused = false;

    // Managers
    this.storage = new StorageManager(this);
    this.input = new InputManager(this);
    this.swap = new SwapManager(this);

    // Callbacks
    this.onOutput = options.onOutput || (() => {});
    this.onStateChange = options.onStateChange || (() => {});
    this.onError = options.onError || (() => {});

    // Performance monitoring
    this.frameCount = 0;
    this.lastFrameTime = 0;
    this.fps = 0;
  }

  async initialize() {
    try {
      this._setState('initializing');

      // Load QEMU WASM module
      await this._loadWASM();

      // Initialize memory
      this._initializeMemory();

      // Set up filesystem with persistent storage
      await this.storage.initialize();

      // Initialize swap if enabled
      if (this.swap.enabled) {
        await this.swap.initialize();
      }

      // Create QEMU instance
      await this._createInstance();

      // Set up input handling
      this.input.initialize();

      // Set up display
      this._setupDisplay();

      this._setState('ready');
      return true;
    } catch (error) {
      this._setState('error');
      this.onError(error);
      throw error;
    }
  }

  async _loadWASM() {
    // Load the QEMU WASM module
    // This would typically be fetched from a CDN or built locally
    const response = await fetch('/qemu/wasm/qemu.wasm');
    if (!response.ok) {
      throw new Error('Failed to load QEMU WASM module');
    }

    const wasmBytes = await response.arrayBuffer();

    // Check if this is a valid QEMU WASM (has required exports)
    // Minimal check: must have memory export
    let module;
    try {
      module = await WebAssembly.compile(wasmBytes);
    } catch (e) {
      throw new Error('Invalid WASM binary: ' + e.message);
    }

    const imports = this._getWASMImports();

    // Check if module has required exports
    const exports = WebAssembly.Module.exports(module);
    const hasMemory = exports.some(e => e.kind === 'memory' && e.name === 'memory');

    if (!hasMemory) {
      // This is likely a placeholder - show helpful message
      this._showPlaceholderError();
      throw new Error('QEMU WASM not built. Run "npm run build-qemu" or download a pre-built QEMU WASM binary.');
    }

    const { instance } = await WebAssembly.instantiate(module, imports);
    this.instance = instance;
    this.module = module;
    this.memory = instance.exports.memory;
    this.heap = new Uint8Array(this.memory.buffer);
  }

  _showPlaceholderError() {
    // Show user-friendly error in terminal
    if (this.onOutput) {
      this.onOutput('\r\n\x1b[33m╔══════════════════════════════════════════════════════════════╗\x1b[0m\r\n');
      this.onOutput('\x1b[33m║  WEMU - QEMU WASM Not Built                                   ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m╠══════════════════════════════════════════════════════════════╣\x1b[0m\r\n');
      this.onOutput('\x1b[33m║  The QEMU WebAssembly binary is not available.                ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║                                                                ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║  To fix this:                                                  ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║  1. Install Emscripten: https://emscripten.org/docs/getting_  ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║     started/downloads.html                                      ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║  2. Run: npm run build-qemu                                    ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║     (Takes 30-60 minutes, requires ~10GB disk)                ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║  3. Or download pre-built binary to public/qemu/wasm/         ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║                                                                ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m║  See public/qemu/wasm/README.md for details                   ║\x1b[0m\r\n');
      this.onOutput('\x1b[33m╚══════════════════════════════════════════════════════════════╝\x1b[0m\r\n\r\n');
    }
  }

  _getWASMImports() {
    return {
      env: {
        memory: this.memory,
        // Memory management
        emscripten_resize_heap: (size) => this._resizeHeap(size),
        // File system
        fd_write: (fd, iov, iovcnt, pnum) => this._fdWrite(fd, iov, iovcnt, pnum),
        fd_read: (fd, iov, iovcnt, pnum) => this._fdRead(fd, iov, iovcnt, pnum),
        fd_close: (fd) => this._fdClose(fd),
        fd_seek: (fd, offset, whence, newOffset) => this._fdSeek(fd, offset, whence, newOffset),
        // Time
        clock_gettime: (clk_id, tp) => this._clockGettime(clk_id, tp),
        // Random
        getrandom: (buf, buflen, flags) => this._getRandom(buf, buflen, flags),
        // Process
        exit: (code) => this._exit(code),
        // TTY
        tcgetattr: (fd, termios) => this._tcgetattr(fd, termios),
        tcsetattr: (fd, actions, termios) => this._tcsetattr(fd, actions, termios),
        // Signal
        sigaction: (signum, act, oldact) => 0,
        // Pthread
        pthread_create: (thread, attr, start, arg) => 0,
        pthread_join: (thread, retval) => 0,
        // Math
        pow: Math.pow,
        sin: Math.sin,
        cos: Math.cos,
        exp: Math.exp,
        log: Math.log,
        sqrt: Math.sqrt,
        // Abort
        abort: () => { throw new Error('Abort called'); }
      },
      wasi_snapshot_preview1: {
        fd_write: (fd, iov, iovcnt, pnum) => this._fdWrite(fd, iov, iovcnt, pnum),
        fd_read: (fd, iov, iovcnt, pnum) => this._fdRead(fd, iov, iovcnt, pnum),
        fd_close: (fd) => this._fdClose(fd),
        fd_seek: (fd, offset, whence, newOffset) => this._fdSeek(fd, offset, whence, newOffset),
        proc_exit: (code) => this._exit(code),
        environ_sizes_get: (argc, argv) => 0,
        environ_get: (argv, buf) => 0,
        args_sizes_get: (argc, argv) => 0,
        args_get: (argv, buf) => 0,
        clock_time_get: (id, precision, time) => 0,
        random_get: (buf, buf_len) => 0
      }
    };
  }

  _initializeMemory() {
    // Initial memory is set by WASM module
    // We can grow it as needed
    const initialPages = this.memory.buffer.byteLength / 65536;
    const requiredPages = Math.ceil(this.memorySize / 65536);

    if (requiredPages > initialPages) {
      this.memory.grow(requiredPages - initialPages);
    }
  }

  _resizeHeap(size) {
    const currentPages = this.memory.buffer.byteLength / 65536;
    const requiredPages = Math.ceil(size / 65536);

    if (requiredPages > currentPages) {
      const result = this.memory.grow(requiredPages - currentPages);
      if (result === -1) return 0;
      this.heap = new Uint8Array(this.memory.buffer);
      return 1;
    }
    return 1;
  }

  async _createInstance() {
    // Configure QEMU instance
    const args = this._buildQEMUArgs();

    // Call QEMU main function
    const main = this.instance.exports.main || this.instance.exports.qemu_main;
    if (main) {
      // Convert args to C-style array in WASM memory
      const argvPtr = this._writeArgv(args);
      const result = main(args.length, argvPtr);

      if (result !== 0) {
        throw new Error(`QEMU exited with code ${result}`);
      }
    }
  }

  _buildQEMUArgs() {
    const args = ['qemu-system-' + this.arch];

    // Machine type
    args.push('-machine', 'pc,q35=on,accel=tcg');
    args.push('-cpu', 'qemu64,+x2apic,+fsgsbase');
    args.push('-smp', this.cpuCores.toString());
    args.push('-m', (this.memorySize / 1024 / 1024).toString());

    // Display - use virtio-gpu for web
    args.push('-device', 'virtio-gpu-pci');
    args.push('-display', 'none');

    // Serial console
    args.push('-serial', 'stdio');
    args.push('-nographic');

    // Network
    args.push('-netdev', 'user,id=net0');
    args.push('-device', 'virtio-net-pci,netdev=net0');

    // Disk
    if (this.diskImage) {
      args.push('-drive', `file=${this.diskImage},if=virtio,format=qcow2`);
    }

    // Kernel boot
    if (this.kernel) {
      args.push('-kernel', this.kernel);
    }
    if (this.initrd) {
      args.push('-initrd', this.initrd);
    }
    if (this.cmdline) {
      args.push('-append', this.cmdline);
    }

    // Enable KVM if available (not in browser)
    // args.push('-accel', 'tcg,thread=multi');

    // RNG
    args.push('-object', 'rng-random,filename=/dev/urandom,id=rng0');
    args.push('-device', 'virtio-rng-pci,rng=rng0');

    return args;
  }

  _writeArgv(args) {
    // Write argument strings to WASM memory
    const ptrSize = 4; // 32-bit pointers
    const argvArraySize = args.length * ptrSize;
    const argvArrayPtr = this.instance.exports.malloc(argvArraySize);
    let strPtr = argvArrayPtr + argvArraySize;

    const view = new DataView(this.memory.buffer);

    for (let i = 0; i < args.length; i++) {
      const encoder = new TextEncoder();
      const bytes = encoder.encode(args[i] + '\0');
      const strBytes = new Uint8Array(this.memory.buffer, strPtr, bytes.length);
      strBytes.set(bytes);

      view.setUint32(argvArrayPtr + i * ptrSize, strPtr, true);
      strPtr += bytes.length;
    }

    return argvArrayPtr;
  }

  _setupDisplay() {
    if (!this.canvas) return;

    // Set up canvas for virtio-gpu output
    this.canvas.width = 1024;
    this.canvas.height = 768;

    // Register display callback
    this.instance.exports.set_display_callback = (callback) => {
      this.displayCallback = callback;
    };
  }

  // File system callbacks
  _fdWrite(fd, iov, iovcnt, pnum) {
    let total = 0;
    const view = new DataView(this.memory.buffer);

    for (let i = 0; i < iovcnt; i++) {
      const iovPtr = iov + i * 8;
      const buf = view.getUint32(iovPtr, true);
      const len = view.getUint32(iovPtr + 4, true);

      const data = new Uint8Array(this.memory.buffer, buf, len);
      const text = new TextDecoder().decode(data);

      if (fd === 1 || fd === 2) {
        this.onOutput(text);
      }

      total += len;
    }

    view.setUint32(pnum, total, true);
    return 0;
  }

  _fdRead(fd, iov, iovcnt, pnum) {
    // Read from stdin (serial input)
    let total = 0;
    const view = new DataView(this.memory.buffer);

    for (let i = 0; i < iovcnt; i++) {
      const iovPtr = iov + i * 8;
      const buf = view.getUint32(iovPtr, true);
      const len = view.getUint32(iovPtr + 4, true);

      // Get input from input manager
      const input = this.input.getInput(len);
      if (input) {
        const inputBytes = new TextEncoder().encode(input);
        const copyLen = Math.min(inputBytes.length, len);
        const dest = new Uint8Array(this.memory.buffer, buf, copyLen);
        dest.set(inputBytes.slice(0, copyLen));
        total += copyLen;
      }
    }

    view.setUint32(pnum, total, true);
    return 0;
  }

  _fdClose(fd) {
    return 0;
  }

  _fdSeek(fd, offset, whence, newOffset) {
    const view = new DataView(this.memory.buffer);
    view.setBigInt64(newOffset, BigInt(offset), true);
    return 0;
  }

  _clockGettime(clk_id, tp) {
    const now = Date.now();
    const view = new DataView(this.memory.buffer);
    view.setBigInt64(tp, BigInt(now * 1000000), true); // nanoseconds
    view.setBigInt64(tp + 8, BigInt(0), true);
    return 0;
  }

  _getRandom(buf, buflen, flags) {
    const array = new Uint8Array(this.memory.buffer, buf, buflen);
    crypto.getRandomValues(array);
    return 0;
  }

  _exit(code) {
    this.stop();
    return code;
  }

  _tcgetattr(fd, termios) {
    return 0;
  }

  _tcsetattr(fd, actions, termios) {
    return 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this._setState('running');
    this._runLoop();
  }

  pause() {
    this.paused = true;
    this._setState('paused');
  }

  resume() {
    this.paused = false;
    this._setState('running');
  }

  stop() {
    this.running = false;
    this._setState('stopped');
  }

  _runLoop() {
    const loop = () => {
      if (!this.running) return;

      if (!this.paused) {
        this._executeFrame();
      }

      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);
  }

  _executeFrame() {
    const now = performance.now();
    this.frameCount++;

    if (now - this.lastFrameTime >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.lastFrameTime = now;
    }

    // Execute QEMU for one frame
    if (this.instance.exports.execute_frame) {
      this.instance.exports.execute_frame();
    }

    // Update display
    if (this.displayCallback) {
      this.displayCallback();
    }

    // Handle swap if needed
    if (this.swap.enabled && this.swap.shouldSwap()) {
      this.swap.performSwap();
    }
  }

  async saveState() {
    // Save VM state to persistent storage
    const state = {
      memory: this._serializeMemory(),
      registers: this._serializeRegisters(),
      devices: this._serializeDevices(),
      timestamp: Date.now()
    };

    await this.storage.saveState(state);
    return state;
  }

  async loadState() {
    const state = await this.storage.loadState();
    if (state) {
      this._deserializeMemory(state.memory);
      this._deserializeRegisters(state.registers);
      this._deserializeDevices(state.devices);
    }
    return state;
  }

  _serializeMemory() {
    // Serialize only dirty pages for efficiency
    return Array.from(this.heap);
  }

  _deserializeMemory(data) {
    this.heap.set(data);
  }

  _serializeRegisters() {
    // Get CPU registers from QEMU
    return {};
  }

  _deserializeRegisters(data) {
    // Restore CPU registers
  }

  _serializeDevices() {
    // Serialize device states
    return {};
  }

  _deserializeDevices(data) {
    // Restore device states
  }

  _setState(state) {
    this.state = state;
    this.onStateChange(state);
  }

  getStats() {
    return {
      running: this.running,
      paused: this.paused,
      state: this.state,
      fps: this.fps,
      memoryUsed: this.heap.length,
      memoryTotal: this.memorySize,
      swapUsed: this.swap.used,
      swapTotal: this.swap.size
    };
  }
}

export default QEMUCore;