import { InputState } from './types';

// Full Minecraft-on-Xbox USB Controller Manager + Keyboard/Mouse fallback
export class InputManager {
  private keys = new Set<string>();
  private prevKeys = new Set<string>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private mouseDownLeft = false;
  private prevMouseDownLeft = false;
  private mouseDownRight = false;
  private wheelDelta = 0;

  // Touch controls state (iPad / Android tablets)
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchLookDeltaX = 0;
  private touchLookDeltaY = 0;
  private touchAttackHeld = false;
  private prevTouchAttackHeld = false;
  private touchAimHeld = false;
  private touchCrouchToggled = false;
  private touchJumpQueued = false;
  private touchReloadQueued = false;
  private touchRationQueued = false;
  private touchCameraQueued = false;
  private touchPauseQueued = false;
  private touchSlotDirect: number | null = null;
  public isTouchDevice =
    typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  // Gamepad previous button states for edge detection (just pressed)
  private prevPadButtons: boolean[] = [];
  private prevAxisNav = { up: false, down: false, left: false, right: false };
  private crouchToggled = false;
  private sprintToggled = false;

  public sensitivity = 1.0;
  public invertY = false;
  public pointerLocked = false;
  private activeGamepadIndex: number | null = null;
  private onGamepadChange?: (connected: boolean, name: string) => void;

  constructor(private canvas: HTMLCanvasElement, onGamepadChange?: (connected: boolean, name: string) => void) {
    this.onGamepadChange = onGamepadChange;
    this.bindEvents();
  }

