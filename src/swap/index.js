/**
 * WEMU Swap Manager
 * Handles swap file support for QEMU in the browser
 * Uses IndexedDB/OPFS for persistent swap storage
 */

export class SwapManager {
  constructor(qemuCore) {
    this.qemu = qemuCore;
    this.storage = qemuCore.storage;

    // Swap configuration
    this.enabled = true;
    this.size = 256 * 1024 * 1024; // 256MB default swap
    this.pageSize = 4096; // 4KB pages
    this.maxPages = Math.floor(this.size / this.pageSize);

    // Swap state
    this.swapFile = null;
    this.pageTable = new Map(); // guest_phys_addr -> swap_offset
    this.dirtyPages = new Set();
    this.used = 0;
    this.swapOutCount = 0;
    this.swapInCount = 0;

    // Performance
    this.lastSwapCheck = 0;
    this.swapCheckInterval = 1000; // Check every second
    this.pressureThreshold = 0.8; // Start swapping at 80% memory usage
    this.criticalThreshold = 0.95; // Aggressive swapping at 95%
  }

  async initialize() {
    if (!this.enabled) return;

    try {
      // Try to load existing swap file
      this.swapFile = await this.storage.loadSwapFile('default');

      if (!this.swapFile) {
        // Create new swap file
        this.swapFile = new ArrayBuffer(this.size);
        await this.storage.saveSwapFile(this.swapFile, 'default');
      }

      // Initialize page table from swap file header
      await this._loadPageTable();

      console.log(`Swap initialized: ${this.size / 1024 / 1024}MB`);
    } catch (error) {
      console.error('Swap initialization failed:', error);
      this.enabled = false;
    }
  }

  async _loadPageTable() {
    if (!this.swapFile || this.swapFile.byteLength < 4096) return;

    // Read page table from first page of swap file
    const header = new DataView(this.swapFile, 0, 4096);
    const entryCount = header.getUint32(0, true);

    for (let i = 0; i < entryCount; i++) {
      const offset = 4 + i * 12;
      const guestAddr = header.getBigUint64(offset, true);
      const swapOffset = header.getUint32(offset + 8, true);
      this.pageTable.set(Number(guestAddr), swapOffset);
    }

    this.used = this.pageTable.size * this.pageSize;
  }

  async _savePageTable() {
    if (!this.swapFile) return;

    const header = new DataView(this.swapFile, 0, 4096);
    header.setUint32(0, this.pageTable.size, true);

    let i = 0;
    for (const [guestAddr, swapOffset] of this.pageTable) {
      const offset = 4 + i * 12;
      header.setBigUint64(offset, BigInt(guestAddr), true);
      header.setUint32(offset + 8, swapOffset, true);
      i++;
    }

    // Persist to storage
    await this.storage.saveSwapFile(this.swapFile, 'default');
  }

  shouldSwap() {
    if (!this.enabled) return false;

    const now = Date.now();
    if (now - this.lastSwapCheck < this.swapCheckInterval) return false;
    this.lastSwapCheck = now;

    const stats = this.qemu.getStats();
    const memoryUsage = stats.memoryUsed / stats.memoryTotal;

    return memoryUsage > this.pressureThreshold;
  }

  async performSwap() {
    if (!this.enabled || !this.qemu.memory) return;

    const stats = this.qemu.getStats();
    const memoryUsage = stats.memoryUsed / stats.memoryTotal;

    // Determine how many pages to swap
    let pagesToSwap = 0;

    if (memoryUsage > this.criticalThreshold) {
      // Critical - swap aggressively
      pagesToSwap = Math.floor(this.maxPages * 0.1);
    } else if (memoryUsage > this.pressureThreshold) {
      // Normal pressure - swap moderately
      pagesToSwap = Math.floor(this.maxPages * 0.02);
    }

    if (pagesToSwap === 0) return;

    // Find dirty pages to swap out
    const swapped = await this._swapOutPages(pagesToSwap);

    if (swapped > 0) {
      await this._savePageTable();
      console.log(`Swapped out ${swapped} pages (${this.used / 1024 / 1024}MB used)`);
    }
  }

