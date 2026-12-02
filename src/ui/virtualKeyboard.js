/**
 * WEMU Virtual Keyboard
 * Mobile-friendly virtual keyboard with special keys for VM control
 */

export class VirtualKeyboard {
  constructor(options = {}) {
    this.container = options.container || document.getElementById('virtual-keyboard');
    this.inputManager = options.inputManager;
    this.visible = false;

    this.layouts = {
      default: this._getDefaultLayout(),
      shifted: this._getShiftedLayout(),
      ctrl: this._getCtrlLayout(),
      alt: this._getAltLayout(),
      function: this._getFunctionLayout()
    };

    this.currentLayout = 'default';
    this.modifiers = { shift: false, ctrl: false, alt: false, fn: false };

    this._createKeyboard();
  }

  _getDefaultLayout() {
    return [
      ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '⌫'],
      ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
      ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', '\'', 'Enter'],
      ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', '⇧'],
      ['Ctrl', '⌘', 'Alt', 'Space', 'Alt', '⌘', 'Menu', 'Ctrl', '←', '↑', '↓', '→']
    ];
  }

  _getShiftedLayout() {
    return [
      ['~', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '⌫'],
      ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '{', '}', '|'],
      ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':', '"', 'Enter'],
      ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '<', '>', '?', '⇧'],
      ['Ctrl', '⌘', 'Alt', 'Space', 'Alt', '⌘', 'Menu', 'Ctrl', '←', '↑', '↓', '→']
    ];
  }

  _getCtrlLayout() {
    return [
      ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'Del'],
      ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
      ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', '\'', 'Enter'],
      ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', '⇧'],
      ['Ctrl', '⌘', 'Alt', 'Space', 'Alt', '⌘', 'Menu', 'Ctrl', '←', '↑', '↓', '→']
    ];
  }

  _getAltLayout() {
    return [
      ['`', '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '_', '+', '⌫'],
      ['Tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
      ['Caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', '\'', 'Enter'],
      ['Shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', '⇧'],
      ['Ctrl', '⌘', 'Alt', 'Space', 'Alt', '⌘', 'Menu', 'Ctrl', '←', '↑', '↓', '→']
    ];
  }

  _getFunctionLayout() {
    return [
      ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'Del'],
      ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
      ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', '\'', 'Enter'],
      ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', '⇧'],
      ['Ctrl', '⌘', 'Alt', 'Space', 'Alt', '⌘', 'Menu', 'Ctrl', '←', '↑', '↓', '→']
    ];
  }

  _createKeyboard() {
    this.container.innerHTML = '';
    this.container.className = 'wemu-virtual-keyboard';
    this.keys = [];

    this.layouts[this.currentLayout].forEach((row, rowIndex) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'keyboard-row';

      row.forEach((key, keyIndex) => {
        const keyEl = this._createKey(key, rowIndex, keyIndex);
        rowEl.appendChild(keyEl);
        this.keys.push({ element: keyEl, key, row: rowIndex, col: keyIndex });
      });

      this.container.appendChild(rowEl);
    });

    // Add special keys row
    this._createSpecialKeysRow();

    this._updateKeyStyles();
  }

  _createKey(label, row, col) {
    const keyEl = document.createElement('button');
    keyEl.className = 'keyboard-key';
    keyEl.dataset.key = label;
    keyEl.dataset.row = row;
    keyEl.dataset.col = col;
    keyEl.type = 'button';

    // Determine key type
    const wideKeys = ['Tab', 'Caps', 'Shift', 'Enter', 'Space', 'Ctrl', 'Alt', '⌘', 'Menu'];
    const wideKey = wideKeys.find(k => label.includes(k));
    if (wideKey) {
      keyEl.classList.add('key-wide');
    }

    // Special keys
    if (['Shift', 'Caps', 'Ctrl', 'Alt', '⌘', 'Fn'].includes(label)) {
      keyEl.classList.add('key-modifier');
    }

    if (['←', '↑', '↓', '→'].includes(label)) {
      keyEl.classList.add('key-arrow');
    }

    keyEl.textContent = label;

    // Event listeners
    keyEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this._onKeyDown(label);
    });

    keyEl.addEventListener('pointerup', (e) => {
      e.preventDefault();
      this._onKeyUp(label);
    });

    keyEl.addEventListener('pointerleave', (e) => {
      this._onKeyUp(label);
    });

    return keyEl;
  }

  _createSpecialKeysRow() {
    const rowEl = document.createElement('div');
    rowEl.className = 'keyboard-row special-row';

    const specialKeys = [
      { key: 'Esc', label: 'Esc' },
      { key: 'Ctrl+Alt+Del', label: 'Ctrl+Alt+Del', action: 'ctrl-alt-del' },
      { key: 'Ctrl+Alt', label: 'Ctrl+Alt', action: 'release-mouse' },
      { key: 'Toggle', label: '⌨️', action: 'toggle' },
      { key: 'Layout', label: 'Fn', action: 'layout' },
      { key: 'Hide', label: '⌨️↓', action: 'hide' }
    ];

    specialKeys.forEach(({ key, label, action }) => {
      const keyEl = document.createElement('button');
      keyEl.className = 'keyboard-key key-special';
      keyEl.dataset.key = key;
      keyEl.dataset.action = action;
      keyEl.type = 'button';
      keyEl.textContent = label;

      keyEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this._onSpecialKey(action);
      });

      rowEl.appendChild(keyEl);
    });

    this.container.appendChild(rowEl);
  }

  _onKeyDown(label) {
    // Handle modifiers
    switch (label) {
      case 'Shift':
        this.modifiers.shift = !this.modifiers.shift;
        this._updateLayout();
        break;
      case 'Caps':
        this.modifiers.shift = !this.modifiers.shift;
        this._updateLayout();
        break;
      case 'Ctrl':
        this.modifiers.ctrl = !this.modifiers.ctrl;
        this._updateLayout();
        break;
      case 'Alt':
        this.modifiers.alt = !this.modifiers.alt;
        this._updateLayout();
        break;
      case '⌘':
        this.modifiers.meta = !this.modifiers.meta;
        break;
      case 'Fn':
        this.modifiers.fn = !this.modifiers.fn;
        this._updateLayout();
        break;
      default:
        // Send key to input manager
        if (this.inputManager) {
          this.inputManager.sendVirtualKey(this._getKeyCode(label));
        }
    }

    this._updateKeyStyles();
  }

  _onKeyUp(label) {
    // Most keys are momentary, modifiers toggle
    if (!['Shift', 'Caps', 'Ctrl', 'Alt', '⌘', 'Fn'].includes(label)) {
      // Key released - already handled by sendVirtualKey timeout
    }
  }

  _onSpecialKey(action) {
    switch (action) {
      case 'ctrl-alt-del':
        if (this.inputManager) {
          this.inputManager.sendVirtualKey('Delete');
          // Would need to send ctrl+alt simultaneously
        }
        break;
      case 'release-mouse':
        if (this.inputManager) {
          this.inputManager.releaseMouseLock();
        }
        break;
      case 'toggle':
        this.toggle();
        break;
      case 'layout':
        this._cycleLayout();
        break;
      case 'hide':
        this.hide();
        break;
    }
  }

  _getKeyCode(label) {
    const keyMap = {
      '⌫': 'Backspace',
      'Tab': 'Tab',
      'Enter': 'Enter',
      'Space': 'Space',
      '←': 'ArrowLeft',
      '↑': 'ArrowUp',
      '↓': 'ArrowDown',
      '→': 'ArrowRight',
      'Esc': 'Escape',
      'Del': 'Delete',
      '⌘': 'MetaLeft'
    };

    return keyMap[label] || label;
  }

  _updateLayout() {
    if (this.modifiers.fn) {
      this.currentLayout = 'function';
    } else if (this.modifiers.ctrl) {
      this.currentLayout = 'ctrl';
    } else if (this.modifiers.alt) {
      this.currentLayout = 'alt';
    } else if (this.modifiers.shift) {
      this.currentLayout = 'shifted';
    } else {
      this.currentLayout = 'default';
    }

    this._rebuildKeys();
  }

  _rebuildKeys() {
    const layout = this.layouts[this.currentLayout];
    this.keys.forEach(({ element, row, col }) => {
      if (row < layout.length && col < layout[row].length) {
        const newLabel = layout[row][col];
        element.dataset.key = newLabel;
        element.textContent = newLabel;
      }
    });
    this._updateKeyStyles();
  }

  _cycleLayout() {
    const layouts = ['default', 'shifted', 'ctrl', 'alt', 'function'];
    const currentIndex = layouts.indexOf(this.currentLayout);
    this.currentLayout = layouts[(currentIndex + 1) % layouts.length];
    this._rebuildKeys();
  }

  _updateKeyStyles() {
    this.keys.forEach(({ element, key }) => {
      // Remove active states
      element.classList.remove('active', 'modifier-active');

      // Highlight active modifiers
      if (key === 'Shift' && this.modifiers.shift) {
        element.classList.add('modifier-active');
      }
      if (key === 'Caps' && this.modifiers.shift) {
        element.classList.add('modifier-active');
      }
      if (key === 'Ctrl' && this.modifiers.ctrl) {
        element.classList.add('modifier-active');
      }
      if (key === 'Alt' && this.modifiers.alt) {
        element.classList.add('modifier-active');
      }
      if (key === '⌘' && this.modifiers.meta) {
        element.classList.add('modifier-active');
      }
      if (key === 'Fn' && this.modifiers.fn) {
        element.classList.add('modifier-active');
      }
    });
  }

  show() {
    this.visible = true;
    this.container.classList.add('visible');
    this.container.style.display = 'flex';
  }

  hide() {
    this.visible = false;
    this.container.classList.remove('visible');
    this.container.style.display = 'none';
  }

  toggle() {
    if (this.visible) {
      this.hide();
    } else {
      this.show();
    }
  }

  isVisible() {
    return this.visible;
  }
}

export default VirtualKeyboard;