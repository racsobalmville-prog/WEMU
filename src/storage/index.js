/**
 * WEMU Storage Manager
 * Handles persistent storage using IndexedDB and Origin Private File System (OPFS)
 */

import { openDB } from 'idb';

const DB_NAME = 'wemu-storage';
const DB_VERSION = 1;
const STORE_VM_STATE = 'vm-states';
const STORE_DISK_IMAGES = 'disk-images';
const STORE_SWAP = 'swap-files';
const STORE_CONFIG = 'config';

export class StorageManager {
  constructor(qemuCore) {
    this.qemu = qemuCore;
    this.db = null;
    this.opfsRoot = null;
    this.useOPFS = false;
    this.initialized = false;
  }

  async initialize() {
    try {
      // Try to use OPFS first (better performance for large files)
      if ('storage' in navigator && 'getDirectory' in navigator.storage) {
        await this._initOPFS();
      }

      // Fall back to IndexedDB
      await this._initIndexedDB();

      this.initialized = true;
      return true;
    } catch (error) {
      console.error('Storage initialization failed:', error);
      // Fall back to IndexedDB only
      await this._initIndexedDB();
      this.initialized = true;
      return true;
    }
  }

  async _initOPFS() {
    try {
      this.opfsRoot = await navigator.storage.getDirectory();
      this.useOPFS = true;

      // Create directories for VM data
      await this._ensureOPFSDirectory('vm-states');
      await this._ensureOPFSDirectory('disk-images');
      await this._ensureOPFSDirectory('swap');

      console.log('OPFS initialized successfully');
    } catch (error) {
      console.warn('OPFS not available, falling back to IndexedDB:', error);
      this.useOPFS = false;
    }
  }

  async _ensureOPFSDirectory(name) {
    try {
      await this.opfsRoot.getDirectoryHandle(name, { create: true });
    } catch (error) {
      // Directory might already exist
    }
  }

