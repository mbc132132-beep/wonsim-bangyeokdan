/* 원심방역단 2.0 — Web Audio API (꾹 눌러 가속 연속 모터음, 시험관 파손, 층 분리 반전, 소 울음소리) */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.noiseBuffer = null;
      this.motorNodes = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this._buildNoiseBuffer();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < sr; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }

    toggle() {
      this.enabled = !this.enabled;
      if (!this.enabled) this.stopHoldMotor();
      else {
        this.init();
        this.playClick();
      }
      return this.enabled;
    }

    _canPlay() {
      if (!this.enabled) return false;
      this.init();
      return !!this.ctx;
    }

    _tone(freq, dur, type = 'sine', gainVal = 0.14, slideTo = null, delay = 0) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    _noise(dur, filterFreq, gainVal = 0.14, delay = 0, filterType = 'bandpass') {
      if (!this._canPlay() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    // ==================== 꾹 눌러 가속 연속 모터 신스 ====================
    startHoldMotor() {
      if (!this._canPlay()) return;
      this.stopHoldMotor();
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, now);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(10, now);
      lfoGain.gain.setValueAtTime(0, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.08);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      lfo.start(now);

      this.motorNodes = { osc, lfo, lfoGain, filter, gain };
    }

    updateHoldMotor(rpmRatio, stressRatio) {
      if (!this.motorNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = 95 + rpmRatio * 520;
      this.motorNodes.osc.frequency.setTargetAtTime(freq, now, 0.04);
      this.motorNodes.filter.frequency.setTargetAtTime(380 + rpmRatio * 1400, now, 0.05);
      // 비대칭·위험 구간일수록 거친 떨림(진동) 증가!
      this.motorNodes.lfo.frequency.setTargetAtTime(12 + stressRatio * 26, now, 0.05);
      this.motorNodes.lfoGain.gain.setTargetAtTime(stressRatio * 24, now, 0.05);
      this.motorNodes.gain.gain.setTargetAtTime(0.08 + rpmRatio * 0.06, now, 0.05);
    }

    stopHoldMotor() {
      if (!this.motorNodes) return;
      try {
        const now = this.ctx ? this.ctx.currentTime : 0;
        this.motorNodes.gain.gain.cancelScheduledValues(now);
        this.motorNodes.gain.gain.setTargetAtTime(0.0001, now, 0.04);
        const nodes = this.motorNodes;
        setTimeout(() => {
          try { nodes.osc.stop(); nodes.lfo.stop(); } catch (_) {}
        }, 140);
      } catch (_) {}
      this.motorNodes = null;
    }

    // 시험관 유리 파손음!
    playShatter() {
      this.stopHoldMotor();
      this._noise(0.32, 3200, 0.24, 0, 'highpass');
      this._tone(1600, 0.09, 'triangle', 0.14, 420, 0);
      this._tone(2100, 0.11, 'sine', 0.12, 680, 0.04);
      this._tone(150, 0.28, 'sawtooth', 0.14, 65, 0.02);
    }

    // 시험관 장착/해제 유리 딸깍
    playTubeLoad(isLoad) {
      if (isLoad) {
        this._tone(680, 0.055, 'sine', 0.12, 920);
        this._tone(1100, 0.04, 'triangle', 0.06, 1250, 0.02);
      } else {
        this._tone(640, 0.055, 'sine', 0.09, 430);
      }
    }

    // 층 분리 공개 사운드 (흰 -> 파랑 -> 금색 -> 보라 변이!)
    playRevealLayer(tier) {
      if (tier === 'common') {
        this._tone(440, 0.14, 'triangle', 0.12, 480);
      } else if (tier === 'rare') {
        this._tone(523.25, 0.14, 'triangle', 0.13, 659.25);
        this._tone(659.25, 0.18, 'sine', 0.1, 659.25, 0.06);
      } else if (tier === 'legend') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this._tone(f, 0.24, 'triangle', 0.14, f * 1.01, i * 0.055);
        });
      } else if (tier === 'mutant') {
        // 찌릿! 변이 개체 전기 화음!
        this._tone(220, 0.18, 'sawtooth', 0.11, 880, 0);
        [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
          this._tone(f, 0.28, 'triangle', 0.14, f * 1.03, 0.05 + i * 0.055);
        });
      }
    }

    // 파랑 -> 금색 승급 반전!!
    playUpgradeTwist() {
      this._tone(440, 0.12, 'sawtooth', 0.1, 880, 0);
      this._tone(880, 0.26, 'triangle', 0.16, 1318.5, 0.08);
      this._tone(1046.5, 0.3, 'sine', 0.14, 1046.5, 0.12);
    }

    // 소 울음소리 "모~모~"
    playCowMoo(pitchMult = 1) {
      if (!this._canPlay()) return;
      const now = this.ctx.currentTime;
      const dur = 0.36;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      const base = 118 * pitchMult;
      osc.type = 'sawtooth';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(base * 0.92, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + dur);

      osc2.frequency.setValueAtTime(base * 1.98, now);
      osc2.frequency.exponentialRampToValueAtTime(base * 2.2, now + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(base * 1.75, now + dur);

      lfo.frequency.setValueAtTime(6.5, now);
      lfoGain.gain.setValueAtTime(4.5, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.Q.setValueAtTime(3.2, now);
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(610 * pitchMult, now + 0.1);
      filter.frequency.exponentialRampToValueAtTime(390 * pitchMult, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.045);
      gain.gain.setValueAtTime(0.18, now + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc2.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      osc2.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
    }

    playClick() { this._tone(520, 0.06, 'triangle', 0.1, 680); }
    playPlace() { this._tone(340, 0.09, 'sine', 0.14, 520); this._tone(680, 0.07, 'triangle', 0.08, 760, 0.03); }
    playSwap() { this._tone(420, 0.08, 'triangle', 0.11, 560); this._tone(560, 0.08, 'triangle', 0.11, 700, 0.06); }
    playRotorTick(sp) { const f = 260 + Math.min(1, sp) * 340; this._tone(f, 0.022, 'square', 0.03, f * 0.7); }
    playVirusPop() { this._tone(195, 0.24, 'sawtooth', 0.13, 105); this._tone(145, 0.28, 'square', 0.08, 90, 0.05); }
    playBomb() { this._tone(150, 0.36, 'sine', 0.22, 36); this._noise(0.38, 650, 0.2, 0.02, 'lowpass'); }
    playColostrum() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.22, 'sine', 0.1, f * 1.02, i * 0.055)); }
    playOfficerDispatch() { this._tone(587.33, 0.11, 'triangle', 0.13, 587.33, 0); this._tone(880, 0.22, 'triangle', 0.14, 880, 0.11); }
    playTrainBoost() { [440, 554.37, 659.25, 880].forEach((f, i) => this._tone(f, 0.18, 'triangle', 0.12, f * 1.03, i * 0.06)); }
    playAttack(kind) {
      if (kind === 'lightning') { this._tone(980, 0.09, 'sawtooth', 0.09, 320); }
      else if (kind === 'ranged') { this._tone(740, 0.07, 'triangle', 0.065, 460); }
      else if (kind === 'heal') { this._tone(660, 0.13, 'sine', 0.07, 880); }
      else { this._tone(210, 0.075, 'triangle', 0.085, 110); }
    }
    playEnemyHit() { this._tone(160, 0.07, 'square', 0.045, 95); }
    playLime() { this._noise(0.55, 1600, 0.18, 0, 'highpass'); this._noise(0.45, 600, 0.14, 0.05, 'bandpass'); }
    playVaccine() { this._tone(480, 0.1, 'sine', 0.13, 980); this._tone(659.25, 0.25, 'triangle', 0.12, 659.25, 0.08); this._tone(880, 0.28, 'sine', 0.11, 1046.5, 0.13); }
    playBarricade() { this._tone(240, 0.12, 'square', 0.12, 160); this._tone(620, 0.14, 'sawtooth', 0.09, 620, 0.08); }
    playDiagKit() { this._tone(980, 0.07, 'sine', 0.12, 1180, 0); this._tone(1180, 0.07, 'sine', 0.12, 1380, 0.09); this._tone(1560, 0.18, 'triangle', 0.13, 1560, 0.18); }
    playSprayTruck() { this._tone(360, 0.14, 'sawtooth', 0.1, 360, 0); this._noise(0.6, 1200, 0.18, 0.1, 'bandpass'); }
    playWaveClear() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.26, 'triangle', 0.14, f, i * 0.09)); }
    playVictory() { [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, i === 5 ? 0.5 : 0.18, 'triangle', 0.15, f, [0, 0.09, 0.18, 0.28, 0.38, 0.48][i])); }
    playDefeat() { [392, 349.23, 311.13, 261.63].forEach((f, i) => this._tone(f, 0.28, 'sawtooth', 0.09, f * 0.94, i * 0.16)); }
    playAlert() { this._tone(780, 0.1, 'square', 0.08, 600); this._tone(780, 0.1, 'square', 0.08, 600, 0.14); }
  }

  CQ.Audio = new SoundEngine();
})(window.CQ);
