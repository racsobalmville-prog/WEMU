# WEMU

**WEMU** (Web EMUlator) - Run QEMU virtual machines directly in your browser with persistent storage, mobile touch support, and swap memory.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![WebAssembly](https://img.shields.io/badge/WebAssembly-QEMU%208.2-orange.svg)](https://webassembly.org/)

## ✨ Features

- 🖥️ **Full QEMU in Browser** - Run x86_64 VMs using QEMU compiled to WebAssembly
- 💾 **Persistent Storage** - VM state, disk images, and swap persist across sessions via IndexedDB/OPFS
- 📱 **Mobile Touch Support** - Virtual keyboard, touch gestures (pinch zoom, drag, multi-touch), gamepad support
- 🔄 **Swap Memory** - Extend VM memory beyond browser limits with virtual swap files
- 🖱️ **Mouse Integration** - Pointer lock for seamless mouse capture, touch-to-mouse emulation
- 📺 **Serial Console** - xterm.js powered terminal with ANSI color support
- 🌐 **PWA Ready** - Install as a Progressive Web App for offline use
- ⌨️ **Keyboard Shortcuts** - Full keyboard support with modifier keys
- 🔧 **State Management** - Save/load VM snapshots instantly

## 🚀 Quick Start

### Online Demo
Visit the live demo: **[wemu.example.com](https://wemu.example.com)** (replace with your deployment URL)

### Local Development

```bash
# Clone the repository
git clone https://github.com/Oscalina/WEMU.git
cd WEMU

# Install dependencies
npm install

# Fetch or build QEMU WASM (see Building QEMU below)
npm run fetch-qemu

# Start development server
npm run dev
```

Open http://localhost:8080 in your browser.

### URL Parameters

Configure the VM via URL query parameters:

| Parameter | Description | Default |
|-----------|-------------|---------|
| `mem` | Memory in bytes | `536870912` (512MB) |
| `cpu` | CPU cores | `2` |
| `arch` | Architecture | `x86_64` |
| `disk` | Disk image URL | - |
| `kernel` | Kernel URL | - |
| `initrd` | Initrd URL | - |
| `cmdline` | Kernel command line | `console=ttyS0 root=/dev/vda1` |
| `autostart` | Auto-start VM | `true` |

Example: `/?mem=1073741824&cpu=4&disk=/images/ubuntu.qcow2`

## 🏗️ Building QEMU for WebAssembly

### Prerequisites

- [Emscripten SDK](https://emscripten.org/docs/getting_started/downloads.html) (emsdk)
- Git
- Python 3.8+
- ~10GB disk space for build

### Automated Build

```bash
# Build QEMU with Emscripten (takes 30-60 minutes)
npm run build-qemu
```

This script:
1. Clones QEMU v8.2.0
2. Configures for WebAssembly (x86_64-softmmu, TCG only)
3. Builds with emmake
4. Copies artifacts to `public/qemu/wasm/`

### Manual Build

```bash
# Clone QEMU
git clone https://gitlab.com/qemu-project/qemu.git
cd qemu
git checkout v8.2.0

# Configure for WebAssembly
emconfigure ./configure \
  --target-list=x86_64-softmmu \
  --enable-tcg \
  --disable-kvm \
  --disable-xen \
  --disable-vnc \
  --disable-sdl \
  --disable-gtk \
  --disable-curses \
  --disable-vte \
  --disable-cocoa \
  --disable-spice \
  --disable-libssh \
  --disable-libnfs \
  --disable-lzo \
  --disable-snappy \
  --disable-bzip2 \
  --disable-zstd \
  --disable-lzma \
  --disable-cap-ng \
  --disable-attr \
  --disable-tpm \
  --disable-gnutls \
  --disable-nettle \
  --disable-gcrypt \
  --disable-auth-pam \
  --disable-sasl \
  --disable-usb-redir \
  --disable-vhost-user \
  --disable-vhost-net \
  --disable-vhost-scsi \
  --disable-vhost-vsock \
  --disable-vhost-kernel \
  --disable-slirp \
  --disable-bpf \
  --disable-linux-aio \
  --disable-linux-io-uring \
  --disable-seccomp \
  --disable-glusterfs \
  --disable-rbd \
  --disable-libiscsi \
  --disable-smartcard \
  --disable-usb \
  --disable-virtfs \
  --disable-xfsctl \
  --disable-vde \
  --disable-netmap \
  --disable-af-vsock \
  --disable-vhost-user-fs \
  --disable-vhost-user-gpu \
  --disable-opengl \
  --disable-virglrenderer \
  --disable-gbm \
  --disable-egl \
  --disable-gles

# Build
emmake make -j$(nproc)

# Copy output
cp x86_64-softmmu/qemu-system-x86_64.wasm ../public/qemu/wasm/qemu.wasm
cp x86_64-softmmu/qemu-system-x86_64.js ../public/qemu/wasm/qemu.js
```

## 📁 Project Structure

```
WEMU/
├── public/                 # Static assets
│   ├── qemu/wasm/          # QEMU WASM binaries (generated)
│   ├── favicon.svg
│   └── manifest.json       # PWA manifest
├── src/
│   ├── core/               # QEMU core integration
│   │   ├── index.js        # Main entry point
│   │   └── qemu.js         # QEMU WASM wrapper
│   ├── storage/            # Persistent storage (IndexedDB/OPFS)
│   │   └── index.js
│   ├── input/              # Input handling (keyboard, mouse, touch)
│   │   └── index.js
│   ├── swap/               # Swap memory management
│   │   └── index.js
│   ├── ui/                 # UI components
│   │   ├── app.js          # Main application coordinator
│   │   ├── terminal.js     # xterm.js terminal
│   │   └── virtualKeyboard.js # Mobile virtual keyboard
│   ├── styles/
│   │   └── main.css        # All styles
│   └── main.js             # Application bootstrap
├── scripts/
│   ├── fetch-qemu.js       # Download pre-built QEMU WASM
│   └── build-qemu.js       # Build QEMU from source
├── index.html              # Main HTML
├── package.json
├── vite.config.js
└── README.md
```

## 🎮 Usage

### Desktop Controls

| Action | Shortcut |
|--------|----------|
| Start VM | `Ctrl+Enter` |
| Pause VM | `Ctrl+P` |
| Stop VM | `Ctrl+S` |
| Release Mouse | `Ctrl+Alt` |
| Toggle Keyboard | `Ctrl+Shift+K` |
| Fullscreen | `F11` |
| Send Ctrl+Alt+Del | Toolbar button |

### Mobile Controls

- **Tap** - Left click
- **Double Tap** - Right click
- **Two-finger Drag** - Scroll
- **Pinch** - Zoom
- **Three-finger Tap** - Middle click
- **Virtual Keyboard** - Toolbar button or `Ctrl+Shift+K`

### Toolbar Buttons

- **▶ Start** - Boot the VM
- **⏸ Pause** - Pause VM execution
- **⏹ Stop** - Power off VM
- **⟳ Reset** - Reboot VM
- **🖱 Mouse** - Toggle pointer lock
- **⌨️ Keyboard** - Show/hide virtual keyboard
- **⛶ Fullscreen** - Enter/exit fullscreen
- **💾 Save** - Save VM state to storage
- **📂 Load** - Load VM state from storage

## 💾 Persistent Storage

WEMU uses two storage backends:

### Origin Private File System (OPFS) - Preferred
- Available in Chrome 86+, Firefox 109+, Safari 15.2+
- Better performance for large files
- True file system API with streams
- Automatic persistence

### IndexedDB - Fallback
- Universal browser support
- Used when OPFS unavailable
- Slightly slower for large files

Data stored:
- **VM States** - Complete memory + device snapshots
- **Disk Images** - QCOW2/RAW disk files
- **Swap Files** - Virtual memory swap space
- **Configuration** - User preferences

### Storage Management

```javascript
// Access storage from browser console
const storage = wemu.qemu.storage;

// Check usage
const estimate = await storage.getStorageEstimate();
console.log(`Used: ${estimate.usage / 1024 / 1024}MB / ${estimate.quota / 1024 / 1024}MB`);

// Request persistence
await storage.requestPersistence();

// List saved states
const states = await storage.listStates();
```

## 🔄 Swap Memory

WEMU implements virtual swap to extend VM memory beyond browser limits:

- **Default Size**: 256MB (configurable)
- **Page Size**: 4KB
- **Auto-swapping**: Triggers at 80% memory pressure
- **Aggressive Swapping**: At 95% memory pressure
- **Persistent**: Swap file survives browser restarts

Configure swap size:
```javascript
wemu.qemu.swap.setSize(512 * 1024 * 1024); // 512MB
```

## 🌐 Networking

Current implementation uses QEMU's user-mode networking (SLIRP):
- **NAT** - VM gets 10.0.2.15, host is 10.0.2.2
- **Port Forwarding** - Not yet exposed in UI
- **DNS** - 10.0.2.3

Future: WebRTC-based networking for peer-to-peer VM communication.

## 📱 Progressive Web App

WEMU is installable as a PWA:

1. Open in Chrome/Edge/Firefox/Safari
2. Click "Install" in address bar or menu
3. Runs offline (after initial load)
4. Fullscreen standalone experience

### Service Worker

The app caches:
- Static assets (HTML, CSS, JS)
- QEMU WASM binary (large, cached separately)
- User disk images (optional)

## 🔧 Configuration

### Environment Variables

Create `.env.local` for local overrides:

```env
VITE_QEMU_WASM_URL=/qemu/wasm/qemu.wasm
VITE_DEFAULT_MEMORY=536870912
VITE_DEFAULT_CPUS=2
```

### Runtime Configuration

```javascript
const wemu = new WEMUApp({
  memorySize: 1024 * 1024 * 1024, // 1GB
  cpuCores: 4,
  arch: 'x86_64',
  diskImage: '/images/disk.qcow2',
  kernel: '/images/vmlinuz',
  initrd: '/images/initrd.img',
  cmdline: 'console=ttyS0 root=/dev/vda1',
  autoStart: true
});
```

## 🐛 Troubleshooting

### WASM Not Loading

**Error**: `Failed to load QEMU WASM module`

**Solutions**:
1. Ensure COOP/COEP headers are set (see `vite.config.js`)
2. Check browser console for CORS errors
3. Verify `public/qemu/wasm/qemu.wasm` exists
4. Try `npm run build-qemu` to build locally

### Out of Memory

**Error**: `WebAssembly.Memory` allocation failed

**Solutions**:
1. Reduce VM memory (`?mem=268435456` for 256MB)
2. Enable swap (enabled by default)
3. Close other browser tabs
4. Use 64-bit browser

### Poor Performance

**Tips**:
- Use Chromium-based browsers (best WASM performance)
- Enable hardware acceleration in browser settings
- Reduce VM memory/CPU if host is constrained
- Use OPFS storage (Chrome/Edge/Firefox)

### Mobile Issues

- **Keyboard not showing**: Tap input field in terminal first
- **Touch not working**: Ensure `touch-action: none` on canvas
- **Scrolling issues**: Use two-finger drag in terminal

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests: `npm test`
5. Submit a Pull Request

### Development Guidelines

- TypeScript preferred (JSDoc for JS files)
- Follow existing code style
- Add tests for new features
- Update documentation

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- **QEMU Team** - The amazing emulator this project wraps
- **Emscripten** - Making C/C++ run in browsers
- **xterm.js** - Terminal emulator for the web
- **Fabrice Bellard** - JSLinux pioneer
- **idb** - IndexedDB wrapper
- **Oscalina** - Project author

## 🔗 Links

- [QEMU Documentation](https://www.qemu.org/docs/master/)
- [Emscripten Documentation](https://emscripten.org/docs/)
- [WebAssembly Specification](https://webassembly.github.io/spec/core/)
- [OPFS Specification](https://wicg.github.io/file-system-access/)
- [xterm.js](https://xtermjs.org/)

---

**Made with ❤️ by Oscalina**

*WEMU - Because virtualization shouldn't require native code.*