  async _initIndexedDB() {
    this.db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_VM_STATE)) {
          db.createObjectStore(STORE_VM_STATE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_DISK_IMAGES)) {
          db.createObjectStore(STORE_DISK_IMAGES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SWAP)) {
          db.createObjectStore(STORE_SWAP, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_CONFIG)) {
          db.createObjectStore(STORE_CONFIG, { keyPath: 'key' });
        }
      }
    });
  }

  // VM State Management
  async saveState(state, id = 'default') {
    const data = {
      id,
      state,
      timestamp: Date.now(),
      version: '1.0'
    };

    if (this.useOPFS) {
      await this._saveStateOPFS(data);
    } else {
      await this.db.put(STORE_VM_STATE, data);
    }

    // Also save to config for quick access
    await this.setConfig('lastStateId', id);

    return data;
  }

  async _saveStateOPFS(data) {
    const dir = await this.opfsRoot.getDirectoryHandle('vm-states', { create: true });
    const file = await dir.getFileHandle(`${data.id}.json`, { create: true });
    const writable = await file.createWritable();
    await writable.write(JSON.stringify(data));
    await writable.close();
  }

  async loadState(id = 'default') {
    let data;

    if (this.useOPFS) {
      data = await this._loadStateOPFS(id);
    } else {
      data = await this.db.get(STORE_VM_STATE, id);
    }

    return data?.state || null;
  }

  async _loadStateOPFS(id) {
    try {
      const dir = await this.opfsRoot.getDirectoryHandle('vm-states');
      const file = await dir.getFileHandle(`${id}.json`);
      const content = await file.getFile();
      const text = await content.text();
      return JSON.parse(text);
    } catch (error) {
      return null;
    }
  }

  async listStates() {
    if (this.useOPFS) {
      return this._listStatesOPFS();
    } else {
      const all = await this.db.getAll(STORE_VM_STATE);
      return all.map(s => ({ id: s.id, timestamp: s.timestamp }));
    }
  }

  async _listStatesOPFS() {
    try {
      const dir = await this.opfsRoot.getDirectoryHandle('vm-states');
      const states = [];
      for await (const [name, handle] of dir.entries()) {
        if (name.endsWith('.json')) {
          const file = await handle.getFile();
          const text = await file.text();
          const data = JSON.parse(text);
          states.push({ id: data.id, timestamp: data.timestamp });
        }
      }
      return states;
    } catch (error) {
      return [];
    }
  }

  async deleteState(id) {
    if (this.useOPFS) {
      await this._deleteStateOPFS(id);
    } else {
      await this.db.delete(STORE_VM_STATE, id);
    }
  }

  async _deleteStateOPFS(id) {
    try {
      const dir = await this.opfsRoot.getDirectoryHandle('vm-states');
      await dir.removeEntry(`${id}.json`);
    } catch (error) {
      // Ignore if not found
    }
  }

  // Disk Image Management
  async saveDiskImage(arrayBuffer, id = 'default') {
    const data = {
      id,
      data: arrayBuffer,
      timestamp: Date.now(),
      size: arrayBuffer.byteLength
    };

    if (this.useOPFS) {
      await this._saveDiskImageOPFS(data);
    } else {
      await this.db.put(STORE_DISK_IMAGES, data);
    }

    return data;
  }

  async _saveDiskImageOPFS(data) {
    const dir = await this.opfsRoot.getDirectoryHandle('disk-images', { create: true });
    const file = await dir.getFileHandle(`${data.id}.qcow2`, { create: true });
    const writable = await file.createWritable();
    await writable.write(data.data);
    await writable.close();
  }

  async loadDiskImage(id = 'default') {
    if (this.useOPFS) {
      return this._loadDiskImageOPFS(id);
    } else {
      const data = await this.db.get(STORE_DISK_IMAGES, id);
      return data?.data || null;
    }
  }

  async _loadDiskImageOPFS(id) {
    try {
      const dir = await this.opfsRoot.getDirectoryHandle('disk-images');
      const file = await dir.getFileHandle(`${id}.qcow2`);
      return await file.arrayBuffer();
    } catch (error) {
      return null;
    }
  }

  async deleteDiskImage(id) {
    if (this.useOPFS) {
      await this._deleteDiskImageOPFS(id);
    } else {
      await this.db.delete(STORE_DISK_IMAGES, id);
    }
  }

  async _deleteDiskImageOPFS(id) {
    try {
      const dir = await this.opfsRoot.getDirectoryHandle('disk-images');
      await dir.removeEntry(`${id}.qcow2`);
    } catch (error) {
      // Ignore
    }
  }

  // Swap File Management
  async saveSwapFile(arrayBuffer, id = 'default') {
    const data = {
      id,
      data: arrayBuffer,
      timestamp: Date.now(),
      size: arrayBuffer.byteLength
    };

    if (this.useOPFS) {
      await this._saveSwapFileOPFS(data);
    } else {
      await this.db.put(STORE_SWAP, data);
    }

    return data;
  }

  async _saveSwapFileOPFS(data) {
    const dir = await this.opfsRoot.getDirectoryHandle('swap', { create: true });
    const file = await dir.getFileHandle(`${data.id}.swap`, { create: true });
    const writable = await file.createWritable();
    await writable.write(data.data);
    await writable.close();
  }

  async loadSwapFile(id = 'default') {
    if (this.useOPFS) {
      return this._loadSwapFileOPFS(id);
    } else {
      const data = await this.db.get(STORE_SWAP, id);
      return data?.data || null;
    }
  }

  async _loadSwapFileOPFS(id) {
    try {
      const dir = await this.opfsRoot.getDirectoryHandle('swap');
      const file = await dir.getFileHandle(`${id}.swap`);
      return await file.arrayBuffer();
    } catch (error) {
      return null;
    }
  }

  // Config Management
  async setConfig(key, value) {
    await this.db.put(STORE_CONFIG, { key, value, timestamp: Date.now() });
  }

  async getConfig(key, defaultValue = null) {
    const data = await this.db.get(STORE_CONFIG, key);
    return data?.value ?? defaultValue;
  }

  async deleteConfig(key) {
    await this.db.delete(STORE_CONFIG, key);
  }

  // Utility Methods
  async clearAll() {
    if (this.useOPFS) {
      try {
        await this.opfsRoot.removeEntry('vm-states', { recursive: true });
        await this.opfsRoot.removeEntry('disk-images', { recursive: true });
        await this.opfsRoot.removeEntry('swap', { recursive: true });
      } catch (error) {
        // Ignore
      }
    }

    await this.db.clear(STORE_VM_STATE);
    await this.db.clear(STORE_DISK_IMAGES);
    await this.db.clear(STORE_SWAP);
  }

  async getStorageEstimate() {
    if (navigator.storage && navigator.storage.estimate) {
      return await navigator.storage.estimate();
    }
    return { quota: 0, usage: 0 };
  }

  async requestPersistence() {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
    return false;
  }

  isOPFSAvailable() {
    return this.useOPFS;
  }
}

export default StorageManager;