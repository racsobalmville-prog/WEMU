/**
 * WEMU Input Manager
 * Handles keyboard, mouse, and touch input for QEMU
 * Supports mobile touch gestures, virtual keyboard, and gamepad
 */

export class InputManager {
  constructor(qemuCore) {
    this.qemu = qemuCore;
    this.canvas = qemuCore.canvas;

    // Input state
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, buttons: 0, locked: false };
    this.touches = new Map();
    this.gamepad = null;

    // Touch gesture recognition
    this.gestureState = {
      pinchStartDistance: 0,
      pinchStartScale: 1,
      dragStart: { x: 0, y: 0 },
      lastTap: 0,
      tapCount: 0
    };

    // Virtual keyboard
    this.virtualKeyboardVisible = false;
    this.virtualKeyboardHeight = 0;

    // Input buffer for QEMU
    this.inputBuffer = '';
    this.maxBufferSize = 4096;

    // Callbacks
    this.onVirtualKeyboardToggle = null;
    this.onMouseLockChange = null;

    // Bind event handlers
    this._bindEvents();
  }

  initialize() {
    this._setupCanvas();
    this._setupGamepadPolling();
  }

  _bindEvents() {
    // Keyboard events
    document.addEventListener('keydown', this._onKeyDown.bind(this));
    document.addEventListener('keyup', this._onKeyUp.bind(this));

    // Mouse events
    this.canvas.addEventListener('mousedown', this._onMouseDown.bind(this));
    this.canvas.addEventListener('mousemove', this._onMouseMove.bind(this));
    this.canvas.addEventListener('mouseup', this._onMouseUp.bind(this));
    this.canvas.addEventListener('wheel', this._onWheel.bind(this), { passive: false });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch events
    this.canvas.addEventListener('touchstart', this._onTouchStart.bind(this), { passive: false });
    this.canvas.addEventListener('touchmove', this._onTouchMove.bind(this), { passive: false });
    this.canvas.addEventListener('touchend', this._onTouchEnd.bind(this), { passive: false });
    this.canvas.addEventListener('touchcancel', this._onTouchCancel.bind(this), { passive: false });

    // Pointer lock
    document.addEventListener('pointerlockchange', this._onPointerLockChange.bind(this));

    // Visibility change
    document.addEventListener('visibilitychange', this._onVisibilityChange.bind(this));

    // Resize
    window.addEventListener('resize', this._onResize.bind(this));
  }

  _setupCanvas() {
    // Make canvas focusable
    this.canvas.tabIndex = 0;
    this.canvas.style.touchAction = 'none';
    this.canvas.style.userSelect = 'none';
    this.canvas.style.webkitUserSelect = 'none';
  }

  _setupGamepadPolling() {
    const pollGamepad = () => {
      const gamepads = navigator.getGamepads();
      this.gamepad = gamepads[0] || null;
      requestAnimationFrame(pollGamepad);
    };
    pollGamepad();
  }

  // Keyboard handling
  _onKeyDown(event) {
    // Don't capture keys when virtual keyboard is visible
    if (this.virtualKeyboardVisible && !event.metaKey && !event.ctrlKey) {
      return;
    }

    const key = this._normalizeKey(event.code);
    this.keys.add(key);

    // Send to QEMU
    this._sendKey(key, true, event);

    // Handle special keys
    this._handleSpecialKeys(event, true);
  }

  _onKeyUp(event) {
    const key = this._normalizeKey(event.code);
    this.keys.delete(key);

    // Send to QEMU
    this._sendKey(key, false, event);
  }

  _normalizeKey(code) {
    // Map key codes to QEMU key names
    const keyMap = {
      'Escape': 'esc',
      'F1': 'f1', 'F2': 'f2', 'F3': 'f3', 'F4': 'f4',
      'F5': 'f5', 'F6': 'f6', 'F7': 'f7', 'F8': 'f8',
      'F9': 'f9', 'F10': 'f10', 'F11': 'f11', 'F12': 'f12',
      'Backquote': '`',
      'Digit1': '1', 'Digit2': '2', 'Digit3': '3', 'Digit4': '4',
      'Digit5': '5', 'Digit6': '6', 'Digit7': '7', 'Digit8': '8',
      'Digit9': '9', 'Digit0': '0',
      'Minus': '-', 'Equal': '=',
      'Backspace': 'backspace',
      'Tab': 'tab',
      'KeyQ': 'q', 'KeyW': 'w', 'KeyE': 'e', 'KeyR': 'r',
      'KeyT': 't', 'KeyY': 'y', 'KeyU': 'u', 'KeyI': 'i',
      'KeyO': 'o', 'KeyP': 'p',
      'BracketLeft': '[', 'BracketRight': ']',
      'Backslash': '\\',
      'CapsLock': 'caps_lock',
      'KeyA': 'a', 'KeyS': 's', 'KeyD': 'd', 'KeyF': 'f',
      'KeyG': 'g', 'KeyH': 'h', 'KeyJ': 'j', 'KeyK': 'k',
      'KeyL': 'l',
      'Semicolon': ';', 'Quote': "'",
      'Enter': 'enter',
      'ShiftLeft': 'shift', 'ShiftRight': 'shift',
      'KeyZ': 'z', 'KeyX': 'x', 'KeyC': 'c', 'KeyV': 'v',
      'KeyB': 'b', 'KeyN': 'n', 'KeyM': 'm',
      'Comma': ',', 'Period': '.', 'Slash': '/',
      'ControlLeft': 'ctrl', 'ControlRight': 'ctrl',
      'MetaLeft': 'meta', 'MetaRight': 'meta',
      'AltLeft': 'alt', 'AltRight': 'alt',
      'Space': 'space',
      'ArrowUp': 'up', 'ArrowDown': 'down',
      'ArrowLeft': 'left', 'ArrowRight': 'right',
      'Insert': 'insert', 'Delete': 'delete',
      'Home': 'home', 'End': 'end',
      'PageUp': 'page_up', 'PageDown': 'page_down',
      'NumLock': 'num_lock',
      'NumpadDivide': 'kp_divide', 'NumpadMultiply': 'kp_multiply',
      'NumpadSubtract': 'kp_subtract', 'NumpadAdd': 'kp_add',
      'NumpadEnter': 'kp_enter', 'NumpadDecimal': 'kp_decimal',
      'Numpad0': 'kp_0', 'Numpad1': 'kp_1', 'Numpad2': 'kp_2',
      'Numpad3': 'kp_3', 'Numpad4': 'kp_4', 'Numpad5': 'kp_5',
      'Numpad6': 'kp_6', 'Numpad7': 'kp_7', 'Numpad8': 'kp_8',
      'Numpad9': 'kp_9'
    };

    return keyMap[code] || code.toLowerCase();
  }

  _sendKey(key, down, event) {
    // Build key event for QEMU
    const modifiers = this._getModifiers();
    const keyEvent = {
      type: down ? 'keydown' : 'keyup',
      key,
      modifiers,
      timestamp: Date.now()
    };

    // Add to input buffer
    if (down && key.length === 1 && !modifiers.ctrl && !modifiers.meta) {
      this.inputBuffer += key;
      if (this.inputBuffer.length > this.maxBufferSize) {
        this.inputBuffer = this.inputBuffer.slice(-this.maxBufferSize);
      }
    }

    // Store for QEMU to read
    this._queueKeyEvent(keyEvent);
  }

  _getModifiers() {
    return {
      shift: this.keys.has('shift'),
      ctrl: this.keys.has('ctrl'),
      alt: this.keys.has('alt'),
      meta: this.keys.has('meta')
    };
  }

  _handleSpecialKeys(event, down) {
    // Ctrl+Alt+Delete - release mouse capture
    if (event.code === 'Delete' && this.keys.has('ctrl') && this.keys.has('alt')) {
      if (down) this.releaseMouseLock();
      event.preventDefault();
    }

    // Ctrl+Alt - release mouse capture (common in VMs)
    if (event.code === 'AltLeft' && this.keys.has('ctrl')) {
      if (down) this.releaseMouseLock();
    }

    // F11 - fullscreen
    if (event.code === 'F11' && down) {
      this._toggleFullscreen();
      event.preventDefault();
    }

    // Ctrl+Shift+K - toggle virtual keyboard
    if (event.code === 'KeyK' && this.keys.has('ctrl') && this.keys.has('shift') && down) {
      this.toggleVirtualKeyboard();
      event.preventDefault();
    }
  }

  _queueKeyEvent(event) {
    // This would be read by QEMU's fd_read
    // For now, store in a queue
    if (!this.keyEventQueue) this.keyEventQueue = [];
    this.keyEventQueue.push(event);
  }

  getInput(maxLength) {
    // Return buffered input for QEMU
    if (this.inputBuffer.length > 0) {
      const chunk = this.inputBuffer.slice(0, maxLength);
      this.inputBuffer = this.inputBuffer.slice(maxLength);
      return chunk;
    }
    return null;
  }

  // Mouse handling
  _onMouseDown(event) {
    if (!this.mouse.locked) {
      this.requestMouseLock();
    }

    this.mouse.buttons |= 1 << event.button;
    this._sendMouseEvent('mousedown', event);
  }

  _onMouseMove(event) {
    if (this.mouse.locked) {
      // Relative movement
      this.mouse.x += event.movementX;
      this.mouse.y += event.movementY;
    } else {
      // Absolute position
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    }

    this._sendMouseEvent('mousemove', event);
  }

  _onMouseUp(event) {
    this.mouse.buttons &= ~(1 << event.button);
    this._sendMouseEvent('mouseup', event);
  }

  _onWheel(event) {
    event.preventDefault();
    this._sendMouseEvent('wheel', event);
  }

  _sendMouseEvent(type, event) {
    const mouseEvent = {
      type,
      x: this.mouse.x,
      y: this.mouse.y,
      buttons: this.mouse.buttons,
      movementX: event.movementX || 0,
      movementY: event.movementY || 0,
      deltaX: event.deltaX || 0,
      deltaY: event.deltaY || 0,
      timestamp: Date.now()
    };

    if (!this.mouseEventQueue) this.mouseEventQueue = [];
    this.mouseEventQueue.push(mouseEvent);
  }

  requestMouseLock() {
    this.canvas.requestPointerLock();
  }

  releaseMouseLock() {
    document.exitPointerLock();
  }

  _onPointerLockChange() {
    this.mouse.locked = document.pointerLockElement === this.canvas;
    if (this.onMouseLockChange) {
      this.onMouseLockChange(this.mouse.locked);
    }
  }

  // Touch handling
  _onTouchStart(event) {
    event.preventDefault();

    for (const touch of event.changedTouches) {
      this.touches.set(touch.identifier, {
        startX: touch.clientX,
        startY: touch.clientY,
        currentX: touch.clientX,
        currentY: touch.clientY,
        startTime: Date.now(),
        identifier: touch.identifier
      });
    }

    this._processGestures(event);
    this._sendTouchEvent('touchstart', event);
  }

  _onTouchMove(event) {
    event.preventDefault();

    for (const touch of event.changedTouches) {
      const touchData = this.touches.get(touch.identifier);
      if (touchData) {
        touchData.currentX = touch.clientX;
        touchData.currentY = touch.clientY;
      }
    }

    this._processGestures(event);
    this._sendTouchEvent('touchmove', event);
  }

  _onTouchEnd(event) {
    event.preventDefault();

    for (const touch of event.changedTouches) {
      const touchData = this.touches.get(touch.identifier);
      if (touchData) {
        // Check for tap
        const duration = Date.now() - touchData.startTime;
        const distance = Math.hypot(
          touchData.currentX - touchData.startX,
          touchData.currentY - touchData.startY
        );

        if (duration < 300 && distance < 20) {
          this._handleTap(touchData);
        }

        this.touches.delete(touch.identifier);
      }
    }

    this._processGestures(event);
    this._sendTouchEvent('touchend', event);
  }

  _onTouchCancel(event) {
    this.touches.clear();
    this._sendTouchEvent('touchcancel', event);
  }

  _processGestures(event) {
    const touches = Array.from(this.touches.values());

    if (touches.length === 1) {
      // Single touch - mouse emulation or drag
      const touch = touches[0];
      this._emulateMouse(touch);
    } else if (touches.length === 2) {
      // Two fingers - pinch zoom or scroll
      this._handlePinch(touches[0], touches[1]);
    } else if (touches.length === 3) {
      // Three fingers - special gestures
      this._handleThreeFingerGesture(touches);
    }
  }

  _emulateMouse(touch) {
    const rect = this.canvas.getBoundingClientRect();
    const x = touch.currentX - rect.left;
    const y = touch.currentY - rect.top;

    // Send as mouse move
    this.mouse.x = x;
    this.mouse.y = y;
    this._sendMouseEvent('mousemove', { clientX: touch.currentX, clientY: touch.currentY });
  }

  _handlePinch(touch1, touch2) {
    const currentDistance = Math.hypot(
      touch1.currentX - touch2.currentX,
      touch1.currentY - touch2.currentY
    );

    if (this.gestureState.pinchStartDistance === 0) {
      this.gestureState.pinchStartDistance = currentDistance;
    } else {
      const scale = currentDistance / this.gestureState.pinchStartDistance;
      this._sendGestureEvent('pinch', { scale });
    }
  }

  _handleThreeFingerGesture(touches) {
    // Three finger tap = middle click
    // Three finger drag = scroll
    const centerX = touches.reduce((sum, t) => sum + t.currentX, 0) / 3;
    const centerY = touches.reduce((sum, t) => sum + t.currentY, 0) / 3;

    this._sendGestureEvent('three_finger', { x: centerX, y: centerY });
  }

  _handleTap(touchData) {
    const now = Date.now();

    if (now - this.gestureState.lastTap < 300) {
      this.gestureState.tapCount++;
    } else {
      this.gestureState.tapCount = 1;
    }

    this.gestureState.lastTap = now;

    if (this.gestureState.tapCount === 2) {
      // Double tap - right click
      this._sendMouseEvent('mousedown', { button: 2 });
      this._sendMouseEvent('mouseup', { button: 2 });
      this.gestureState.tapCount = 0;
    } else if (this.gestureState.tapCount === 1) {
      // Single tap - left click (delayed to detect double tap)
      setTimeout(() => {
        if (this.gestureState.tapCount === 1) {
          this._sendMouseEvent('mousedown', { button: 0 });
          this._sendMouseEvent('mouseup', { button: 0 });
        }
      }, 300);
    }
  }

  _sendTouchEvent(type, event) {
    const touchEvent = {
      type,
      touches: Array.from(this.touches.values()).map(t => ({
        identifier: t.identifier,
        x: t.currentX,
        y: t.currentY,
        startX: t.startX,
        startY: t.startY
      })),
      timestamp: Date.now()
    };

    if (!this.touchEventQueue) this.touchEventQueue = [];
    this.touchEventQueue.push(touchEvent);
  }

  _sendGestureEvent(type, data) {
    const gestureEvent = {
      type: 'gesture',
      gesture: type,
      data,
      timestamp: Date.now()
    };

    if (!this.gestureEventQueue) this.gestureEventQueue = [];
    this.gestureEventQueue.push(gestureEvent);
  }

  // Virtual Keyboard
  toggleVirtualKeyboard() {
    this.virtualKeyboardVisible = !this.virtualKeyboardVisible;

    if (this.onVirtualKeyboardToggle) {
      this.onVirtualKeyboardToggle(this.virtualKeyboardVisible);
    }

    // Focus canvas to hide system keyboard on mobile
    if (!this.virtualKeyboardVisible) {
      this.canvas.focus();
    }
  }

  sendVirtualKey(key) {
    // Simulate key press from virtual keyboard
    const event = { code: key, preventDefault: () => {} };
    this._onKeyDown(event);
    setTimeout(() => this._onKeyUp(event), 50);
  }

  // Gamepad handling
  _onGamepadConnected(event) {
    this.gamepad = event.gamepad;
  }

  _onGamepadDisconnected(event) {
    if (this.gamepad === event.gamepad) {
      this.gamepad = null;
    }
  }

  // Visibility change
  _onVisibilityChange() {
    if (document.hidden) {
      // Release all keys
      this.keys.clear();
      this.mouse.buttons = 0;
      this.touches.clear();
    }
  }

  // Resize
  _onResize() {
    // Update canvas size if needed
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * devicePixelRatio;
    this.canvas.height = rect.height * devicePixelRatio;
  }

  // Fullscreen
  _toggleFullscreen() {
    if (!document.fullscreenElement) {
      this.canvas.requestFullscreen().catch(console.error);
    } else {
      document.exitFullscreen();
    }
  }

  // Public API
  isKeyPressed(key) {
    return this.keys.has(key);
  }

  getMouseState() {
    return { ...this.mouse };
  }

  getTouchCount() {
    return this.touches.size;
  }

  getGamepadState() {
    if (!this.gamepad) return null;

    return {
      axes: Array.from(this.gamepad.axes),
      buttons: this.gamepad.buttons.map(b => ({
        pressed: b.pressed,
        value: b.value
      }))
    };
  }
}

export default InputManager;