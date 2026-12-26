/**
 * 雙端 360° 獨立多指虛擬雙軸搖桿：
 * 鎖定專屬 activePointerId（並具備 Touch + Mouse 相容回退），
 * 左手拇指 360° 推搖桿前進時，右手拇指可同時在右半畫面滑動轉視角或按蹲下／跳躍，完全零干擾。
 */
export class VirtualJoystick {
  constructor(zoneElement, knobElement, onChange) {
    this.zone = zoneElement;
    this.knob = knobElement;
    this.onChange = onChange;

    this.activePointerId = null;
    this.isActive = false;
    this.centerX = 0;
    this.centerY = 0;
    this.maxRadius = 40;
    this.deadzone = 0.08;
    this.outX = 0;
    this.outY = 0;

    this._dirEls = {};
    this._ensureVisualTicks();
    this._bindEvents();
  }

  _ensureVisualTicks() {
    if (!this.zone) return;
    const base = this.zone.querySelector('.joystick-base') || this.zone;
    if (!base.querySelector('.joystick-ring')) {
      const ring = document.createElement('div');
      ring.className = 'joystick-ring';
      ring.setAttribute('aria-hidden', 'true');
      base.insertBefore(ring, this.knob || base.firstChild);
    }
    let ticks = base.querySelector('.joystick-ticks');
    if (!ticks) {
      ticks = document.createElement('div');
      ticks.className = 'joystick-ticks';
      ticks.setAttribute('aria-hidden', 'true');
      ticks.innerHTML = [
        '<span class="joy-tick is-n" data-joy-dir="n">▲</span>',
        '<span class="joy-tick is-ne"></span>',
        '<span class="joy-tick is-e" data-joy-dir="e">▶</span>',
        '<span class="joy-tick is-se"></span>',
        '<span class="joy-tick is-s" data-joy-dir="s">▼</span>',
        '<span class="joy-tick is-sw"></span>',
        '<span class="joy-tick is-w" data-joy-dir="w">◀</span>',
        '<span class="joy-tick is-nw"></span>',
      ].join('');
      base.insertBefore(ticks, this.knob || base.firstChild);
    }
    this._dirEls = {
      n: ticks.querySelector('[data-joy-dir="n"]'),
      e: ticks.querySelector('[data-joy-dir="e"]'),
      s: ticks.querySelector('[data-joy-dir="s"]'),
      w: ticks.querySelector('[data-joy-dir="w"]'),
    };
  }

  _updateDirectionHighlights(outX, outY) {
    const threshold = 0.28;
    this._dirEls.n?.classList.toggle('is-lit', outY > threshold);
    this._dirEls.s?.classList.toggle('is-lit', outY < -threshold);
    this._dirEls.e?.classList.toggle('is-lit', outX > threshold);
    this._dirEls.w?.classList.toggle('is-lit', outX < -threshold);
  }

  setVisible(visible) {
    if (!this.zone) return;
    this.zone.classList.toggle('hidden', !visible);
    this.zone.setAttribute('aria-hidden', String(!visible));
    if (!visible && !document.body?.classList.contains('is-pure-gamepad')) {
      this._reset();
    }
  }

