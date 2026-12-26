/* 원심방역단 — Web Audio API 동물별 울음소리 & 방역 효과음 엔진 */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.noiseBuffer = null;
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
      const sampleRate = this.ctx.sampleRate;
      const len = sampleRate * 1.0;
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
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
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      }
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

    // UI 클릭 / 배치
    playClick() {
      this._tone(520, 0.06, 'triangle', 0.1, 680);
    }

    playPlace() {
      this._tone(340, 0.09, 'sine', 0.14, 520);
      this._tone(680, 0.07, 'triangle', 0.08, 760, 0.03);
    }

    playSwap() {
      this._tone(420, 0.08, 'triangle', 0.11, 560);
      this._tone(560, 0.08, 'triangle', 0.11, 700, 0.06);
    }

    // 회전 포기 -> 특식 확정 육성
    playTrainBoost() {
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        this._tone(f, 0.18, 'triangle', 0.12, f * 1.03, i * 0.06);
      });
    }

    // 원심분리기 회전 시작
    playSpinStart(isHigh) {
      if (!this._canPlay()) return;
      const base = isHigh ? 140 : 100;
      const peak = isHigh ? 640 : 320;
      const dur = isHigh ? 1.6 : 1.4;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isHigh ? 'sawtooth' : 'triangle';

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isHigh ? 950 : 520, now);

      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(peak, now + dur * 0.45);
      osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isHigh ? 0.11 : 0.09, now + 0.18);
      gain.gain.setValueAtTime(isHigh ? 0.09 : 0.07, now + dur * 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    playRotorTick(speedRatio) {
      const freq = 260 + Math.min(1, speedRatio) * 340;
      this._tone(freq, 0.025, 'square', 0.035, freq * 0.7);
    }

    // ==================== 동물별 추출 울음소리! ====================
    // 돼지: 꿀꿀꿀꿀꿀 / 소: 모모모모모 / 닭: 꼬꼬꼬꼬꼬
    playAnimalExtract(farmId, stepIndex) {
      if (!this._canPlay()) return;
      const stepPitch = 1 + Math.min(5, stepIndex) * 0.065; // 추출 순서마다 살짝 높아지는 리듬감!

      if (farmId === 'pig') {
        this._playPigOink(stepPitch);
      } else if (farmId === 'cow') {
        this._playCowMoo(stepPitch);
      } else if (farmId === 'chicken') {
        this._playChickenCluck(stepPitch);
      } else {
        this._playCowMoo(stepPitch);
      }
    }

    // 🐷 돼지: "꿀-꿀!" (콧소리 포먼트 + 저음 피치 벤드 2연음)
    _playPigOink(pitchMult) {
      const now = this.ctx.currentTime;
      [0, 0.13].forEach((offset, idx) => {
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        const base = (idx === 0 ? 155 : 185) * pitchMult;
        osc.frequency.setValueAtTime(base * 0.85, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + 0.055);
        osc.frequency.exponentialRampToValueAtTime(base * 0.78, t + 0.115);

        filter.type = 'bandpass';
        filter.Q.setValueAtTime(4.2, t);
        filter.frequency.setValueAtTime(480 * pitchMult, t);
        filter.frequency.exponentialRampToValueAtTime(920 * pitchMult, t + 0.055);
        filter.frequency.exponentialRampToValueAtTime(380 * pitchMult, t + 0.115);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.13);

        // 살짝 킁킁 콧바람 노이즈
        this._noise(0.06, 700, 0.07, offset + 0.01, 'bandpass');
      });
    }

    // 🐮 소: "모~모~" (구수한 저음 비브라토 + 포먼트 '오/모' 모음 스윕)
    _playCowMoo(pitchMult) {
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

      // 구수한 목 울림 비브라토
      lfo.frequency.setValueAtTime(6.5, now);
      lfoGain.gain.setValueAtTime(4.5, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      // '음-모오~' 모음 포먼트 필터
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(3.2, now);
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(610 * pitchMult, now + 0.1);
      filter.frequency.exponentialRampToValueAtTime(390 * pitchMult, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.045);
      gain.gain.setValueAtTime(0.2, now + dur * 0.65);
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

    // 🐔 닭: "꼬-꼬!" (경쾌한 고음 2연타 피치 스냅 클럭)
    _playChickenCluck(pitchMult) {
      const now = this.ctx.currentTime;
      [0, 0.115].forEach((offset, idx) => {
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        const base = (idx === 0 ? 590 : 720) * pitchMult;
        osc.frequency.setValueAtTime(base * 0.78, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.52, t + 0.032);
        osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.095);

        filter.type = 'bandpass';
        filter.Q.setValueAtTime(2.8, t);
        filter.frequency.setValueAtTime(1350 * pitchMult, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);
      });
    }

    // 바이러스 추출 경고음
    playVirusPop() {
      this._tone(195, 0.24, 'sawtooth', 0.13, 105);
      this._tone(145, 0.28, 'square', 0.08, 90, 0.05);
    }

    // 바깥 링 폐기 소각
    playIncinerate() {
      this._noise(0.28, 900, 0.16, 0, 'bandpass');
      this._tone(180, 0.22, 'sawtooth', 0.12, 65);
    }

    // 고압 소독폭탄 폭발
    playBomb() {
      this._tone(150, 0.36, 'sine', 0.22, 36);
      this._noise(0.38, 650, 0.2, 0.02, 'lowpass');
      this._tone(420, 0.14, 'triangle', 0.08, 120, 0.04);
    }

    // 초유 발동
    playColostrum() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, 0.22, 'sine', 0.1, f * 1.02, i * 0.055);
      });
    }

    // 방역사 출동 사운드 (든든한 방역본부 출동 신호)
    playOfficerDispatch() {
      this._tone(587.33, 0.11, 'triangle', 0.13, 587.33, 0);
      this._tone(880, 0.22, 'triangle', 0.14, 880, 0.11);
    }

    // 전투 공격 / 피격 / 힐
    playAttack(kind) {
      if (kind === 'ranged') {
        this._tone(740, 0.07, 'triangle', 0.065, 460);
      } else if (kind === 'heal') {
        this._tone(660, 0.13, 'sine', 0.07, 880);
      } else {
        this._tone(210, 0.075, 'triangle', 0.085, 110);
      }
    }

    playEnemyHit() {
      this._tone(160, 0.07, 'square', 0.045, 95);
    }

    // 긴급 방역 5종 효과음
    playLime() {
      this._noise(0.55, 1600, 0.18, 0, 'highpass');
      this._noise(0.45, 600, 0.14, 0.05, 'bandpass');
    }

    playVaccine() {
      this._tone(480, 0.1, 'sine', 0.13, 980);
      this._tone(659.25, 0.25, 'triangle', 0.12, 659.25, 0.08);
      this._tone(880, 0.28, 'sine', 0.11, 1046.5, 0.13);
    }

    playBarricade() {
      this._tone(240, 0.12, 'square', 0.12, 160);
      this._tone(620, 0.14, 'sawtooth', 0.09, 620, 0.08);
      this._tone(460, 0.18, 'sawtooth', 0.09, 460, 0.18);
    }

    playDiagKit() {
      // 정밀 스캔 삐-삐-띡!
      this._tone(980, 0.07, 'sine', 0.12, 1180, 0);
      this._tone(1180, 0.07, 'sine', 0.12, 1380, 0.09);
      this._tone(1560, 0.18, 'triangle', 0.13, 1560, 0.18);
    }

    playSprayTruck() {
      // 고압 분무기 슈아아악 + 경적
      this._tone(360, 0.14, 'sawtooth', 0.1, 360, 0);
      this._tone(450, 0.16, 'sawtooth', 0.1, 450, 0.06);
      this._noise(0.6, 1200, 0.18, 0.1, 'bandpass');
    }

    // 웨이브 클리어 / 승리 / 패배
    playWaveClear() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this._tone(f, 0.26, 'triangle', 0.14, f, i * 0.09);
      });
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
      const times = [0, 0.09, 0.18, 0.28, 0.38, 0.48];
      notes.forEach((f, i) => {
        this._tone(f, i === 5 ? 0.5 : 0.18, 'triangle', 0.15, f, times[i]);
      });
    }

    playDefeat() {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((f, i) => {
        this._tone(f, 0.28, 'sawtooth', 0.09, f * 0.94, i * 0.16);
      });
    }

    playAlert() {
      this._tone(780, 0.1, 'square', 0.08, 600);
      this._tone(780, 0.1, 'square', 0.08, 600, 0.14);
    }
  }

  CQ.Audio = new SoundEngine();
})(window.CQ);
