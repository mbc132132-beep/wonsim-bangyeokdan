/* 원심방역단 — 3중 궤도 원심분리기 엔진 (항목 클릭 설명, 고속/저속 리스크, 동물 소리 추출) */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a <= -Math.PI) a += Math.PI * 2;
    return a;
  }

  function angleDistFromTop(worldAngle) {
    return Math.abs(normalizeAngle(worldAngle + Math.PI / 2));
  }

  class CentrifugeController {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 220;
      this.height = 220;
      this.dpr = window.devicePixelRatio || 1;

      this.farmId = 'cow';
      this.waveNum = 1;
      this.rpmMode = 'high'; // 'low' | 'high'
      this.modules = new Set();

      this.samples = [];
      this.selectedSampleId = null;
      this.rotorAngle = 0;
      this.state = 'idle'; // 'idle' | 'spinning' | 'resolving'

      this.spinStartAngle = 0;
      this.spinTargetAngle = 0;
      this.spinElapsed = 0;
      this.spinDuration = 1.65;
      this.lastTickSector = -1;

      this.colostrumGlow = 0;
      this.particles = [];
      this.floatBadges = []; // 로터 위 '꿀꿀!', '모모!', '꼬꼬!' 팝 텍스트
      this.popFlash = 0;
      this.time = 0;
      this.pendingTimers = [];

      // 콜백
      this.onWasteDiscarded = null;
      this.onSampleExtracted = null;
      this.onSpinComplete = null;
      this.onStatusChange = null;
      this.onSampleInspect = null;
    }

    resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      const nextW = Math.min(1000, Math.round(rect.width));
      const nextH = Math.min(1000, Math.round(rect.height));
      const targetW = Math.round(nextW * this.dpr);
      const targetH = Math.round(nextH * this.dpr);
      if (this.canvas.width === targetW && this.canvas.height === targetH && this.width === nextW && this.height === nextH) {
        return;
      }
      this.width = nextW;
      this.height = nextH;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    clearTimers() {
      this.pendingTimers.forEach((id) => clearTimeout(id));
      this.pendingTimers = [];
    }

    configure(farmId, waveNum, modulesSet) {
      this.clearTimers();
      this.farmId = farmId;
      this.waveNum = waveNum;
      this.modules = modulesSet;
      this.state = 'idle';
      this.selectedSampleId = null;
      this.particles = [];
      this.floatBadges = [];
      this.generateSamples();
    }

    setRpmMode(mode) {
      if (this.state !== 'idle') return false;
      this.rpmMode = mode;
      CQ.Audio.playClick();
      return true;
    }

    triggerColostrumAura() {
      this.colostrumGlow = 1.0;
    }

    getExtractHalfAngle() {
      const deg = this.modules.has('wide_pipette') ? 135 : 90;
      return (deg * Math.PI) / 360;
    }

    _getGeom() {
      const cx = this.width / 2;
      const cy = this.height / 2 - 2;
      const maxR = Math.min(this.width, this.height) * 0.435;
      const sampleR = Math.max(10.5, Math.min(13.8, maxR * 0.155));
      return { cx, cy, maxR, sampleR };
    }

    // 로터 위 샘플 클릭/터치 히트 테스트!
    hitTestSample(px, py) {
      if (this.state !== 'idle') return null;
      const { cx, cy, maxR, sampleR } = this._getGeom();
      let best = null;
      let bestD = sampleR + 10; // 터치 친화적 넉넉한 히트 영역

      for (let i = 0; i < this.samples.length; i++) {
        const s = this.samples[i];
        if (s.popped || s.discarded) continue;
        const ang = this.rotorAngle + s.baseAngle;
        const rad = maxR * s.ringRatio;
        const sx = cx + Math.cos(ang) * rad;
        const sy = cy + Math.sin(ang) * rad;
        const d = Math.hypot(px - sx, py - sy);
        if (d <= bestD) {
          bestD = d;
          best = s;
        }
      }
      return best;
    }

    selectSample(sample) {
      this.selectedSampleId = sample ? sample.id : null;
      if (this.onSampleInspect) {
        this.onSampleInspect(sample || null);
      }
    }

    // 샘플 클릭 시 표시할 상세 설명 생성
    describeSample(sample) {
      if (!sample) return null;
      const weightText = sample.weight === 'light'
        ? '🪶 가벼움'
        : (sample.weight === 'heavy' ? '🪨 무거움' : '⚖️ 보통');
      const weightTone = sample.weight === 'light'
        ? 'bg-sky-600'
        : (sample.weight === 'heavy' ? 'bg-rose-600' : 'bg-slate-600');

      let lowOutcome = '';
      let highOutcome = '';
      let desc = '';

      if (sample.kind === 'unit') {
        const tpl = CQ.DATA.UNITS[sample.unitId];
        const spawnNote = tpl.spawnCount > 1 ? ` (${tpl.spawnCount}마리 동시 출격)` : '';
        desc = `${tpl.roleIcon} ${tpl.role}${spawnNote} · 기본 HP ${tpl.maxHp} / 공 ${tpl.atk} (개체별 ±15% 편차 & 등급 적용!)`;
        if (sample.weight === 'heavy') {
          lowOutcome = '⚡1 저속: 안전 추출! (일반~우수 위주)';
          highOutcome = '⚡2 고속: ⚠️ 바깥 폐기 링으로 폐기 위험!';
        } else if (sample.weight === 'light') {
          lowOutcome = '⚡1 저속: 중간 링 안전 추출 (레어 3%)';
          highOutcome = '⚡2 고속: 👑안쪽 링 결집! 특급 레어 55%+ & 스탯 +25%!';
        } else {
          lowOutcome = '⚡1 저속: 안전 추출 (일반~우수 위주)';
          highOutcome = '⚡2 고속: 👑특급 레어 확률 55%+ 고농축 추출!';
        }
      } else if (sample.kind === 'bomb') {
        desc = '추출 즉시 다가올 적 전체에 강력한 광역 소독 폭발 피해(56~78)를 입힙니다!';
        if (sample.weight === 'light') {
          lowOutcome = '⚡1 저속: 중간 링 유지 (56 광역 피해)';
          highOutcome = '⚡2 고속: ✨ 초경량 안쪽 링 결집 78 대폭발!';
        } else {
          lowOutcome = '⚡1 저속: ✅ 안전 유지 → 폭발 추출 가능!';
          highOutcome = '⚡2 고속: ⚠️ 바깥 링 폐기 (소각로 유물 시 피해)';
        }
      } else {
        desc = sample.weight === 'medium'
          ? '3웨이브 이후 출현하는 ⚖️변이 바이러스! 중금속 응집제 유물이 없으면 고속에서도 잔류합니다.'
          : '12시 존에서 추출되면 적 병균 1마리 증원 + 아군 1마리 오염 피해가 발생합니다!';
        if (sample.weight === 'heavy') {
          lowOutcome = '⚡1 저속: ⚠️ 중간 링 잔류 (유출 시 소규모 증원)';
          highOutcome = '⚡2 고속: ✅ 바깥 링 안전 폐기! (돼지농가 소각)';
        } else {
          lowOutcome = '⚡1 저속: ⚠️ 중간 링 잔류';
          highOutcome = '⚡2 고속: ⚠️ 변이균(⚖️)! 고속에서도 잔류 위험!';
        }
      }

      return {
        icon: sample.icon,
        title: sample.fullTitle || sample.label,
        weightText,
        weightTone,
        desc,
        lowOutcome,
        highOutcome
      };
    }

    // 10개 샘플 생성 (🪨대형 탱커 + 🔥폭탄 + 🦠바이러스 + ⚖️/🪶 가축 균형 인터리빙)
    generateSamples() {
      const farm = CQ.DATA.FARMS[this.farmId];
      const unitPool = farm.units;
      const hasHeavyMetal = this.modules.has('heavy_metal');
      const hasUltralightBomb = this.modules.has('ultralight_bomb');

      const heavyBucket = [];
      const normalBucket = [];

      // 1) 🔥 고압 소독폭탄 1~2개
      const bombCount = 2;
      for (let i = 0; i < bombCount; i++) {
        const weight = hasUltralightBomb ? 'light' : 'heavy';
        const sample = {
          kind: 'bomb',
          label: '소독폭탄',
          fullTitle: hasUltralightBomb ? '초경량 소독폭탄' : '고압 소독폭탄',
          icon: '🔥',
          weight,
          bgColor: '#ea580c',
          borderColor: '#fed7aa'
        };
        if (weight === 'heavy') heavyBucket.push(sample);
        else normalBucket.push(sample);
      }

      // 2) 🦠 바이러스 (2~3개, 3웨이브부터 변이균 1개 ⚖️)
      const virusCount = (this.farmId === 'pig' || this.waveNum >= 3) ? 3 : 2;
      for (let i = 0; i < virusCount; i++) {
        const isMediumMutant = (!hasHeavyMetal && this.waveNum >= 3 && i === 0);
        const weight = isMediumMutant ? 'medium' : 'heavy';
        const sample = {
          kind: 'virus',
          label: isMediumMutant ? '변이균' : '바이러스',
          fullTitle: isMediumMutant ? '변이 병원균 (⚖️)' : '고위험 바이러스',
          icon: '🦠',
          weight,
          bgColor: isMediumMutant ? '#7e22ce' : '#991b1b',
          borderColor: isMediumMutant ? '#e9d5ff' : '#fca5a5'
        };
        if (weight === 'heavy') heavyBucket.push(sample);
        else normalBucket.push(sample);
      }

      // 3) 🐮🐷🐔 가축 샘플 채우기 (총 10개)
      const totalSlots = 10;
      const unitNeeded = totalSlots - heavyBucket.length - normalBucket.length;

      for (let i = 0; i < unitNeeded; i++) {
        let unitId;
        if (i < unitPool.length) {
          // 각 품종 최소 1개 보장 (대형 탱커 🪨 포함!)
          unitId = unitPool[i];
        } else if (this.farmId === 'chicken') {
          const r = Math.random();
          if (r < 0.5) unitId = 'chicken_chick';
          else if (r < 0.8) unitId = 'chicken_native';
          else unitId = 'chicken_broiler';
        } else {
          unitId = unitPool[Math.floor(Math.random() * unitPool.length)];
        }

        const tpl = CQ.DATA.UNITS[unitId];
        const sample = {
          kind: 'unit',
          unitId,
          label: tpl.name.split(' ').pop(),
          fullTitle: tpl.name,
          icon: this._unitEmoji(unitId),
          weight: tpl.weight,
          bgColor: tpl.weight === 'light' ? '#0284c7' : (tpl.weight === 'heavy' ? '#b45309' : '#15803d'),
          borderColor: tpl.weight === 'light' ? '#bae6fd' : (tpl.weight === 'heavy' ? '#fde68a' : '#bbf7d0')
        };
        if (sample.weight === 'heavy') heavyBucket.push(sample);
        else normalBucket.push(sample);
      }

      this._shuffle(heavyBucket);
      this._shuffle(normalBucket);

      // 인터리빙 배치 (고속 시에도 90° 존에 보통/가벼움 샘플이 골고루 걸리도록)
      const ordered = [];
      let hi = 0;
      let ni = 0;
      for (let slot = 0; slot < totalSlots; slot++) {
        if (slot % 2 === 1 && hi < heavyBucket.length) {
          ordered.push(heavyBucket[hi++]);
        } else if (ni < normalBucket.length) {
          ordered.push(normalBucket[ni++]);
        } else if (hi < heavyBucket.length) {
          ordered.push(heavyBucket[hi++]);
        }
      }

      this.samples = ordered.map((s, idx) => {
        const baseAngle = (idx / totalSlots) * Math.PI * 2;
        const restR = s.weight === 'light' ? 0.50 : (s.weight === 'heavy' ? 0.67 : 0.60);
        return {
          ...s,
          id: idx,
          baseAngle,
          ringRatio: restR,
          startRingRatio: restR,
          targetRingRatio: restR,
          finalRing: 'middle',
          popped: false,
          discarded: false,
          popAnim: 0
        };
      });
    }

    _unitEmoji(unitId) {
      const map = {
        cow_hanwoo: '🐂',
        cow_holstein: '🐄',
        cow_black: '🐃',
        pig_pink: '🐷',
        pig_black: '🐗',
        pig_mini: '🐖',
        chicken_native: '🐓',
        chicken_broiler: '🐔',
        chicken_chick: '🐥'
      };
      return map[unitId] || '🐾';
    }

    _animalCryText(farmId) {
      if (farmId === 'pig') return '꿀꿀!';
      if (farmId === 'cow') return '모~모!';
      return '꼬꼬!';
    }

    _shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }

    spin() {
      if (this.state !== 'idle') return false;
      this.selectSample(null);
      this.state = 'spinning';
      this.spinElapsed = 0;
      const isHigh = this.rpmMode === 'high';
      this.spinDuration = isHigh ? 1.65 : 1.45;
      this.spinStartAngle = this.rotorAngle;

      const fullTurns = isHigh ? (5 + Math.random() * 1.5) : (2.6 + Math.random() * 1.1);
      this.spinTargetAngle = this.spinStartAngle + fullTurns * Math.PI * 2 + Math.random() * Math.PI * 2;
      this.lastTickSector = Math.floor(this.rotorAngle / (Math.PI / 5));

      this.samples.forEach((s) => {
        s.startRingRatio = s.ringRatio;
        s.popped = false;
        s.discarded = false;
        s.popAnim = 0;

        if (isHigh) {
          if (s.weight === 'light') {
            s.finalRing = 'inner';
            s.targetRingRatio = 0.34;
          } else if (s.weight === 'heavy') {
            // 🪨 무거움(바이러스 + 대형 탱커 + 소독폭탄) 모두 바깥 폐기 링으로!
            s.finalRing = 'outer';
            s.targetRingRatio = 0.87;
          } else {
            s.finalRing = 'middle';
            s.targetRingRatio = 0.61;
          }
        } else {
          // 저속: 대형 탱커·소독폭탄 유지, 단 바이러스도 중간 링에 잔류!
          if (s.weight === 'light') {
            s.finalRing = 'middle';
            s.targetRingRatio = 0.56;
          } else if (s.weight === 'heavy') {
            s.finalRing = 'middle';
            s.targetRingRatio = 0.64;
          } else {
            s.finalRing = 'middle';
            s.targetRingRatio = 0.60;
          }
        }
      });

      CQ.Audio.playSpinStart(isHigh);
      if (this.onStatusChange) {
        this.onStatusChange(isHigh ? '⚡ 3000 RPM 고속 회전! 🪨무거움 폐기 중…' : '🐢 1000 RPM 저속 회전! 탱커·폭탄 유지 중…');
      }
      return true;
    }

    update(dt) {
      this.time += dt;
      if (this.colostrumGlow > 0) this.colostrumGlow = Math.max(0, this.colostrumGlow - dt * 0.4);
      if (this.popFlash > 0) this.popFlash = Math.max(0, this.popFlash - dt * 2.5);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatBadges.length - 1; i >= 0; i--) {
        const fb = this.floatBadges[i];
        fb.y -= 26 * dt;
        fb.life -= dt;
        if (fb.life <= 0) this.floatBadges.splice(i, 1);
      }

      this.samples.forEach((s) => {
        if (s.popAnim > 0) s.popAnim = Math.max(0, s.popAnim - dt * 2.8);
      });

      if (this.state === 'spinning') {
        this.spinElapsed += dt;
        const t = Math.min(1, this.spinElapsed / this.spinDuration);
        const ease = 1 - Math.pow(1 - t, 3);
        const prevAngle = this.rotorAngle;
        this.rotorAngle = this.spinStartAngle + (this.spinTargetAngle - this.spinStartAngle) * ease;

        const radialEase = Math.min(1, t / 0.62);
        const smoothRad = radialEase * radialEase * (3 - 2 * radialEase);
        this.samples.forEach((s) => {
          s.ringRatio = s.startRingRatio + (s.targetRingRatio - s.startRingRatio) * smoothRad;
        });

        const sector = Math.floor(this.rotorAngle / (Math.PI / 5));
        if (sector !== this.lastTickSector) {
          this.lastTickSector = sector;
          const speedRatio = Math.min(1, Math.abs(this.rotorAngle - prevAngle) / (dt * 24 + 0.001));
          CQ.Audio.playRotorTick(speedRatio);
        }

        if (t >= 1) {
          this.rotorAngle = normalizeAngle(this.spinTargetAngle);
          this._beginResolve();
        }
      }
    }

    _getSamplePos(sample) {
      const { cx, cy, maxR } = this._getGeom();
      const ang = this.rotorAngle + sample.baseAngle;
      return {
        x: cx + Math.cos(ang) * maxR * sample.ringRatio,
        y: cy + Math.sin(ang) * maxR * sample.ringRatio
      };
    }

    _spawnRingParticles(sample, color, count = 12) {
      const { x, y } = this._getSamplePos(sample);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 80;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 2.5 + Math.random() * 3.5,
          color,
          life: 0.42 + Math.random() * 0.28,
          maxLife: 0.7
        });
      }
    }

    _spawnFloatBadge(sample, text, color) {
      const { x, y } = this._getSamplePos(sample);
      this.floatBadges.push({ x, y: y - 10, text, color, life: 0.95, maxLife: 0.95 });
    }

    _beginResolve() {
      this.state = 'resolving';
      const halfAngle = this.getExtractHalfAngle();

      // 1) 바깥 폐기 링 처리 (바이러스, 대형 탱커, 폭탄)
      const discarded = this.samples.filter((s) => s.finalRing === 'outer');
      let startDelay = 160;

      if (discarded.length > 0) {
        discarded.forEach((s) => {
          s.discarded = true;
          this._spawnRingParticles(s, s.kind === 'unit' ? '#f87171' : '#fb923c', 10);
          if (s.kind === 'unit') {
            this._spawnFloatBadge(s, '폐기됨!', '#fca5a5');
          }
        });
        CQ.Audio.playIncinerate();
        const lostTanks = discarded.filter((s) => s.kind === 'unit').length;
        if (this.onStatusChange) {
          this.onStatusChange(lostTanks > 0
            ? `🔥 바깥 폐기 ${discarded.length}개 (🪨탱커 ${lostTanks}마리 폐기!)`
            : `🔥 바깥 폐기 링 ${discarded.length}개 폐기!`);
        }
        if (this.onWasteDiscarded) {
          this.onWasteDiscarded(discarded);
        }
        startDelay = 560;
      }

      // 2) 12시 파란 추출 부채꼴 내부 샘플 수집
      const extracted = this.samples.filter((s) => {
        if (s.finalRing === 'outer') return false;
        const worldAng = this.rotorAngle + s.baseAngle;
        return angleDistFromTop(worldAng) <= halfAngle;
      });

      extracted.sort((a, b) => {
        if (a.finalRing !== b.finalRing) {
          return a.finalRing === 'inner' ? -1 : 1;
        }
        const aa = normalizeAngle(this.rotorAngle + a.baseAngle + Math.PI / 2);
        const bb = normalizeAngle(this.rotorAngle + b.baseAngle + Math.PI / 2);
        return aa - bb;
      });

      const innerCount = extracted.filter((s) => s.finalRing === 'inner').length;
      let animalStep = 0;

      if (extracted.length === 0) {
        const tId = setTimeout(() => {
          if (this.onStatusChange) this.onStatusChange('추출 존에 남은 샘플이 없습니다!');
          this._finishResolve();
        }, startDelay + 320);
        this.pendingTimers.push(tId);
        return;
      }

      // ★ 0.55초 간격으로 여유롭게 팡! 팡! 추출 + 동물별 소리(꿀꿀/모모/꼬꼬)!
      const popInterval = 550;
      extracted.forEach((sample, idx) => {
        const delay = startDelay + idx * popInterval;
        const tId = setTimeout(() => {
          sample.popped = true;
          sample.popAnim = 1.0;
          this.popFlash = 0.85;

          if (sample.kind === 'virus') {
            CQ.Audio.playVirusPop();
            this._spawnRingParticles(sample, '#ef4444', 16);
            this._spawnFloatBadge(sample, '🦠유출!', '#fca5a5');
          } else if (sample.kind === 'bomb') {
            CQ.Audio.playBomb();
            this._spawnRingParticles(sample, '#fb923c', 16);
            this._spawnFloatBadge(sample, '🔥폭발!', '#fed7aa');
          } else {
            // 동물 울음소리 (돼지 꿀꿀 / 소 모모 / 닭 꼬꼬!)
            CQ.Audio.playAnimalExtract(this.farmId, animalStep++);
            const burstColor = sample.finalRing === 'inner' ? '#38bdf8' : '#4ade80';
            this._spawnRingParticles(sample, burstColor, 15);
            this._spawnFloatBadge(sample, this._animalCryText(this.farmId), '#fef08a');
          }

          if (this.onStatusChange) {
            const ringTag = sample.finalRing === 'inner' ? '🪶안쪽 시너지! ' : '';
            this.onStatusChange(`${ringTag}${sample.icon} ${sample.label} 추출!`);
          }

          if (this.onSampleExtracted) {
            this.onSampleExtracted(sample, {
              innerCount,
              isInner: sample.finalRing === 'inner',
              rpmMode: this.rpmMode,
              index: idx,
              total: extracted.length
            });
          }
        }, delay);
        this.pendingTimers.push(tId);
      });

      const endDelay = startDelay + extracted.length * popInterval + 520;
      const doneTimer = setTimeout(() => {
        this._finishResolve();
      }, endDelay);
      this.pendingTimers.push(doneTimer);
    }

    _finishResolve() {
      this.state = 'idle';
      this.generateSamples();
      if (this.onSpinComplete) {
        this.onSpinComplete();
      }
    }

    draw() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      if (w <= 0 || h <= 0) return;

      ctx.clearRect(0, 0, w, h);

      const { cx, cy, maxR, sampleR } = this._getGeom();
      const rOuter = maxR * 0.98;
      const rWasteInner = maxR * 0.76;
      const rInnerBound = maxR * 0.46;
      const halfAngle = this.getExtractHalfAngle();
      const topAngle = -Math.PI / 2;

      ctx.save();

      // 1) 바깥 폐기 링
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
      ctx.fillStyle = this.rpmMode === 'high' ? 'rgba(153, 27, 27, 0.4)' : 'rgba(127, 29, 29, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = this.rpmMode === 'high' ? '#f87171' : '#7f1d1d';
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.arc(cx, cy, maxR * 0.87, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);

      // 2) 중간 링
      ctx.beginPath();
      ctx.arc(cx, cy, rWasteInner, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#475569';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.61, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 3) 안쪽 링 (고속 시 👑특급 레어 고농축 황금 테두리!)
      ctx.beginPath();
      ctx.arc(cx, cy, rInnerBound, 0, Math.PI * 2);
      ctx.fillStyle = this.rpmMode === 'high' ? 'rgba(250, 204, 21, 0.22)' : 'rgba(14, 165, 233, 0.1)';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = this.rpmMode === 'high' ? '#facc15' : '#0369a1';
      ctx.stroke();

      // 소 농가 초유 오라
      if (this.colostrumGlow > 0.01) {
        ctx.beginPath();
        ctx.arc(cx, cy, rWasteInner, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rWasteInner);
        grad.addColorStop(0, `rgba(254, 249, 195, ${this.colostrumGlow * 0.72})`);
        grad.addColorStop(1, `rgba(253, 224, 71, ${this.colostrumGlow * 0.16})`);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // 4) 12시 방향 파란 추출 부채꼴
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rWasteInner, topAngle - halfAngle, topAngle + halfAngle);
      ctx.closePath();
      const pulse = 0.22 + Math.sin(this.time * 4) * 0.04 + this.popFlash * 0.25;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - rWasteInner + 4);
      ctx.lineTo(cx - 7, cy - rWasteInner - 7);
      ctx.lineTo(cx + 7, cy - rWasteInner - 7);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 로터 스포크
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.rotorAngle);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -rWasteInner, Math.sin(a) * -rWasteInner);
        ctx.lineTo(Math.cos(a) * rWasteInner, Math.sin(a) * rWasteInner);
        ctx.stroke();
      }
      ctx.restore();

      // 5) 샘플 캡슐
      this.samples.forEach((s) => {
        if (s.popped && s.popAnim <= 0.02) return;
        const ang = this.rotorAngle + s.baseAngle;
        const rad = maxR * s.ringRatio;
        const sx = cx + Math.cos(ang) * rad;
        const sy = cy + Math.sin(ang) * rad;

        ctx.save();
        ctx.translate(sx, sy);

        if (s.discarded) ctx.globalAlpha = 0.25;
        if (s.popped) {
          const sc = 1 + (1 - s.popAnim) * 0.9;
          ctx.scale(sc, sc);
          ctx.globalAlpha = s.popAnim;
        }

        // 선택(클릭 조사 중) 하이라이트 링
        if (this.selectedSampleId === s.id && this.state === 'idle') {
          ctx.beginPath();
          ctx.arc(0, 0, sampleR + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }

        // 고속/저속 리스크 미리보기 표시
        if (this.state === 'idle' && this.rpmMode === 'high') {
          if (s.weight === 'heavy') {
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = '#fb7185';
            ctx.beginPath();
            ctx.moveTo(sampleR + 7.5, 0);
            ctx.lineTo(sampleR + 2, -3.8);
            ctx.lineTo(sampleR + 2, 3.8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          } else if (s.weight === 'light') {
            ctx.save();
            ctx.rotate(ang + Math.PI);
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(sampleR + 7.5, 0);
            ctx.lineTo(sampleR + 2, -3.8);
            ctx.lineTo(sampleR + 2, 3.8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        } else if (this.state === 'idle' && this.rpmMode === 'low') {
          if (s.kind === 'virus') {
            // 저속에서 바이러스 유출 위험 점멸 링
            const warnA = 0.55 + Math.sin(this.time * 7) * 0.35;
            ctx.beginPath();
            ctx.arc(0, 0, sampleR + 3, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(248, 113, 113, ${warnA})`;
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (s.weight === 'heavy') {
            // 저속에서 대형 탱커·폭탄 안전 유지 링
            ctx.beginPath();
            ctx.arc(0, 0, sampleR + 2.8, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([3, 2]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        ctx.beginPath();
        ctx.arc(0, 0, sampleR, 0, Math.PI * 2);
        ctx.fillStyle = s.bgColor;
        ctx.fill();
        ctx.lineWidth = s.weight === 'light' ? 2.2 : 1.8;
        ctx.strokeStyle = s.borderColor;
        ctx.stroke();

        ctx.font = `${Math.round(sampleR * 1.12)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.icon, 0, 1);

        const weightChar = s.weight === 'light' ? '🪶' : (s.weight === 'heavy' ? '🪨' : '');
        if (weightChar) {
          ctx.font = `${Math.round(sampleR * 0.68)}px sans-serif`;
          ctx.fillText(weightChar, sampleR * 0.74, sampleR * 0.74);
        }

        ctx.restore();
      });

      // 6) 중앙 허브 캡
      const hubR = maxR * 0.195;
      ctx.beginPath();
      ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = this.rpmMode === 'high' ? '#38bdf8' : '#fbbf24';
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = `900 ${Math.max(8, Math.round(hubR * 0.56))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.rpmMode === 'high' ? '3000' : '1000', cx, cy - hubR * 0.22);
      ctx.fillStyle = '#94a3b8';
      ctx.font = `700 ${Math.max(6.5, Math.round(hubR * 0.36))}px sans-serif`;
      ctx.fillText('RPM', cx, cy + hubR * 0.36);

      // 7) 파티클 & 동물 울음 텍스트 ('꿀꿀!', '모~모!', '꼬꼬!')
      this.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      this.floatBadges.forEach((fb) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fb.life / fb.maxLife);
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#0f172a';
        ctx.strokeText(fb.text, fb.x, fb.y);
        ctx.fillStyle = fb.color;
        ctx.fillText(fb.text, fb.x, fb.y);
        ctx.restore();
      });

      ctx.restore();
    }
  }

  CQ.Centrifuge = CentrifugeController;
})(window.CQ);