  async _swapOutPages(count) {
    let swapped = 0;
    const heap = this.qemu.heap;

    // Find candidate pages (simplified - in reality would track dirty pages)
    const candidates = this._findSwapCandidates(count);

    for (const guestAddr of candidates) {
      if (swapped >= count) break;
      if (this.used >= this.size) break; // Swap full

      const pageOffset = this._allocateSwapPage();
      if (pageOffset === -1) break;

      // Copy page to swap
      const sourceOffset = guestAddr;
      const destOffset = pageOffset;

      if (sourceOffset + this.pageSize <= heap.length) {
        const pageData = heap.slice(sourceOffset, sourceOffset + this.pageSize);
        const swapView = new Uint8Array(this.swapFile, destOffset, this.pageSize);
        swapView.set(pageData);

        // Update page table
        this.pageTable.set(guestAddr, pageOffset);
        this.used += this.pageSize;
        this.swapOutCount++;
        swapped++;

        // Mark page as swapped out in QEMU (would need QEMU cooperation)
        this._markPageSwappedOut(guestAddr);
      }
    }

    return swapped;
  }

  _findSwapCandidates(count) {
    // Simplified: return pages that haven't been accessed recently
    // In a real implementation, this would use QEMU's page tracking
    const candidates = [];

    // For now, just swap from the end of memory backwards
    const heap = this.qemu.heap;
    const startAddr = Math.max(0, heap.length - count * this.pageSize);

    for (let addr = startAddr; addr < heap.length; addr += this.pageSize) {
      if (!this.pageTable.has(addr)) {
        candidates.push(addr);
        if (candidates.length >= count) break;
      }
    }

    return candidates;
  }

  _allocateSwapPage() {
    // Simple allocation: append to end of used space
    const offset = 4096 + this.used; // Skip header page

    if (offset + this.pageSize > this.size) {
      return -1; // Out of swap space
    }

    return offset;
  }

  _markPageSwappedOut(guestAddr) {
    // This would need to communicate with QEMU to mark the page as not present
    // For now, we just track it
    this.dirtyPages.delete(guestAddr);
  }

  async swapInPage(guestAddr) {
    const swapOffset = this.pageTable.get(guestAddr);
    if (swapOffset === undefined) return false;

    // Read page from swap
    const pageData = new Uint8Array(this.swapFile, swapOffset, this.pageSize);
    const heap = this.qemu.heap;

    if (guestAddr + this.pageSize <= heap.length) {
      heap.set(pageData, guestAddr);
    }

    // Remove from page table
    this.pageTable.delete(guestAddr);
    this.used -= this.pageSize;
    this.swapInCount++;

    await this._savePageTable();
    return true;
  }

  // Handle page fault from QEMU
  async handlePageFault(guestAddr, isWrite) {
    // Check if page is in swap
    if (this.pageTable.has(guestAddr)) {
      return await this.swapInPage(guestAddr);
    }

    // Page not in swap - would need to allocate or error
    return false;
  }

  // Mark page as dirty (written to)
  markPageDirty(guestAddr) {
    this.dirtyPages.add(guestAddr);
  }

  // Get swap statistics
  getStats() {
    return {
      enabled: this.enabled,
      size: this.size,
      used: this.used,
      free: this.size - this.used,
      usagePercent: (this.used / this.size * 100).toFixed(1),
      pageCount: this.pageTable.size,
      maxPages: this.maxPages,
      swapOutCount: this.swapOutCount,
      swapInCount: this.swapInCount,
      dirtyPages: this.dirtyPages.size
    };
  }

  // Configuration
  setSize(size) {
    if (size < 64 * 1024 * 1024) size = 64 * 1024 * 1024; // Min 64MB
    if (size > 2 * 1024 * 1024 * 1024) size = 2 * 1024 * 1024 * 1024; // Max 2GB

    this.size = size;
    this.maxPages = Math.floor(this.size / this.pageSize);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  // Cleanup
  async destroy() {
    if (this.swapFile) {
      await this._savePageTable();
      this.swapFile = null;
    }
    this.pageTable.clear();
    this.dirtyPages.clear();
  }
}

export default SwapManager;