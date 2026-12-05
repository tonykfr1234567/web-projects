/**
 * iPhone 16 Pro Max / 觸控裝置專用北歐霧面玻璃虛擬雙軸搖桿：
 * 獨立追蹤 pointerId，與右側畫面單指環視雙手並發完全不打架。
 */
export class VirtualJoystick {
  constructor(zoneElement, knobElement, onChange) {
    this.zone = zoneElement;
    this.knob = knobElement;
    this.onChange = onChange;

    this.activePointerId = null;
    this.centerX = 0;
    this.centerY = 0;
    this.maxRadius = 40;
    this.deadzone = 0.08;

    this._bindEvents();
  }

  setVisible(visible) {
    this.zone.classList.toggle('hidden', !visible);
    if (!visible) {
      this._reset();
    }
  }

  _reset() {
    this.activePointerId = null;
    this.zone.classList.remove('is-active');
    this.knob.style.transform = 'translate3d(0px, 0px, 0px)';
    if (this.onChange) {
      this.onChange(0, 0);
    }
  }

  _updateFromClientPoint(clientX, clientY) {
    const dx = clientX - this.centerX;
    const dy = clientY - this.centerY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);

    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;
    this.knob.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0px)`;

    const normMag = clampedDist / this.maxRadius;
    if (normMag < this.deadzone) {
      this.onChange?.(0, 0);
      return;
    }

    // 柔順二次曲線，輕推微調、推到底全速前進
    const scaled = (normMag - this.deadzone) / (1 - this.deadzone);
    const curved = scaled * (0.35 + 0.65 * scaled);
    const outX = (knobX / this.maxRadius) * (curved / normMag);
    // 螢幕上方 dy < 0 對應「向前走」正值
    const outY = -(knobY / this.maxRadius) * (curved / normMag);
    this.onChange?.(outX, outY);
  }

  _bindEvents() {
    this._onPointerDown = (e) => {
      if (this.activePointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();

      const base = this.zone.querySelector('.joystick-base') || this.zone;
      const rect = base.getBoundingClientRect();
      this.centerX = rect.left + rect.width * 0.5;
      this.centerY = rect.top + rect.height * 0.5;
      this.maxRadius = Math.max(28, rect.width * 0.38);

      this.activePointerId = e.pointerId;
      this.zone.classList.add('is-active');
      try {
        this.zone.setPointerCapture?.(e.pointerId);
      } catch {
        // 部分非標準觸控或自動化事件不支援 pointerCapture，安全略過
      }
      this._updateFromClientPoint(e.clientX, e.clientY);
    };

    this._onPointerMove = (e) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      this._updateFromClientPoint(e.clientX, e.clientY);
    };

    this._onPointerEnd = (e) => {
      if (e.pointerId !== this.activePointerId) return;
      e.stopPropagation();
      this._reset();
    };

    this.zone.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove, { passive: false });
    window.addEventListener('pointerup', this._onPointerEnd);
    window.addEventListener('pointercancel', this._onPointerEnd);
  }

  dispose() {
    this.zone.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerEnd);
    window.removeEventListener('pointercancel', this._onPointerEnd);
  }
}
