/**
 * WEMU - Main Entry Point
 * QEMU in the Browser with Persistent Storage, Mobile Touch Support, and Swap
 */

import { WEMUApp } from './ui/app.js';
import './styles/main.css';

// Global app instance
let wemuApp = null;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', async () => {
  // Get configuration from URL params or defaults
  const params = new URLSearchParams(window.location.search);
  const config = {
    memorySize: parseInt(params.get('mem')) || 512 * 1024 * 1024,
    cpuCores: parseInt(params.get('cpu')) || 2,
    arch: params.get('arch') || 'x86_64',
    diskImage: params.get('disk') || null,
    kernel: params.get('kernel') || null,
    initrd: params.get('initrd') || null,
    cmdline: params.get('cmdline') || 'console=ttyS0 root=/dev/vda1',
    autoStart: params.get('autostart') !== 'false'
  };

  try {
    wemuApp = new WEMUApp(config);
    await wemuApp.initialize();

    // Expose globally for debugging
    window.wemu = wemuApp;
    window.wemuApp = wemuApp;

    console.log('WEMU initialized successfully');
  } catch (error) {
    console.error('Failed to initialize WEMU:', error);
    document.getElementById('wemu-status').textContent = `Failed to initialize: ${error.message}`;
    document.getElementById('wemu-status').className = 'wemu-status error';
  }
});

// Handle page unload
window.addEventListener('beforeunload', () => {
  if (wemuApp) {
    wemuApp.destroy();
  }
});

// Handle visibility change to pause/resume
document.addEventListener('visibilitychange', () => {
  if (wemuApp?.qemu) {
    if (document.hidden) {
      wemuApp.pause();
    } else if (wemuApp.qemu.state === 'paused') {
      // Don't auto-resume, let user decide
    }
  }
});

export { WEMUApp };