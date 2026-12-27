/* 원심방역단 2.0 — 직접 장전(대칭 vs 비대칭) + 꾹 눌러 가속(Push Your Luck) + 파손 임계 + 꽝 보정 6슬롯 원심분리기 */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  const SLOT_COUNT = 6;
  const MAX_RPM = 4500;
  // 6개 슬롯 각도 (12시부터 시계방향 60도 간격)
  const SLOT_ANGLES = Array.from({ length: SLOT_COUNT }, (_, i) => -Math.PI / 2 + (i * Math.PI * 2) / SLOT_COUNT);

  class CentrifugeV2 {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 230;
      this.height = 230;
      this.dpr = window.devicePixelRatio || 1;

      this.slots = new Array(SLOT_COUNT).fill(null); // 각 칸: null | { uid, tubeId }
      this.relics = new Set();
      this.pityGauge = 0; // 0 ~ 100 (꽝 보정 게이지, 100이면 다음 분리 특급/변이 확정!)

      // 상태: 'load' | 'holding' | 'coasting' | 'done'
      this.state = 'load';
      this.rotorAngle = 0;
      this.rpm = 0;
      this.peakRpm = 0;
      this.stress = 0; // 0 ~ 100 (파손 위험도)
      this.shattered = false;
      this.coastElapsed = 0;
      this.coastDuration = 1.25;
      this.startCoastRpm = 0;
      this.lastTickSector = -1;

      this.time = 0;
      this.particles = [];
      this.selectedSlotIndex = -1;

      // 콜백
      this.onBalanceChange = null;
      this.onSlotClicked = null;
      this.onHoldProgress = null;
      this.onRevealReady = null;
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
      if (this.canvas.width === targetW && this.canvas.height === targetH && this.width === nextW && this.height === nextH) return;
      this.width = nextW;
      this.height = nextH;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    resetForPrep(relicsSet, pityGauge) {
      CQ.Audio.stopHoldMotor();
      this.slots = new Array(SLOT_COUNT).fill(null);
      this.relics = relicsSet || new Set();
      this.pityGauge = pityGauge || 0;
      this.state = 'load';
      this.rpm = 0;
      this.peakRpm = 0;
      this.stress = 0;
      this.shattered = false;
      this.particles = [];
      this._notifyBalance();
    }

    isTubeLoaded(uid) {
      return this.slots.some((s) => s && s.uid === uid);
    }

    getLoadedCount() {
      return this.slots.filter(Boolean).length;
    }

    // 빈 슬롯에 장전 (특정 슬롯 지정 또는 첫 빈 슬롯)
    loadTube(tubeItem, preferredSlot) {
      if (this.state !== 'load' || !tubeItem) return -1;
      if (this.isTubeLoaded(tubeItem.uid)) return -1;
      let idx = (typeof preferredSlot === 'number' && preferredSlot >= 0 && preferredSlot < SLOT_COUNT && !this.slots[preferredSlot])
        ? preferredSlot
        : this.slots.findIndex((s) => !s);
      if (idx === -1) return -1;
      this.slots[idx] = tubeItem;
      CQ.Audio.playTubeLoad(true);
      this._notifyBalance();
      return idx;
    }

    unloadSlot(slotIdx) {
      if (this.state !== 'load') return null;
      const item = this.slots[slotIdx];
      if (!item) return null;
      this.slots[slotIdx] = null;
      CQ.Audio.playTubeLoad(false);
      this._notifyBalance();
      return item;
    }

    unloadByUid(uid) {
      const idx = this.slots.findIndex((s) => s && s.uid === uid);
      return idx !== -1 ? this.unloadSlot(idx) : null;
    }

    // ⚖️ 원클릭 대칭 안전 장전 (2개 마주보기 / 4개 대칭 / 6개 가득)
    autoLoadSymmetric(deck) {
      if (this.state !== 'load') return;
      this.slots = new Array(SLOT_COUNT).fill(null);
      const clean = deck.filter((t) => CQ.DATA.TUBES[t.tubeId]?.kind !== 'virus');
      const pool = clean.length >= 2 ? clean : deck;
      let targetSlots;
      if (pool.length >= 6) targetSlots = [0, 1, 2, 3, 4, 5];
      else if (pool.length >= 4) targetSlots = [0, 1, 3, 4];
      else if (pool.length >= 3) targetSlots = [0, 2, 4];
      else targetSlots = [0, 3];

      targetSlots.forEach((slotIdx, i) => {
        if (pool[i]) this.slots[slotIdx] = pool[i];
      });
      CQ.Audio.playTubeLoad(true);
      this._notifyBalance();
    }

    // ⚠️ 원클릭 비대칭 과감 장전 (한쪽 3칸 몰아꽂기 -> 진동 리스크 + 특급/변이 배율 최대화!)
    autoLoadAsymmetric(deck) {
      if (this.state !== 'load') return;
      this.slots = new Array(SLOT_COUNT).fill(null);
      const clean = deck.filter((t) => CQ.DATA.TUBES[t.tubeId]?.kind !== 'virus');
      const pool = clean.length >= 2 ? clean : deck;
      // 0, 1, 2 (오른쪽 반원 3칸 집중 장전 -> 극대화 비대칭!)
      const targetSlots = [0, 1, 2];
      targetSlots.forEach((slotIdx, i) => {
        if (pool[i]) this.slots[slotIdx] = pool[i];
      });
      CQ.Audio.playTubeLoad(true);
      this._notifyBalance();
    }

    // ★ 실시간 무게중심 벡터 물리 계산!
    getBalanceInfo() {
      let cx = 0;
      let cy = 0;
      let count = 0;
      let unitCount = 0;
      let virusCount = 0;

      for (let i = 0; i < SLOT_COUNT; i++) {
        const s = this.slots[i];
        if (!s) continue;
        count++;
        cx += Math.cos(SLOT_ANGLES[i]);
        cy += Math.sin(SLOT_ANGLES[i]);
        const tpl = CQ.DATA.TUBES[s.tubeId];
        if (tpl?.kind === 'unit') unitCount++;
        if (tpl?.kind === 'virus') virusCount++;
      }

      if (count === 0) {
        return { count: 0, unitCount: 0, virusCount: 0, imbalance: 0, comX: 0, comY: 0, isBalanced: true, bonusPct: 0, label: '시험관을 꽂아주세요 (2~6개)' };
      }

      const comX = cx / count;
      const comY = cy / count;
      const imbalance = Math.min(1, Math.hypot(comX, comY));
      const isBalanced = imbalance < 0.08;
      const bonusPct = isBalanced ? 0 : Math.round(imbalance * 80);

      let label;
      if (isBalanced) label = '⚖️ 완벽 대칭 · 안정 회전 (파손 위험 낮음)';
      else if (imbalance < 0.48) label = `⚠️ 경미한 비대칭 · 특급/변이 보너스 +${bonusPct}%`;
      else label = `🔥 극한 비대칭! 흔들림↑ · 특급/변이 +${bonusPct}%!`;

      return { count, unitCount, virusCount, imbalance, comX, comY, isBalanced, bonusPct, label };
    }

    _notifyBalance() {
      if (this.onBalanceChange) this.onBalanceChange(this.getBalanceInfo());
    }

    _getGeom() {
      const cx = this.width / 2;
      const cy = this.height / 2 + 2;
      const maxR = Math.min(this.width, this.height) * 0.43;
      const slotOrbitR = maxR * 0.64;
      const slotR = Math.max(13, Math.min(17.5, maxR * 0.19));
      return { cx, cy, maxR, slotOrbitR, slotR };
    }

    hitTestSlot(px, py) {
      if (this.state !== 'load') return -1;
      const { cx, cy, slotOrbitR, slotR } = this._getGeom();
      for (let i = 0; i < SLOT_COUNT; i++) {
        const ang = this.rotorAngle + SLOT_ANGLES[i];
        const sx = cx + Math.cos(ang) * slotOrbitR;
        const sy = cy + Math.sin(ang) * slotOrbitR;
        if (Math.hypot(px - sx, py - sy) <= slotR + 8) return i;
      }
      return -1;
    }

    // ==================== 꾹 눌러 가속 (Hold-to-Accelerate!) ====================
    beginHold() {
      if (this.state !== 'load') return false;
      const bal = this.getBalanceInfo();
      if (bal.count < 1) return false;

      this.state = 'holding';
      this.rpm = 350;
      this.peakRpm = 350;
      this.stress = 0;
      this.shattered = false;
      CQ.Audio.startHoldMotor();
      return true;
    }

    endHold() {
      if (this.state !== 'holding') return false;
      CQ.Audio.stopHoldMotor();
      this.peakRpm = Math.max(this.peakRpm, this.rpm);
      this.startCoastRpm = this.rpm;
      this.coastElapsed = 0;
      this.coastDuration = 1.15 + (this.peakRpm / MAX_RPM) * 0.45;
      this.state = 'coasting';
      return true;
    }

    _triggerShatter() {
      this.shattered = true;
      this.peakRpm = this.rpm;
      this.startCoastRpm = this.rpm;
      this.coastElapsed = 0;
      this.coastDuration = 0.95;
      this.state = 'coasting';
      CQ.Audio.playShatter();

      const { cx, cy, maxR } = this._getGeom();
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 120;
        this.particles.push({
          x: cx + Math.cos(a) * maxR * 0.5,
          y: cy + Math.sin(a) * maxR * 0.5,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 2.5 + Math.random() * 4,
          color: i % 2 === 0 ? '#f87171' : '#e0f2fe',
          life: 0.55 + Math.random() * 0.3,
          maxLife: 0.85
        });
      }
    }

    update(dt) {
      this.time += dt;

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      if (this.state === 'holding') {
        const bal = this.getBalanceInfo();
        // RPM 부드럽게 급상승 (약 2.5초면 최고 4500 RPM 도달!)
        this.rpm = Math.min(MAX_RPM, this.rpm + (1450 + bal.imbalance * 350) * dt);
        this.peakRpm = Math.max(this.peakRpm, this.rpm);

        // 회전 각도 누적
        const radPerSec = (this.rpm / 60) * 0.55;
        this.rotorAngle += radPerSec * dt;

        // 파손 위험 게이지(Stress): 2100 RPM 이후부터 본격 증가! 비대칭일수록 가파름!
        const gyroMod = this.relics.has('gyro_stabilizer') ? 0.65 : 1.0;
        if (this.rpm > 2000) {
          const overRatio = (this.rpm - 2000) / (MAX_RPM - 2000);
          const rate = (18 + overRatio * 48) * (1 + bal.imbalance * 1.15) * gyroMod;
          this.stress = Math.min(100, this.stress + rate * dt);
        } else if (!bal.isBalanced) {
          this.stress = Math.min(100, this.stress + bal.imbalance * 9 * gyroMod * dt);
        }

        // 임계점 RED ZONE 스파크 파티클!
        if (this.rpm >= 3200 && Math.random() < 0.45) {
          const { cx, cy, maxR } = this._getGeom();
          const a = Math.random() * Math.PI * 2;
          this.particles.push({
            x: cx + Math.cos(a) * maxR * 0.72,
            y: cy + Math.sin(a) * maxR * 0.72,
            vx: Math.cos(a + 1.2) * 85,
            vy: Math.sin(a + 1.2) * 85,
            r: 2.2 + Math.random() * 2.2,
            color: this.stress > 70 ? '#ef4444' : '#facc15',
            life: 0.28,
            maxLife: 0.28
          });
        }

        CQ.Audio.updateHoldMotor(this.rpm / MAX_RPM, this.stress / 100);
        if (this.onHoldProgress) {
          this.onHoldProgress({
            rpm: Math.round(this.rpm),
            stress: Math.round(this.stress),
            zone: this.getRpmZone(this.rpm)
          });
        }

        if (this.stress >= 100) {
          this._triggerShatter();
        }
      } else if (this.state === 'coasting') {
        this.coastElapsed += dt;
        const t = Math.min(1, this.coastElapsed / this.coastDuration);
        const curRpm = this.startCoastRpm * Math.pow(1 - t, 2.2);
        this.rpm = curRpm;
        this.rotorAngle += (curRpm / 60) * 0.55 * dt;

        const sec = Math.floor(this.rotorAngle / (Math.PI / 3));
        if (sec !== this.lastTickSector && curRpm > 120) {
          this.lastTickSector = sec;
          CQ.Audio.playRotorTick(curRpm / MAX_RPM);
        }

        if (t >= 1) {
          this.rpm = 0;
          this.state = 'done';
          const resultPayload = this._computeResults();
          if (this.onRevealReady) this.onRevealReady(resultPayload);
        }
      }
    }

    getRpmZone(rpm) {
      if (rpm >= 3300) return 'red';
      if (rpm >= 2200) return 'yellow';
      return 'green';
    }

    // ==================== 회전 결과 산출 (꽝 보정 + 촉매 승급 + 변이 + 반전 플래그!) ====================
    _computeResults() {
      const bal = this.getBalanceInfo();
      const loaded = this.slots.filter(Boolean);
      const zone = this.getRpmZone(this.peakRpm);

      // 추출 개수: 장전한 시험관 중 최대 3개 (또는 6개 풀장전 시 4개!)
      const extractMax = loaded.length >= 5 ? 4 : Math.min(3, loaded.length);
      const shuffled = [...loaded].sort(() => Math.random() - 0.5);

      // ★ 꽝 보정 ①: 가축 시험관을 1개라도 넣었다면 무조건 최소 1개는 추출 목록에 포함!
      let picked = shuffled.slice(0, extractMax);
      const hasAnyUnitLoaded = loaded.some((x) => CQ.DATA.TUBES[x.tubeId]?.kind === 'unit');
      if (hasAnyUnitLoaded && !picked.some((x) => CQ.DATA.TUBES[x.tubeId]?.kind === 'unit')) {
        const firstUnit = shuffled.find((x) => CQ.DATA.TUBES[x.tubeId]?.kind === 'unit');
        if (firstUnit) picked[0] = firstUnit;
      }

      // 과부하 파손 시: 시험관 1개 깨짐 (단, 마지막 남은 가축 시험관 1개는 절대 깨지지 않도록 꽝 보정!)
      let crackedCount = 0;
      if (this.shattered && picked.length > 1) {
        // 비-가축 또는 두번째 이후 시험관 우선 파손
        const crackIdx = picked.findIndex((x, i) => i > 0 && CQ.DATA.TUBES[x.tubeId]?.kind !== 'unit');
        const targetIdx = crackIdx !== -1 ? crackIdx : picked.length - 1;
        picked[targetIdx] = { ...picked[targetIdx], cracked: true };
        crackedCount = 1;
      }

      // 촉매제(🧪) 체크
      const catalystCount = picked.filter((x) => !x.cracked && CQ.DATA.TUBES[x.tubeId]?.kind === 'catalyst').length;

      // 구간 & 비대칭 기반 확률 계산
      const rpmRatio = Math.min(1, this.peakRpm / MAX_RPM);
      const asymBonus = bal.imbalance * 0.34;
      const mutantRelicBonus = this.relics.has('mutant_incubator') ? 0.25 : 0;
      const pityTriggered = this.pityGauge >= 100;

      const items = picked.map((entry) => {
        const tpl = CQ.DATA.TUBES[entry.tubeId];
        if (entry.cracked) {
          return { kind: 'cracked', tube: tpl, cracked: true, rarity: 'common', willTwist: false };
        }
        if (tpl.kind === 'bomb') {
          const dmg = zone === 'red' ? 105 : (zone === 'yellow' ? 82 : 62);
          return { kind: 'bomb', tube: tpl, damage: dmg, rarity: zone === 'red' ? 'legend' : 'rare', willTwist: false };
        }
        if (tpl.kind === 'virus') {
          return { kind: 'virus', tube: tpl, rarity: 'common', willTwist: false };
        }
        if (tpl.kind === 'catalyst') {
          return { kind: 'catalyst', tube: tpl, rarity: 'rare', willTwist: false };
        }

        // 가축 시험관 등급 판정!
        let mutantChance = 0;
        let legendChance = 0.06;
        let rareChance = 0.28;

        if (zone === 'red') {
          mutantChance = 0.28 + asymBonus * 0.7 + mutantRelicBonus + (tpl.bonusRare || 0) * 0.5;
          legendChance = 0.42 + asymBonus * 0.5 + (tpl.bonusRare || 0);
          rareChance = 0.25;
        } else if (zone === 'yellow') {
          mutantChance = (bal.imbalance > 0.3 ? 0.1 : 0) + mutantRelicBonus * 0.5;
          legendChance = 0.28 + asymBonus * 0.65 + (tpl.bonusRare || 0);
          rareChance = 0.45;
        } else {
          legendChance = 0.05 + asymBonus * 0.3 + (tpl.bonusRare || 0);
          rareChance = 0.3 + rpmRatio * 0.25;
        }

        const r = Math.random();
        let rarity = 'common';
        if (r < mutantChance) rarity = 'mutant';
        else if (r < mutantChance + legendChance) rarity = 'legend';
        else if (r < mutantChance + legendChance + rareChance) rarity = 'rare';

        // 촉매제 승급 적용!
        const order = ['common', 'rare', 'legend', 'mutant'];
        if (catalystCount > 0) {
          const idx = Math.min(order.length - 1, order.indexOf(rarity) + catalystCount);
          rarity = order[idx];
        }

        // 파랑 -> 금색/변이 극적 승급 반전 연출 플래그!
        const willTwist = (rarity === 'legend' || rarity === 'mutant') && Math.random() < 0.42;

        return {
          kind: 'unit',
          tube: tpl,
          unitId: tpl.unitId,
          synergy: tpl.synergy,
          rarity,
          willTwist
        };
      });

      // ★ 꽝 보정 ②: 보정 게이지 100% 도달 시 최소 1마리 특급/변이 확정!
      let usedPity = false;
      if (pityTriggered) {
        const unitItem = items.find((it) => it.kind === 'unit');
        if (unitItem && unitItem.rarity !== 'legend' && unitItem.rarity !== 'mutant') {
          unitItem.rarity = zone === 'red' ? 'mutant' : 'legend';
          unitItem.willTwist = true;
          usedPity = true;
        }
      }

      // 다음 회전을 위한 농축 보정 게이지 갱신
      const gotTopTier = items.some((it) => it.kind === 'unit' && (it.rarity === 'legend' || it.rarity === 'mutant'));
      let nextPity = this.pityGauge;
      if (usedPity || gotTopTier) {
        nextPity = 0;
      } else {
        let gain = 30;
        if (this.shattered) gain += this.relics.has('auto_purifier') ? 60 : 45;
        else if (zone === 'red') gain += 25;
        else if (zone === 'yellow') gain += 15;
        nextPity = Math.min(100, nextPity + gain);
      }

      // 마지막 카드가 제일 짜릿하도록 등급 오름차순 정렬 (마지막 1개가 슬로우 공개 하이라이트!)
      const rankMap = { cracked: 0, virus: 1, catalyst: 2, bomb: 3, unit: 4 };
      const rarRank = { common: 0, rare: 1, legend: 2, mutant: 3 };
      items.sort((a, b) => {
        if (rankMap[a.kind] !== rankMap[b.kind]) return rankMap[a.kind] - rankMap[b.kind];
        return (rarRank[a.rarity] || 0) - (rarRank[b.rarity] || 0);
      });

      return {
        items,
        peakRpm: Math.round(this.peakRpm),
        zone,
        imbalance: bal.imbalance,
        bonusPct: bal.bonusPct,
        shattered: this.shattered,
        crackedCount,
        nextPity,
        usedPity
      };
    }

    // ==================== Canvas 렌더링 ====================
    draw() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      if (w <= 0 || h <= 0) return;

      ctx.clearRect(0, 0, w, h);

      const { cx, cy, maxR, slotOrbitR, slotR } = this._getGeom();
      const bal = this.getBalanceInfo();

      // 비대칭 / 과가속 실시간 로터 흔들림!
      let shakeX = 0;
      let shakeY = 0;
      if (this.state === 'holding' || this.state === 'coasting') {
        const amp = (this.rpm / MAX_RPM) * (bal.imbalance * 6.5 + (this.stress / 100) * 4.5);
        shakeX = (Math.random() - 0.5) * amp * 2;
        shakeY = (Math.random() - 0.5) * amp * 2;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // 1) 외곽 RPM 아크 게이지 (🟢안전 / 🟡고농축 / 🔴과가속 임계)
      const gaugeR = maxR * 0.99;
      const startA = Math.PI * 0.75;
      const sweepA = Math.PI * 1.5;

      // 배경 트랙
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, cy, gaugeR, startA, startA + sweepA);
      ctx.stroke();

      // 색상 구간 가이드 (초록 / 노랑 / 빨강)
      const drawArc = (f0, f1, col, lw) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(cx, cy, gaugeR, startA + sweepA * f0, startA + sweepA * f1);
        ctx.stroke();
      };
      drawArc(0, 0.49, 'rgba(34, 197, 94, 0.32)', 6);
      drawArc(0.49, 0.74, 'rgba(250, 204, 21, 0.38)', 6);
      drawArc(0.74, 1.0, 'rgba(239, 68, 68, 0.48)', 6);

      // 현재 RPM 채움 바
      const rpmFrac = Math.min(1, this.rpm / MAX_RPM);
      if (rpmFrac > 0.01) {
        const zone = this.getRpmZone(this.rpm);
        const activeCol = zone === 'red' ? '#ef4444' : (zone === 'yellow' ? '#facc15' : '#22c55e');
        drawArc(0, rpmFrac, activeCol, 7);
      }

      // 2) 로터 본체 디스크
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.87, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = this.stress > 70 ? '#ef4444' : (bal.isBalanced ? '#38bdf8' : '#f59e0b');
      ctx.stroke();

      // 대칭 보조선 (마주보는 축 3개)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.rotorAngle);
      ctx.strokeStyle = bal.isBalanced && bal.count >= 2 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const a = SLOT_ANGLES[i];
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -slotOrbitR, Math.sin(a) * -slotOrbitR);
        ctx.lineTo(Math.cos(a) * slotOrbitR, Math.sin(a) * slotOrbitR);
        ctx.stroke();
      }
      ctx.restore();

      // 3) 6개 물리 시험관 슬롯 그리기
      for (let i = 0; i < SLOT_COUNT; i++) {
        const ang = this.rotorAngle + SLOT_ANGLES[i];
        const sx = cx + Math.cos(ang) * slotOrbitR;
        const sy = cy + Math.sin(ang) * slotOrbitR;
        const loaded = this.slots[i];

        ctx.save();
        ctx.translate(sx, sy);

        if (loaded) {
          const tpl = CQ.DATA.TUBES[loaded.tubeId];
          ctx.beginPath();
          ctx.arc(0, 0, slotR, 0, Math.PI * 2);
          ctx.fillStyle = tpl ? tpl.color : '#475569';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();

          ctx.font = `${Math.round(slotR * 1.1)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tpl ? tpl.icon : '🧪', 0, 1);
        } else {
          // 빈 슬롯 (직접 터치해서 장전 가능!)
          ctx.beginPath();
          ctx.arc(0, 0, slotR, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
          ctx.fill();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#64748b';
          ctx.font = '800 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+', 0, 0.5);
        }

        ctx.restore();
      }

      // 4) 중앙 허브 + 실시간 무게중심(Balance) 도트 & RPM 표시!
      const hubR = maxR * 0.28;
      ctx.beginPath();
      ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = this.stress > 70 ? '#ef4444' : (bal.isBalanced ? '#34d399' : '#f59e0b');
      ctx.stroke();

      // 대기 중일 때 무게중심 편향 점 표시 (비대칭 장전하면 점이 중심에서 벗어남!)
      if (this.state === 'load' && bal.count > 0) {
        const dotX = cx + bal.comX * hubR * 0.65;
        const dotY = cy + bal.comY * hubR * 0.65;
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(148,163,184,0.45)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(dotX, dotY, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = bal.isBalanced ? '#34d399' : '#f97316';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.fillStyle = '#f8fafc';
      ctx.font = `900 ${Math.max(10, Math.round(hubR * 0.44))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (this.state === 'load') {
        ctx.fillText(bal.isBalanced ? '대칭' : `+${bal.bonusPct}%`, cx, cy - 4);
        ctx.fillStyle = bal.isBalanced ? '#6ee7b7' : '#fbbf24';
        ctx.font = `800 ${Math.max(7.5, Math.round(hubR * 0.28))}px sans-serif`;
        ctx.fillText(bal.count > 0 ? `${bal.count}/6 장전` : '빈 로터', cx, cy + 9);
      } else {
        ctx.fillText(`${Math.round(this.rpm)}`, cx, cy - 4);
        ctx.fillStyle = this.stress > 70 ? '#fca5a5' : '#94a3b8';
        ctx.font = `800 ${Math.max(7.5, Math.round(hubR * 0.28))}px sans-serif`;
        ctx.fillText(this.shattered ? '💥파손!' : `위험 ${Math.round(this.stress)}%`, cx, cy + 9);
      }

      // 5) 파티클
      this.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.restore();
    }
  }

  CQ.Centrifuge = CentrifugeV2;
})(window.CQ);
