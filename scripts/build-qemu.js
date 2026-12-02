#!/usr/bin/env node
/**
 * Build QEMU for WebAssembly
 * Automates the Emscripten build process for QEMU
 */

import { execSync } from 'child_process';
import { mkdir, writeFile, rm, cp } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = join(fileURLToPath(import.meta.url), '..');

const QEMU_VERSION = '8.2.0';
const QEMU_REPO = 'https://gitlab.com/qemu-project/qemu.git';
const BUILD_DIR = join(__dirname, '..', 'build', 'qemu');
const OUTPUT_DIR = join(__dirname, '..', 'public', 'qemu', 'wasm');

async function buildQEMU() {
  console.log('Building QEMU for WebAssembly...');
  console.log(`Version: ${QEMU_VERSION}`);
  console.log(`Build directory: ${BUILD_DIR}`);
  console.log(`Output directory: ${OUTPUT_DIR}`);

  try {
    // Clean and create directories
    await rm(BUILD_DIR, { recursive: true, force: true });
    await mkdir(BUILD_DIR, { recursive: true });
    await mkdir(OUTPUT_DIR, { recursive: true });

    // Clone QEMU
    console.log('\\nCloning QEMU repository...');
    execSync(`git clone --depth 1 --branch v${QEMU_VERSION} ${QEMU_REPO} ${BUILD_DIR}`, {
      stdio: 'inherit'
    });

    // Check for Emscripten
    console.log('\\nChecking Emscripten...');
    try {
      execSync('emcc --version', { stdio: 'pipe' });
    } catch {
      console.error('Emscripten not found. Please install emsdk:');
      console.error('  git clone https://github.com/emscripten-core/emsdk.git');
      console.error('  cd emsdk && ./emsdk install latest && ./emsdk activate latest');
      console.error('  source ./emsdk_env.sh');
      process.exit(1);
    }

    // Configure
    console.log('\\nConfiguring QEMU for WebAssembly...');
    const configureArgs = [
      '--target-list=x86_64-softmmu',
      '--enable-tcg',
      '--disable-kvm',
      '--disable-xen',
      '--disable-vnc',
      '--disable-sdl',
      '--disable-gtk',
      '--disable-curses',
      '--disable-vte',
      '--disable-cocoa',
      '--disable-spice',
      '--disable-libssh',
      '--disable-libnfs',
      '--disable-lzo',
      '--disable-snappy',
      '--disable-bzip2',
      '--disable-zstd',
      '--disable-lzma',
      '--disable-cap-ng',
      '--disable-attr',
      '--disable-tpm',
      '--disable-gnutls',
      '--disable-nettle',
      '--disable-gcrypt',
      '--disable-auth-pam',
      '--disable-sasl',
      '--disable-usb-redir',
      '--disable-vhost-user',
      '--disable-vhost-net',
      '--disable-vhost-scsi',
      '--disable-vhost-vsock',
      '--disable-vhost-kernel',
      '--disable-slirp',
      '--disable-bpf',
      '--disable-linux-aio',
      '--disable-linux-io-uring',
      '--disable-seccomp',
      '--disable-glusterfs',
      '--disable-rbd',
      '--disable-libiscsi',
      '--disable-smartcard',
      '--disable-usb',
      '--disable-virtfs',
      '--disable-xfsctl',
      '--disable-vde',
      '--disable-netmap',
      '--disable-af-vsock',
      '--disable-vhost-user-fs',
      '--disable-vhost-user-gpu',
      '--disable-opengl',
      '--disable-virglrenderer',
      '--disable-gbm',
      '--disable-egl',
      '--disable-gles',
      '--disable-gtk',
      '--disable-sdl',
      '--disable-curses',
      '--disable-vte',
      '--disable-cocoa',
      '--disable-spice',
      '--disable-virglrenderer'
    ].join(' ');

    execSync(`emconfigure ./configure ${configureArgs}`, {
      cwd: BUILD_DIR,
      stdio: 'inherit',
      env: { ...process.env, CC: 'emcc', CXX: 'em++', AR: 'emar', RANLIB: 'emranlib' }
    });

    // Build
    console.log('\\nBuilding QEMU (this may take a while)...');
    const cpuCount = require('os').cpus().length;
    execSync(`emmake make -j${cpuCount}`, {
      cwd: BUILD_DIR,
      stdio: 'inherit',
      env: { ...process.env, CC: 'emcc', CXX: 'em++', AR: 'emar', RANLIB: 'emranlib' }
    });

    // Copy output
    console.log('\\nCopying build artifacts...');
    const wasmFile = join(BUILD_DIR, 'x86_64-softmmu', 'qemu-system-x86_64.wasm');
    const jsFile = join(BUILD_DIR, 'x86_64-softmmu', 'qemu-system-x86_64.js');
    const dataFile = join(BUILD_DIR, 'x86_64-softmmu', 'qemu-system-x86_64.data');

    await cp(wasmFile, join(OUTPUT_DIR, 'qemu.wasm'));
    await cp(jsFile, join(OUTPUT_DIR, 'qemu.js'));

    try {
      await cp(dataFile, join(OUTPUT_DIR, 'qemu.data'));
    } catch {
      console.log('No data file generated (expected for minimal builds)');
    }

    // Generate source map if available
    const mapFile = wasmFile + '.map';
    try {
      await cp(mapFile, join(OUTPUT_DIR, 'qemu.wasm.map'));
    } catch {
      // Source map not generated
    }

    // Get file sizes
    const { stat } = await import('fs/promises');
    const wasmStat = await stat(join(OUTPUT_DIR, 'qemu.wasm'));
    console.log(`\\nBuild complete!`);
    console.log(`WASM size: ${(wasmStat.size / 1024 / 1024).toFixed(2)} MB`);
    console.log(`Output: ${OUTPUT_DIR}`);

    // Create version file
    await writeFile(join(OUTPUT_DIR, 'version.json'), JSON.stringify({
      version: QEMU_VERSION,
      buildDate: new Date().toISOString(),
      target: 'x86_64-softmmu',
      features: ['tcg', 'virtio-gpu', 'virtio-net', 'virtio-blk']
    }, null, 2));

  } catch (error) {
    console.error('Build failed:', error.message);
    process.exit(1);
  }
}

buildQEMU();