  _reset() {
    this.activePointerId = null;
    this.isActive = false;
    this.outX = 0;
    this.outY = 0;
    this.zone?.classList.remove('is-active');
    if (this.knob) {
      this.knob.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    this._updateDirectionHighlights(0, 0);
    this.onChange?.(0, 0);
  }

  _captureBaseMetrics() {
    const base = this.zone.querySelector('.joystick-base') || this.zone;
    const rect = base.getBoundingClientRect();
    this.centerX = rect.left + rect.width * 0.5;
    this.centerY = rect.top + rect.height * 0.5;
    this.maxRadius = Math.max(26, rect.width * 0.38);
  }

  _updateFromClientPoint(clientX, clientY) {
    const dx = clientX - this.centerX;
    const dy = clientY - this.centerY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);

    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;
    if (this.knob) {
      this.knob.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0px)`;
    }

    const normMag = clampedDist / this.maxRadius;
    if (normMag < this.deadzone) {
      this.outX = 0;
      this.outY = 0;
      this._updateDirectionHighlights(0, 0);
      this.onChange?.(0, 0);
      return;
    }

    // 柔順二次曲線，輕推微調、推到底全速 360° 前進
    const scaled = (normMag - this.deadzone) / (1 - this.deadzone);
    const curved = scaled * (0.35 + 0.65 * scaled);
    const outX = (knobX / this.maxRadius) * (curved / normMag);
    // 螢幕上方 dy < 0 對應「向前走」正值
    const outY = -(knobY / this.maxRadius) * (curved / normMag);

    this.outX = outX;
    this.outY = outY;
    this._updateDirectionHighlights(outX, outY);
    this.onChange?.(outX, outY);
  }

  _bindEvents() {
    if (!this.zone) return;

    this._onWindowBlur = () => {
      if (this.isActive) this._reset();
    };

    if (typeof window !== 'undefined' && 'PointerEvent' in window) {
      this._onPointerDown = (e) => {
        if (this.activePointerId !== null) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        this._captureBaseMetrics();
        this.activePointerId = e.pointerId;
        this.isActive = true;
        this.zone.classList.add('is-active');
        try {
          this.zone.setPointerCapture?.(e.pointerId);
        } catch {
          // 部分自動化環境不支援 setPointerCapture，安全略過
        }
        this._updateFromClientPoint(e.clientX, e.clientY);
      };

      this._onPointerMove = (e) => {
        if (e.pointerId !== this.activePointerId) return;
        e.preventDefault();
        this._updateFromClientPoint(e.clientX, e.clientY);
      };

      this._onPointerEnd = (e) => {
        if (e.pointerId !== this.activePointerId) return;
        try {
          if (this.zone.hasPointerCapture?.(e.pointerId)) {
            this.zone.releasePointerCapture(e.pointerId);
          }
        } catch {
          // 安全略過
        }
        this._reset();
      };

      this.zone.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove, { passive: false });
      window.addEventListener('pointerup', this._onPointerEnd);
      window.addEventListener('pointercancel', this._onPointerEnd);
      window.addEventListener('blur', this._onWindowBlur);
      return;
    }

    // 向下相容舊式 Touch + Mouse 環境
    this._onTouchStart = (e) => {
      if (this.activePointerId !== null) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      e.preventDefault();
      e.stopPropagation();
      this._captureBaseMetrics();
      this.activePointerId = `t_${touch.identifier}`;
      this.isActive = true;
      this.zone.classList.add('is-active');
      this._updateFromClientPoint(touch.clientX, touch.clientY);
    };

    this._onTouchMove = (e) => {
      if (typeof this.activePointerId !== 'string' || !this.activePointerId.startsWith('t_')) return;
      const id = Number(this.activePointerId.slice(2));
      const touch = Array.from(e.changedTouches).find((t) => t.identifier === id);
      if (!touch) return;
      e.preventDefault();
      this._updateFromClientPoint(touch.clientX, touch.clientY);
    };

    this._onTouchEnd = (e) => {
      if (typeof this.activePointerId !== 'string' || !this.activePointerId.startsWith('t_')) return;
      const id = Number(this.activePointerId.slice(2));
      const matched = Array.from(e.changedTouches).some((t) => t.identifier === id);
      if (matched) this._reset();
    };

    this._onMouseDown = (e) => {
      if (this.activePointerId !== null || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this._captureBaseMetrics();
      this.activePointerId = 'mouse';
      this.isActive = true;
      this.zone.classList.add('is-active');
      this._updateFromClientPoint(e.clientX, e.clientY);
    };

    this._onMouseMove = (e) => {
      if (this.activePointerId !== 'mouse') return;
      e.preventDefault();
      this._updateFromClientPoint(e.clientX, e.clientY);
    };

    this._onMouseUp = () => {
      if (this.activePointerId === 'mouse') this._reset();
    };

    this.zone.addEventListener('touchstart', this._onTouchStart, { passive: false });
    window.addEventListener('touchmove', this._onTouchMove, { passive: false });
    window.addEventListener('touchend', this._onTouchEnd);
    window.addEventListener('touchcancel', this._onTouchEnd);
    this.zone.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onWindowBlur);
  }

  dispose() {
    if (!this.zone) return;
    if (this._onPointerDown) {
      this.zone.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerEnd);
      window.removeEventListener('pointercancel', this._onPointerEnd);
    }
    if (this._onTouchStart) {
      this.zone.removeEventListener('touchstart', this._onTouchStart);
      window.removeEventListener('touchmove', this._onTouchMove);
      window.removeEventListener('touchend', this._onTouchEnd);
      window.removeEventListener('touchcancel', this._onTouchEnd);
      this.zone.removeEventListener('mousedown', this._onMouseDown);
      window.removeEventListener('mousemove', this._onMouseMove);
      window.removeEventListener('mouseup', this._onMouseUp);
    }
    if (this._onWindowBlur) {
      window.removeEventListener('blur', this._onWindowBlur);
    }
  }
}
