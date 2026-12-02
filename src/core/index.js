/**
 * WEMU Core Entry Point
 * Main application initialization and coordination
 */

import { QEMUCore } from './qemu.js';

export { QEMUCore };

export async function createWEMU(options = {}) {
  const canvas = options.canvas || document.getElementById('wemu-canvas');
  if (!canvas) {
    throw new Error('Canvas element required');
  }

  const qemu = new QEMUCore({
    canvas,
    memorySize: options.memorySize || 512 * 1024 * 1024,
    cpuCores: options.cpuCores || 2,
    arch: options.arch || 'x86_64',
    diskImage: options.diskImage,
    kernel: options.kernel,
    initrd: options.initrd,
    cmdline: options.cmdline,
    onOutput: options.onOutput,
    onStateChange: options.onStateChange,
    onError: options.onError
  });

  await qemu.initialize();
  return qemu;
}

export default { createWEMU, QEMUCore };