import { InputManager } from './input';

export type TouchModeSetting = 'auto' | 'on' | 'off';

// Multi-touch controller for iPad & Android tablets (Virtual Joystick + Drag Look + Tactical Buttons)
export class TouchController {
  private joyTouchId: number | null = null;
  private lookTouchId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;

  private joyBase: HTMLElement;
  private joyKnob: HTMLElement;
  private lookZone: HTMLElement;
  private btnAttack: HTMLElement;
  private btnJump: HTMLElement;
  private btnAim: HTMLElement;
  private btnCrouch: HTMLElement;
  private btnReload: HTMLElement;
  private btnRation: HTMLElement;
  private btnCam: HTMLElement;
  private btnPause: HTMLElement;

  private onFirstTouch?: () => void;

  constructor(
    private rootEl: HTMLElement,
    private input: InputManager,
    onFirstTouch?: () => void
  ) {
    this.onFirstTouch = onFirstTouch;
    this.joyBase = rootEl.querySelector('#touch-joy-base')!;
    this.joyKnob = rootEl.querySelector('#touch-joy-knob')!;
    this.lookZone = rootEl.querySelector('#touch-look-zone')!;
    this.btnAttack = rootEl.querySelector('#touch-btn-attack')!;
    this.btnJump = rootEl.querySelector('#touch-btn-jump')!;
    this.btnAim = rootEl.querySelector('#touch-btn-aim')!;
    this.btnCrouch = rootEl.querySelector('#touch-btn-crouch')!;
    this.btnReload = rootEl.querySelector('#touch-btn-reload')!;
    this.btnRation = rootEl.querySelector('#touch-btn-ration')!;
    this.btnCam = rootEl.querySelector('#touch-btn-cam')!;
    this.btnPause = rootEl.querySelector('#touch-btn-pause')!;

    this.bindJoystick();
    this.bindLookZone();
    this.bindButtons();
  }