  private bindEvents() {
    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F5'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.mouseDeltaX += e.movementX;
        this.mouseDeltaY += e.movementY;
      }
    });

    window.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement === this.canvas) {
        if (e.button === 0) this.mouseDownLeft = true;
        if (e.button === 2) this.mouseDownRight = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.mouseDownRight = false;
    });

    window.addEventListener('contextmenu', (e) => {
      if (document.pointerLockElement === this.canvas) e.preventDefault();
    });

    window.addEventListener('wheel', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.wheelDelta += Math.sign(e.deltaY);
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('gamepadconnected', (e) => {
      this.activeGamepadIndex = e.gamepad.index;
      this.onGamepadChange?.(true, e.gamepad.id);
    });

    window.addEventListener('gamepaddisconnected', (e) => {
      if (this.activeGamepadIndex === e.gamepad.index) {
        this.activeGamepadIndex = null;
        this.onGamepadChange?.(false, '');
      }
    });
  }

  public requestPointerLock() {
    if (this.isTouchDevice) return;
    if (document.pointerLockElement !== this.canvas) {
      try {
        const res = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        res?.catch?.(() => {});
      } catch {
        // Ignore pointer lock rejection in sandboxed contexts
      }
    }
  }

  // Touch input feeders for iPad / Android tablet HUD
  public setTouchMove(x: number, y: number) {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public addTouchLook(dx: number, dy: number) {
    this.touchLookDeltaX += dx;
    this.touchLookDeltaY += dy;
  }

  public setTouchAttack(held: boolean) {
    this.touchAttackHeld = held;
  }

  public setTouchAim(held: boolean) {
    this.touchAimHeld = held;
  }

  public toggleTouchCrouch(): boolean {
    this.touchCrouchToggled = !this.touchCrouchToggled;
    return this.touchCrouchToggled;
  }

  public getTouchCrouch(): boolean {
    return this.touchCrouchToggled;
  }

  public queueTouchJump() {
    this.touchJumpQueued = true;
  }

  public queueTouchReload() {
    this.touchReloadQueued = true;
  }

  public queueTouchRation() {
    this.touchRationQueued = true;
  }

  public queueTouchCameraToggle() {
    this.touchCameraQueued = true;
  }

  public queueTouchPause() {
    this.touchPauseQueued = true;
  }

  public queueDirectSlot(idx: number) {
    this.touchSlotDirect = idx;
  }

  public resetTouchState() {
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchLookDeltaX = 0;
    this.touchLookDeltaY = 0;
    this.touchAttackHeld = false;
    this.touchAimHeld = false;
  }

  public exitPointerLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public rumble(strong = 0.5, weak = 0.3, duration = 120) {
    const gp = this.getActiveGamepad();
    if (!gp) return;
    const actuator = (gp as Gamepad & {
      vibrationActuator?: { playEffect: (type: string, params: Record<string, number>) => Promise<void> };
    }).vibrationActuator;
    if (actuator?.playEffect) {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          weakMagnitude: Math.min(1, weak),
          strongMagnitude: Math.min(1, strong)
        })
        .catch(() => {});
    }
  }

  public getGamepadStatus(): { connected: boolean; name: string } {
    const gp = this.getActiveGamepad();
    return { connected: Boolean(gp), name: gp?.id ?? '' };
  }

  private getActiveGamepad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (this.activeGamepadIndex !== null && pads[this.activeGamepadIndex]) {
      return pads[this.activeGamepadIndex];
    }
    for (const p of pads) {
      if (p && p.connected) {
        this.activeGamepadIndex = p.index;
        this.onGamepadChange?.(true, p.id);
        return p;
      }
    }
    return null;
  }

  private applyDeadzone(x: number, y: number, deadzone = 0.16): [number, number] {
    const mag = Math.hypot(x, y);
    if (mag < deadzone) return [0, 0];
    const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
    // Smooth quadratic curve for precise Minecraft Xbox look/move feel
    const curved = scaled * (0.45 + 0.55 * scaled);
    return [(x / mag) * curved, (y / mag) * curved];
  }

  private keyJustPressed(code: string): boolean {
    return this.keys.has(code) && !this.prevKeys.has(code);
  }

  public poll(): InputState {
    const gp = this.getActiveGamepad();
    const padBtns: boolean[] = [];
    if (gp) {
      for (let i = 0; i < gp.buttons.length; i++) {
        padBtns[i] = gp.buttons[i].pressed || gp.buttons[i].value > 0.25;
      }
    }

    const padJustPressed = (idx: number) => Boolean(padBtns[idx]) && !Boolean(this.prevPadButtons[idx]);

    // Movement: Keyboard WASD + Xbox Left Stick
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA')) moveX -= 1;
    if (this.keys.has('KeyD')) moveX += 1;
    if (this.keys.has('KeyW')) moveY += 1;
    if (this.keys.has('KeyS')) moveY -= 1;

    let lookX = 0;
    let lookY = 0;
    let isMouseLook = false;

    if (this.mouseDeltaX !== 0 || this.mouseDeltaY !== 0) {
      lookX = this.mouseDeltaX * 0.0024 * this.sensitivity;
      lookY = this.mouseDeltaY * 0.0024 * this.sensitivity * (this.invertY ? -1 : 1);
      isMouseLook = true;
    } else if (this.touchLookDeltaX !== 0 || this.touchLookDeltaY !== 0) {
      lookX = this.touchLookDeltaX * 0.0046 * this.sensitivity;
      lookY = this.touchLookDeltaY * 0.004 * this.sensitivity * (this.invertY ? -1 : 1);
      isMouseLook = true;
    }

    // Touch virtual joystick movement (iPad / Android tablet)
    if (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.05) {
      moveX = this.touchMoveX;
      moveY = this.touchMoveY;
    }

    // Xbox Left & Right Stick
    let padNavUp = false;
    let padNavDown = false;
    let padNavLeft = false;
    let padNavRight = false;

    if (gp) {
      const [lx, ly] = this.applyDeadzone(gp.axes[0] ?? 0, gp.axes[1] ?? 0, 0.16);
      if (Math.hypot(lx, ly) > 0.01) {
        moveX = lx;
        moveY = -ly; // Stick up is -1, forward is +1
      }

      const [rx, ry] = this.applyDeadzone(gp.axes[2] ?? 0, gp.axes[3] ?? 0, 0.16);
      if (Math.hypot(rx, ry) > 0.01) {
        // Radians per second
        lookX = rx * 2.9 * this.sensitivity;
        lookY = ry * 2.2 * this.sensitivity * (this.invertY ? -1 : 1);
        isMouseLook = false;
      }

      // Left stick click (L3 = button 10): Toggle Sprint (exact Minecraft Xbox)
      if (padJustPressed(10)) {
        this.sprintToggled = !this.sprintToggled;
      }
      if (moveY < 0.2) {
        this.sprintToggled = false;
      }

      // Right stick click (R3 = button 11): Toggle Sneak/Crouch (exact Minecraft Xbox)
      if (padJustPressed(11)) {
        this.crouchToggled = !this.crouchToggled;
      }

      // Menu axis navigation edge detection
      const axUp = (gp.axes[1] ?? 0) < -0.55;
      const axDown = (gp.axes[1] ?? 0) > 0.55;
      const axLeft = (gp.axes[0] ?? 0) < -0.55;
      const axRight = (gp.axes[0] ?? 0) > 0.55;
      padNavUp = axUp && !this.prevAxisNav.up;
      padNavDown = axDown && !this.prevAxisNav.down;
      padNavLeft = axLeft && !this.prevAxisNav.left;
      padNavRight = axRight && !this.prevAxisNav.right;
      this.prevAxisNav = { up: axUp, down: axDown, left: axLeft, right: axRight };
    }

    // Normalize keyboard diagonal
    const mLen = Math.hypot(moveX, moveY);
    if (mLen > 1) {
      moveX /= mLen;
      moveY /= mLen;
    }

    // Buttons (Xbox Minecraft layout + Keyboard fallback + Tablet touch controls)
    const jumpPressed = this.keyJustPressed('Space') || padJustPressed(0) || this.touchJumpQueued; // A
    const jumpHeld = this.keys.has('Space') || Boolean(padBtns[0]) || this.touchJumpQueued;
    const crouchHeld =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyC') ||
      Boolean(padBtns[1]) || // B button crouch
      this.crouchToggled || // R3 toggle crouch
      this.touchCrouchToggled; // Tablet Sigilo toggle
    const touchAutoSprint = this.touchMoveY > 0.85 && Math.abs(this.touchMoveX) < 0.45;
    const sprintHeld =
      !crouchHeld &&
      (this.keys.has('ControlLeft') ||
        this.keys.has('KeyQ') ||
        this.sprintToggled ||
        Boolean(padBtns[10]) ||
        touchAutoSprint);

    const attackPressed =
      (this.mouseDownLeft && !this.prevMouseDownLeft) ||
      (this.touchAttackHeld && !this.prevTouchAttackHeld) ||
      this.keyJustPressed('KeyJ') ||
      padJustPressed(7); // RT
    const attackHeld = this.mouseDownLeft || this.touchAttackHeld || Boolean(padBtns[7]);

    const aimHeld = this.mouseDownRight || this.touchAimHeld || Boolean(padBtns[6]); // LT
    const reloadPressed = this.keyJustPressed('KeyR') || padJustPressed(2) || this.touchReloadQueued; // X
    const useRationPressed =
      this.keyJustPressed('KeyE') || this.keyJustPressed('KeyH') || padJustPressed(3) || this.touchRationQueued; // Y

    // Hotbar cycling: LB (4) / RB (5), Mouse Wheel
    const slotPrevPressed = padJustPressed(4) || this.wheelDelta < 0;
    const slotNextPressed = padJustPressed(5) || this.wheelDelta > 0;

    // Shop 13s Gadget selection & activation (Xbox D-Pad Left/Right = select, D-Pad Down = activate; Keyboard 5..0)
    const gadgetPrevPressed = padJustPressed(14);
    const gadgetNextPressed = padJustPressed(15);
    const gadgetActivatePressed = padJustPressed(13);

    let slotDirect: number | null = this.touchSlotDirect;
    if (this.keyJustPressed('Digit1')) slotDirect = 0;
    if (this.keyJustPressed('Digit2')) slotDirect = 1;
    if (this.keyJustPressed('Digit3')) slotDirect = 2;
    if (this.keyJustPressed('Digit4')) slotDirect = 3;

    let gadgetDirect: number | null = null;
    if (this.keyJustPressed('Digit5')) gadgetDirect = 0;
    if (this.keyJustPressed('Digit6')) gadgetDirect = 1;
    if (this.keyJustPressed('Digit7')) gadgetDirect = 2;
    if (this.keyJustPressed('Digit8')) gadgetDirect = 3;
    if (this.keyJustPressed('Digit9')) gadgetDirect = 4;
    if (this.keyJustPressed('Digit0')) gadgetDirect = 5;
    if (this.keyJustPressed('KeyF')) gadgetDirect = 6;

    // Camera toggle: F5 / V / D-Pad Up (12) / View-Back (8) / Tablet Camera button
    const toggleCameraPressed =
      this.keyJustPressed('F5') ||
      this.keyJustPressed('KeyV') ||
      padJustPressed(12) ||
      padJustPressed(8) ||
      this.touchCameraQueued;

    // Pause: Esc / P / Menu-Start (9) / Tablet Pause button
    const pausePressed =
      this.keyJustPressed('Escape') || this.keyJustPressed('KeyP') || padJustPressed(9) || this.touchPauseQueued;

    // Menu controls
    const menuUp = this.keyJustPressed('ArrowUp') || this.keyJustPressed('KeyW') || padJustPressed(12) || padNavUp;
    const menuDown =
      this.keyJustPressed('ArrowDown') || this.keyJustPressed('KeyS') || padJustPressed(13) || padNavDown;
    const menuLeft =
      this.keyJustPressed('ArrowLeft') || this.keyJustPressed('KeyA') || padJustPressed(14) || padNavLeft;
    const menuRight =
      this.keyJustPressed('ArrowRight') || this.keyJustPressed('KeyD') || padJustPressed(15) || padNavRight;
    const menuConfirm = this.keyJustPressed('Enter') || this.keyJustPressed('Space') || padJustPressed(0);
    const menuBack = this.keyJustPressed('Escape') || padJustPressed(1);

    // Store prev frame states
    this.prevKeys = new Set(this.keys);
    this.prevMouseDownLeft = this.mouseDownLeft;
    this.prevTouchAttackHeld = this.touchAttackHeld;
    this.prevPadButtons = padBtns;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.touchLookDeltaX = 0;
    this.touchLookDeltaY = 0;
    this.wheelDelta = 0;
    this.touchJumpQueued = false;
    this.touchReloadQueued = false;
    this.touchRationQueued = false;
    this.touchCameraQueued = false;
    this.touchPauseQueued = false;
    this.touchSlotDirect = null;

    return {
      moveX,
      moveY,
      lookX,
      lookY,
      isMouseLook,
      jumpPressed,
      jumpHeld,
      crouchHeld,
      sprintHeld,
      attackPressed,
      attackHeld,
      aimHeld,
      reloadPressed,
      useRationPressed,
      slotPrevPressed,
      slotNextPressed,
      slotDirect,
      gadgetPrevPressed,
      gadgetNextPressed,
      gadgetActivatePressed,
      gadgetDirect,
      toggleCameraPressed,
      pausePressed,
      menuUp,
      menuDown,
      menuLeft,
      menuRight,
      menuConfirm,
      menuBack,
      gamepadConnected: Boolean(gp),
      gamepadName: gp?.id ?? ''
    };
  }
}