  private bindJoystick() {
    const maxRadius = 46;

    const updateFromClient = (clientX: number, clientY: number) => {
      const rect = this.joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      // Normalize to -1..+1 (up on screen is negative dy -> moveY +1)
      this.input.setTouchMove(dx / maxRadius, -dy / maxRadius);
    };

    const resetJoy = () => {
      this.joyTouchId = null;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
      this.joyBase.classList.remove('active');
      this.input.setTouchMove(0, 0);
    };

    this.joyBase.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onFirstTouch?.();
        if (this.joyTouchId !== null) return;
        this.joyTouchId = e.pointerId;
        this.joyBase.setPointerCapture?.(e.pointerId);
        this.joyBase.classList.add('active');
        updateFromClient(e.clientX, e.clientY);
      },
      { passive: false }
    );

    this.joyBase.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== this.joyTouchId) return;
        e.preventDefault();
        updateFromClient(e.clientX, e.clientY);
      },
      { passive: false }
    );

    const endHandler = (e: PointerEvent) => {
      if (e.pointerId !== this.joyTouchId) return;
      e.preventDefault();
      resetJoy();
    };
    this.joyBase.addEventListener('pointerup', endHandler, { passive: false });
    this.joyBase.addEventListener('pointercancel', endHandler, { passive: false });
  }

  private bindLookZone() {
    this.lookZone.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'mouse' && !this.rootEl.classList.contains('force-visible')) return;
        e.preventDefault();
        this.onFirstTouch?.();
        if (this.lookTouchId !== null) return;
        this.lookTouchId = e.pointerId;
        this.lastLookX = e.clientX;
        this.lastLookY = e.clientY;
        this.lookZone.setPointerCapture?.(e.pointerId);
      },
      { passive: false }
    );

    this.lookZone.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== this.lookTouchId) return;
        e.preventDefault();
        const dx = e.clientX - this.lastLookX;
        const dy = e.clientY - this.lastLookY;
        this.lastLookX = e.clientX;
        this.lastLookY = e.clientY;
        this.input.addTouchLook(dx, dy);
      },
      { passive: false }
    );

    const endLook = (e: PointerEvent) => {
      if (e.pointerId !== this.lookTouchId) return;
      e.preventDefault();
      this.lookTouchId = null;
    };
    this.lookZone.addEventListener('pointerup', endLook, { passive: false });
    this.lookZone.addEventListener('pointercancel', endLook, { passive: false });
  }

  private bindHoldButton(el: HTMLElement, onChange: (held: boolean) => void) {
    let activeId: number | null = null;
    el.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onFirstTouch?.();
        activeId = e.pointerId;
        el.setPointerCapture?.(e.pointerId);
        el.classList.add('pressed');
        onChange(true);
      },
      { passive: false }
    );
    const release = (e: PointerEvent) => {
      if (activeId !== null && e.pointerId !== activeId) return;
      e.preventDefault();
      activeId = null;
      el.classList.remove('pressed');
      onChange(false);
    };
    el.addEventListener('pointerup', release, { passive: false });
    el.addEventListener('pointercancel', release, { passive: false });
  }

  private bindTapButton(el: HTMLElement, onTap: () => void) {
    el.addEventListener(
      'pointerdown',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onFirstTouch?.();
        el.classList.add('pressed');
        onTap();
      },
      { passive: false }
    );
    const release = () => el.classList.remove('pressed');
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }

  private bindButtons() {
    this.bindHoldButton(this.btnAttack, (held) => this.input.setTouchAttack(held));
    this.bindHoldButton(this.btnAim, (held) => this.input.setTouchAim(held));
    this.bindTapButton(this.btnJump, () => this.input.queueTouchJump());
    this.bindTapButton(this.btnCrouch, () => {
      const active = this.input.toggleTouchCrouch();
      this.btnCrouch.classList.toggle('toggled', active);
    });
    this.bindTapButton(this.btnReload, () => this.input.queueTouchReload());
    this.bindTapButton(this.btnRation, () => this.input.queueTouchRation());
    this.bindTapButton(this.btnCam, () => this.input.queueTouchCameraToggle());
    this.bindTapButton(this.btnPause, () => this.input.queueTouchPause());
  }

  public updateVisualState(opts: {
    visible: boolean;
    forceVisible: boolean;
    hasSocom: boolean;
    activeSlot: string;
    rations: number;
    crouching: boolean;
  }) {
    this.rootEl.classList.toggle('hidden', !opts.visible);
    this.rootEl.classList.toggle('force-visible', opts.forceVisible);
    this.btnCrouch.classList.toggle('toggled', opts.crouching);
    this.btnReload.classList.toggle('dim', !opts.hasSocom);
    this.btnRation.classList.toggle('dim', opts.rations <= 0);
    this.btnAttack.innerHTML =
      opts.activeSlot === 'grenade'
        ? '<span class="tb-ico">💣</span><span class="tb-lbl">GRANADA</span>'
        : opts.activeSlot === 'socom'
        ? '<span class="tb-ico">🔫</span><span class="tb-lbl">DISPARAR</span>'
        : opts.activeSlot === 'sword'
        ? '<span class="tb-ico">⚔️</span><span class="tb-lbl">ESPADA</span>'
        : '<span class="tb-ico">🥊</span><span class="tb-lbl">ATACAR</span>';
    this.btnAim.innerHTML =
      opts.activeSlot === 'sword'
        ? '<span class="tb-ico">🛡️</span><span class="tb-lbl">BLOQ</span>'
        : '<span class="tb-ico">🎯</span><span class="tb-lbl">MIRA</span>';
  }

  public reset() {
    this.joyTouchId = null;
    this.lookTouchId = null;
    this.joyKnob.style.transform = 'translate(0px, 0px)';
    this.joyBase.classList.remove('active');
    this.input.resetTouchState();
  }
}
