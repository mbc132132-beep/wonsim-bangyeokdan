/* 원심방역단 — 실시간 오토배틀 엔진, 5종 긴급 방역 개입, 방역본부 방역사 출동 */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  class BattleEngine {
    constructor(renderer) {
      this.renderer = renderer;
      this.onFarmDamaged = null;
      this.onWaveCleared = null;
      this.onEnemyKilled = null;
      this.onBattleDefeat = null;
      this.onAutoOfficerSupport = null;
    }

    // 말풍선 설정 (기본 2.6초 — 실시간 기준으로 충분히 읽을 수 있게!)
    say(ally, category, customText, duration = 2.6) {
      if (!ally || !ally.alive) return;
      ally.speech = customText || CQ.DATA.pickLine(category);
      ally.speechTimer = duration;
    }

    spawnParticles(state, x, y, color, count = 10, speed = 70, radius = 3.2) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.4 + Math.random() * 0.85);
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 12,
          r: radius * (0.65 + Math.random() * 0.7),
          color,
          life: 0.42 + Math.random() * 0.32,
          maxLife: 0.74
        });
      }
    }

    spawnFloatText(state, x, y, text, color = '#ffffff', size = 12) {
      state.floatTexts.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y - 14,
        vy: -24,
        text,
        color,
        size,
        life: 1.1
      });
    }

    // 하얀 방역복 가축위생방역지원본부 방역사 전장 출동!
    dispatchOfficer(state, targetX, targetY, speechText) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      const stopX = Math.max(46, Math.min(w * 0.45, targetX - 24));
      const stopY = Math.max(66, Math.min(h - 42, targetY));

      state.officerAppearedInRun = true;
      state.officer = {
        active: true,
        phase: 'enter', // 'enter' -> 'stay' -> 'exit'
        x: -26,
        y: stopY,
        targetX: stopX,
        targetY: stopY,
        stayTimer: 3.6, // 실시간 3.6초 동안 든든하게 서서 방역 멘트 출력!
        speech: speechText,
        speechTimer: 3.9
      };
      CQ.Audio.playOfficerDispatch();
    }

    layoutPrepEntities(state) {
      const w = this.renderer.width;
      const h = this.renderer.height;

      state.allies.forEach((a) => {
        if (!a.alive) return;
        const pos = this.renderer.getSlotCenter(a.slotIndex);
        a.x = pos.x;
        a.y = pos.y;
      });

      const rightMostCol = this.renderer.gridCols - 1;
      const lastCell = this.renderer.gridRects[rightMostCol];
      const leftEdge = lastCell ? lastCell.x + lastCell.w + 14 : w * 0.62;
      const rightEdge = w - 16;
      const areaW = Math.max(52, rightEdge - leftEdge);
      const areaTop = 56;
      const areaH = Math.max(80, h - 80);

      const livingEnemies = state.enemies.filter((e) => e.alive);
      const cols = livingEnemies.length > 4 ? 2 : 1;
      const rows = Math.max(1, Math.ceil(livingEnemies.length / cols));

      livingEnemies.forEach((e, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const colRatio = cols === 1 ? 0.5 : (c + 0.5) / cols;
        const rowRatio = (r + 0.5) / rows;
        e.x = leftEdge + areaW * colRatio;
        e.y = areaTop + areaH * rowRatio;
      });
    }

    beginBattle(state) {
      state.projectiles = [];
      state.activeEffects = [];
      state.battleResultSent = false;
      state.battleIntroTimer = 1.15; // 1.15초 출동 준비 & 대사 감상 타임!
      state.battleElapsed = 0;

      const w = this.renderer.width;
      const h = this.renderer.height;
      const livingAllies = state.allies.filter((a) => a.alive);
      state.initialBattleAllies = livingAllies.length;

      livingAllies.forEach((a) => {
        const pos = this.renderer.getSlotCenter(a.slotIndex);
        a.x = Math.min(w * 0.48, pos.x);
        a.y = Math.max(44, Math.min(h - 32, pos.y));
        a.cooldown = 0.25 + Math.random() * 0.25;
        a.slowTimer = 0;
        a.armorBreakTimer = 0;
        a.poisonTimer = 0;
        a.confuseTimer = 0;
        a.vaccineTimer = 0;

        if (state.colostrumStacks > 0) {
          a.shield = Math.round(35 * state.colostrumStacks);
          a.colostrumTimer = 7.5;
        } else {
          a.shield = 0;
          a.colostrumTimer = 0;
        }

        // 🥛 황금 체질 우성 유전자 효과: 전투 시작 시 보호막 +35 & 자동 재생!
        if (a.genes && a.genes.includes('colostrum_gene')) {
          a.shield += 35;
          a.colostrumTimer = Math.max(a.colostrumTimer, 10.0);
        }
      });

      const livingEnemies = state.enemies.filter((e) => e.alive);
      livingEnemies.forEach((e, idx) => {
        const lane = (idx + 0.5) / Math.max(1, livingEnemies.length);
        e.x = w - 30 - (idx % 2) * 24;
        e.y = 44 + lane * Math.max(90, h - 84);
        e.cooldown = 0.45 + Math.random() * 0.35;
        e.slowTimer = 0;
        e.vulnTimer = 0;
        e.stunTimer = 0;
      });

      // 출동 시 명예의 전당 후손이 있으면 혈통 대사 우선 출력!
      if (livingAllies.length > 0) {
        const descendant = livingAllies.find((a) => a.isDescendant);
        if (descendant) {
          this.say(descendant, 'lineageStart', undefined, 3.0);
        } else {
          const first = livingAllies[Math.floor(Math.random() * livingAllies.length)];
          this.say(first, state.colostrumStacks > 0 ? 'colostrum' : 'battleStart', undefined, 2.8);
        }
      }
      state.colostrumStacks = 0;
    }

    rescaleOnResize(state, prevW, prevH, nextW, nextH) {
      if (state.phase === 'prep') {
        this.layoutPrepEntities(state);
        return;
      }
      if (prevW <= 0 || prevH <= 0) return;
      const rx = nextW / prevW;
      const ry = nextH / prevH;
      state.allies.forEach((a) => {
        a.x = Math.max(20, Math.min(nextW - 20, a.x * rx));
        a.y = Math.max(36, Math.min(nextH - 22, a.y * ry));
      });
      state.enemies.forEach((e) => {
        e.x = Math.max(18, Math.min(nextW - 18, e.x * rx));
        e.y = Math.max(36, Math.min(nextH - 22, e.y * ry));
      });
      state.activeEffects.forEach((ef) => {
        ef.x *= rx;
        ef.y *= ry;
      });
      if (state.officer && state.officer.active) {
        state.officer.x *= rx;
        state.officer.y *= ry;
        state.officer.targetX *= rx;
        state.officer.targetY *= ry;
      }
    }

    applyPrepAoeDamage(state, damage, label, color, isBomb) {
      const living = state.enemies.filter((e) => e.alive);
      if (living.length === 0) return 0;

      if (isBomb) CQ.Audio.playBomb();
      state.screenShake = Math.max(state.screenShake, isBomb ? 7 : 4);

      let kills = 0;
      living.forEach((e) => {
        const remainingAlive = state.enemies.filter((x) => x.alive).length;
        let finalHp = e.hp - damage;
        if (finalHp <= 0 && (remainingAlive <= 1 || e.isBoss)) {
          finalHp = Math.max(1, e.isBoss ? Math.round(e.maxHp * 0.1) : 1);
        }
        e.hp = Math.max(0, finalHp);
        e.hitFlash = 1.0;
        e.squash = 0.7;
        this.spawnParticles(state, e.x, e.y, color || '#fb923c', isBomb ? 14 : 8, 85);
        this.spawnFloatText(state, e.x, e.y, `${label} -${damage}`, color || '#fdba74', isBomb ? 13 : 11);

        if (e.hp <= 0) {
          e.alive = false;
          kills++;
          if (this.onEnemyKilled) this.onEnemyKilled(e);
        }
      });
      return kills;
    }

    // ==================== 긴급 방역 개입 5종 발동 (방역사 직접 출동!) ====================
    triggerIntervention(state, type, x, y) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      const info = CQ.DATA.INTERVENTIONS[type];
      if (!info) return false;

      // 하얀 방역복 방역사 전장 출동!
      this.dispatchOfficer(state, x, y, CQ.DATA.OFFICER_LINES[type] || CQ.DATA.OFFICER_LINES.auto_support);

      if (type === 'lime') {
        CQ.Audio.playLime();
        state.activeEffects.push({
          type: 'lime',
          x,
          y,
          radius: info.radius,
          timer: info.duration,
          maxDuration: info.duration,
          tickAcc: 0.45
        });
        this.spawnParticles(state, x, y, '#ffffff', 30, 105, 4.5);
        this.spawnParticles(state, x, y, '#cbd5e1', 16, 75, 3.8);
        this.spawnFloatText(state, x, y - 16, '🚿 생석회 광역 소독!', '#f8fafc', 13);

        state.allies.forEach((a) => {
          if (a.alive && dist(a.x, a.y, x, y) <= info.radius + 55) {
            this.say(a, 'lime', undefined, 2.7);
          }
        });
        return true;
      }

      if (type === 'vaccine') {
        CQ.Audio.playVaccine();
        state.activeEffects.push({
          type: 'vaccine',
          x,
          y,
          radius: info.radius,
          timer: 0.85,
          maxDuration: 0.85
        });
        this.spawnParticles(state, x, y, '#34d399', 26, 95, 4);
        this.spawnFloatText(state, x, y - 20, '💉 긴급 링 백신!', '#6ee7b7', 13);

        const livingAllies = state.allies.filter((a) => a.alive);
        let buffed = livingAllies.filter((a) => dist(a.x, a.y, x, y) <= info.radius + 16);
        if (buffed.length === 0 && livingAllies.length > 0) {
          livingAllies.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
          buffed = [livingAllies[0]];
        }

        buffed.forEach((a) => {
          const healAmt = Math.round(a.maxHp * 0.45);
          a.hp = Math.min(a.maxHp, a.hp + healAmt);
          a.vaccineTimer = info.duration;
          a.slowTimer = 0;
          a.armorBreakTimer = 0;
          a.poisonTimer = 0;
          a.confuseTimer = 0;
          a.squash = 0.75;
          this.spawnFloatText(state, a.x, a.y + 18, `+${healAmt} 면역·공1.5×`, '#34d399', 10.5);
          this.say(a, 'vaccine', Math.random() < 0.65 ? '아 따가워!!' : undefined, 2.8);
        });
        return true;
      }

      if (type === 'barricade') {
        CQ.Audio.playBarricade();
        const bx = Math.max(w * 0.34, Math.min(w * 0.72, x));
        state.activeEffects.push({
          type: 'barricade',
          x: bx,
          y: h / 2,
          timer: info.duration,
          maxDuration: info.duration
        });
        state.screenShake = Math.max(state.screenShake, 5);
        for (let py = 30; py < h - 20; py += 26) {
          this.spawnParticles(state, bx, py, '#facc15', 4, 55, 3);
        }
        this.spawnFloatText(state, bx, 58, '🚧 이동중지 통제선!', '#fde047', 13);

        state.enemies.forEach((e) => {
          if (e.alive && e.x < bx + e.radius + 10 && e.x > bx - 35) {
            e.x = Math.min(w - 16, bx + e.radius + 12);
            e.squash = 0.6;
          }
        });

        const aliveAlly = state.allies.find((a) => a.alive);
        if (aliveAlly) this.say(aliveAlly, 'barricade', undefined, 2.7);
        return true;
      }

      if (type === 'diag_kit') {
        // 🔬 현장 간이진단키트: 범위 적 정밀 예찰 -> 2초 경직 + 5.5초 방어0·피해1.6배
        CQ.Audio.playDiagKit();
        state.activeEffects.push({
          type: 'diag_kit',
          x,
          y,
          radius: info.radius,
          timer: 1.0,
          maxDuration: 1.0
        });
        this.spawnParticles(state, x, y, '#38bdf8', 24, 90, 3.6);
        this.spawnFloatText(state, x, y - 20, '🔬 현장 진단! 약점 노출!', '#7dd3fc', 13);

        const livingEnemies = state.enemies.filter((e) => e.alive);
        let targets = livingEnemies.filter((e) => dist(e.x, e.y, x, y) <= info.radius + e.radius);
        if (targets.length === 0 && livingEnemies.length > 0) {
          livingEnemies.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
          targets = [livingEnemies[0]];
        }
        targets.forEach((e) => {
          e.vulnTimer = info.duration;
          e.stunTimer = 2.0;
          e.hitFlash = 1.0;
          e.squash = 0.7;
          this.spawnFloatText(state, e.x, e.y, '🎯방어0 · 피해1.6×', '#38bdf8', 11);
        });

        const aliveAlly = state.allies.find((a) => a.alive);
        if (aliveAlly) this.say(aliveAlly, 'diagKit', undefined, 2.7);
        return true;
      }

      if (type === 'spray_truck') {
        // 🚚 거점 소독차 고압 분무: 전장 전체 넉백 + 광역 38 피해 + 아군 디버프 정화!
        CQ.Audio.playSprayTruck();
        state.activeEffects.push({
          type: 'spray_truck',
          x: 0,
          y: h / 2,
          radius: info.radius,
          timer: info.duration,
          maxDuration: info.duration
        });
        state.screenShake = Math.max(state.screenShake, 6);
        this.spawnFloatText(state, w * 0.5, 58, '🚚 거점 소독차 고압 분무!', '#bae6fd', 13);

        state.enemies.forEach((e) => {
          if (!e.alive) return;
          e.x = Math.min(w - 22, e.x + (e.isBoss ? 52 : 90));
          e.slowTimer = Math.max(e.slowTimer, 2.2);
          this._damageEnemy(state, e, 38, '#bae6fd', true);
        });

        state.allies.forEach((a) => {
          if (!a.alive) return;
          a.slowTimer = 0;
          a.armorBreakTimer = 0;
          a.poisonTimer = 0;
          a.confuseTimer = 0;
          const heal = Math.round(a.maxHp * 0.16);
          a.hp = Math.min(a.maxHp, a.hp + heal);
          this.spawnParticles(state, a.x, a.y, '#bae6fd', 5, 50, 2.5);
        });

        const aliveAlly = state.allies.find((a) => a.alive);
        if (aliveAlly) this.say(aliveAlly, 'sprayTruck', undefined, 2.8);
        return true;
      }

      return false;
    }

    // 위기 시 방역본부 방역사 1회 자동 지원 (긴급 방역 미사용 시에도 1회 등장 보장!)
    _triggerAutoOfficerSupport(state) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      state.autoSupportTriggered = true;
      this.dispatchOfficer(state, w * 0.36, h * 0.5, CQ.DATA.OFFICER_LINES.auto_support);
      CQ.Audio.playVaccine();

      state.allies.forEach((a) => {
        if (!a.alive) return;
        const heal = Math.round(a.maxHp * 0.35);
        a.hp = Math.min(a.maxHp, a.hp + heal);
        a.shield += 28;
        a.slowTimer = 0;
        a.armorBreakTimer = 0;
        a.poisonTimer = 0;
        a.confuseTimer = 0;
        this.spawnParticles(state, a.x, a.y, '#60a5fa', 8, 60, 3);
        this.spawnFloatText(state, a.x, a.y + 14, `🩺지원 +${heal}`, '#93c5fd', 10.5);
      });

      state.enemies.forEach((e) => {
        if (!e.alive) return;
        e.x = Math.min(w - 20, e.x + 36);
        e.slowTimer = Math.max(e.slowTimer, 2.5);
        this._damageEnemy(state, e, 24, '#93c5fd', true);
      });

      if (this.onAutoOfficerSupport) {
        this.onAutoOfficerSupport();
      }
    }

    update(state, rawDt) {
      const dt = Math.min(0.05, rawDt);
      const speedMult = state.phase === 'battle' ? (state.battleSpeed || 1) : 1;
      const bdt = dt * speedMult;

      state.time += dt;
      if (state.screenShake > 0) {
        state.screenShake = Math.max(0, state.screenShake - dt * 22);
      }

      // 말풍선은 실시간(dt)으로 천천히 사라지게 하여 ×2 배속에서도 충분히 읽을 수 있음!
      state.allies.forEach((a) => {
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 4.5);
        if (a.squash > 0) a.squash = Math.max(0, a.squash - dt * 4.0);
        if (a.speechTimer > 0) {
          a.speechTimer -= dt;
          if (a.speechTimer <= 0) a.speech = null;
        }
      });
      state.enemies.forEach((e) => {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 4.5);
        if (e.squash > 0) e.squash = Math.max(0, e.squash - dt * 4.0);
      });

      // 방역본부 방역사 이동 & 퇴장 연출 (실시간 dt로 여유롭게 감상!)
      if (state.officer && state.officer.active) {
        const of = state.officer;
        if (of.speechTimer > 0) of.speechTimer -= dt;
        if (of.phase === 'enter') {
          of.x += 170 * dt;
          if (of.x >= of.targetX) {
            of.x = of.targetX;
            of.phase = 'stay';
          }
        } else if (of.phase === 'stay') {
          of.stayTimer -= dt;
          if (of.stayTimer <= 0) {
            of.phase = 'exit';
          }
        } else if (of.phase === 'exit') {
          of.x -= 155 * dt;
          if (of.x < -40) {
            of.active = false;
          }
        }
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 40 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.floatTexts.length - 1; i >= 0; i--) {
        const ft = state.floatTexts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) state.floatTexts.splice(i, 1);
      }

      if (state.phase !== 'battle' || state.battleResultSent) {
        return;
      }

      // 전투 시작 전 1.15초 출동 대사 감상 타임
      if (state.battleIntroTimer > 0) {
        state.battleIntroTimer = Math.max(0, state.battleIntroTimer - dt);
        return;
      }

      state.battleElapsed += bdt;

      // 방역사 미등장 & 위기(또는 웨이브 3+) 시 1회 자동 지원 보장!
      if (!state.officerAppearedInRun && !state.autoSupportTriggered) {
        const livingAllies = state.allies.filter((a) => a.alive);
        const lowAllies = livingAllies.length > 0 && livingAllies.length <= Math.max(1, Math.floor((state.initialBattleAllies || 1) * 0.5));
        const damagedAlly = livingAllies.some((a) => a.hp / a.maxHp < 0.45);
        if (
          state.farmHp <= 3 ||
          (state.wave >= 2 && state.battleElapsed >= 4.5 && (lowAllies || damagedAlly)) ||
          (state.wave >= 3 && state.battleElapsed >= 3.5)
        ) {
          this._triggerAutoOfficerSupport(state);
        }
      }

      this._updateInterventions(state, bdt);
      this._updateAllies(state, bdt);
      this._updateEnemies(state, bdt);
      this._updateProjectiles(state, bdt);
      this._separateUnits(state, bdt);

      const aliveEnemies = state.enemies.filter((e) => e.alive);
      if (state.farmHp <= 0) {
        state.battleResultSent = true;
        if (this.onBattleDefeat) this.onBattleDefeat();
      } else if (aliveEnemies.length === 0) {
        state.battleResultSent = true;
        if (this.onWaveCleared) this.onWaveCleared();
      }
    }

    _updateInterventions(state, dt) {
      for (let i = state.activeEffects.length - 1; i >= 0; i--) {
        const ef = state.activeEffects[i];
        ef.timer -= dt;

        if (ef.type === 'lime') {
          ef.tickAcc += dt;
          if (ef.tickAcc >= 0.5) {
            ef.tickAcc -= 0.5;
            state.enemies.forEach((e) => {
              if (!e.alive) return;
              if (dist(e.x, e.y, ef.x, ef.y) <= ef.radius + e.radius * 0.5) {
                e.slowTimer = Math.max(e.slowTimer, 1.15);
                this._damageEnemy(state, e, 12, '#e2e8f0', false);
                this.spawnParticles(state, e.x, e.y, '#ffffff', 3, 35, 2.5);
              }
            });
          }
        }

        if (ef.timer <= 0) {
          state.activeEffects.splice(i, 1);
        }
      }
    }

    _updateAllies(state, dt) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      const aliveEnemies = state.enemies.filter((e) => e.alive);
      const aliveAllies = state.allies.filter((a) => a.alive);

      aliveAllies.forEach((a) => {
        if (a.slowTimer > 0) a.slowTimer = Math.max(0, a.slowTimer - dt);
        if (a.armorBreakTimer > 0) a.armorBreakTimer = Math.max(0, a.armorBreakTimer - dt);
        if (a.confuseTimer > 0) a.confuseTimer = Math.max(0, a.confuseTimer - dt);
        if (a.vaccineTimer > 0) a.vaccineTimer = Math.max(0, a.vaccineTimer - dt);

        if (a.colostrumTimer > 0) {
          a.colostrumTimer = Math.max(0, a.colostrumTimer - dt);
          a.hp = Math.min(a.maxHp, a.hp + 5.5 * dt);
        }

        if (a.poisonTimer > 0) {
          a.poisonTimer = Math.max(0, a.poisonTimer - dt);
          a.poisonTick += dt;
          if (a.poisonTick >= 0.85) {
            a.poisonTick -= 0.85;
            this._applyRawAllyDamage(state, a, 9, '#4ade80');
            if (!a.alive) return;
          }
        }

        const speedFactor = a.slowTimer > 0 ? 0.58 : 1.0;
        const atkRate = a.atkSpeed * speedFactor;
        a.cooldown -= dt;

        if (a.confuseTimer > 0) {
          a.x += Math.cos(state.time * 7 + a.animPhase) * 24 * dt;
          a.y += Math.sin(state.time * 8 + a.animPhase) * 24 * dt;
          a.x = Math.max(24, Math.min(w - 24, a.x));
          a.y = Math.max(38, Math.min(h - 24, a.y));
          return;
        }

        if (a.attackType === 'heal') {
          let targetAlly = null;
          let lowestRatio = 0.99;
          aliveAllies.forEach((other) => {
            const r = other.hp / other.maxHp;
            if (r < lowestRatio) {
              lowestRatio = r;
              targetAlly = other;
            }
          });

          if (targetAlly) {
            const d = dist(a.x, a.y, targetAlly.x, targetAlly.y);
            if (d > a.range) {
              const ang = Math.atan2(targetAlly.y - a.y, targetAlly.x - a.x);
              a.x += Math.cos(ang) * a.moveSpeed * speedFactor * dt;
              a.y += Math.sin(ang) * a.moveSpeed * speedFactor * dt;
            } else if (a.cooldown <= 0) {
              a.cooldown = 1 / atkRate;
              a.squash = 0.65;
              const legendHealBoost = a.daysSurvived >= 5 ? 1.3 : 1.0;
              const healVal = Math.round(a.atk * (a.vaccineTimer > 0 ? 1.5 : 1) * legendHealBoost);
              CQ.Audio.playAttack('heal');
              this._spawnProjectile(state, a.x + 8, a.y - 4, targetAlly, 'heal', healVal, '#22c55e', true);
            }
            return;
          }
        }

        if (aliveEnemies.length === 0) return;
        let nearest = null;
        let minD = Infinity;
        aliveEnemies.forEach((e) => {
          const d = dist(a.x, a.y, e.x, e.y);
          if (d < minD) {
            minD = d;
            nearest = e;
          }
        });
        if (!nearest) return;

        const effectiveRange = a.range + nearest.radius * 0.65;
        if (minD > effectiveRange) {
          const ang = Math.atan2(nearest.y - a.y, nearest.x - a.x);
          a.x += Math.cos(ang) * a.moveSpeed * speedFactor * dt;
          a.y += Math.sin(ang) * a.moveSpeed * speedFactor * dt;
        } else if (a.cooldown <= 0) {
          a.cooldown = 1 / atkRate;
          a.squash = 0.72;
          a.squashDir = 1;
          let dmg = a.atk * (a.vaccineTimer > 0 ? 1.5 : 1);
          let isCrit = false;
          // 👑 5일차 전설 종축 각성 (+30% 치명 위력)
          if (a.daysSurvived >= 5) {
            dmg *= 1.3;
            isCrit = true;
          }
          // 🔥 투지 폭발 유전자 (25% 확률 1.5배 치명타!)
          if (a.genes && a.genes.includes('crit_spirit') && Math.random() < 0.25) {
            dmg *= 1.5;
            isCrit = true;
          }
          dmg = Math.round(dmg);

          if (a.attackType === 'ranged' || a.attackType === 'heal') {
            CQ.Audio.playAttack('ranged');
            this._spawnProjectile(state, a.x + 12, a.y - 3, nearest, 'seed', dmg, isCrit ? '#fde047' : '#facc15', false);
          } else {
            CQ.Audio.playAttack('melee');
            this._damageEnemy(state, nearest, dmg, isCrit ? '#fde047' : (a.vaccineTimer > 0 ? '#6ee7b7' : '#ffffff'), true);
          }
        }

        a.x = Math.max(22, Math.min(w - 22, a.x));
        a.y = Math.max(36, Math.min(h - 22, a.y));
      });
    }

    _updateEnemies(state, dt) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      const aliveAllies = state.allies.filter((a) => a.alive);
      const barricade = state.activeEffects.find((ef) => ef.type === 'barricade');

      state.enemies.forEach((e) => {
        if (!e.alive) return;
        if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.vulnTimer > 0) e.vulnTimer = Math.max(0, e.vulnTimer - dt);
        if (e.stunTimer > 0) {
          e.stunTimer = Math.max(0, e.stunTimer - dt);
          return; // 간이진단키트 경직 중!
        }

        const speedFactor = e.slowTimer > 0 ? 0.5 : 1.0;
        const atkRate = e.atkSpeed * speedFactor;
        e.cooldown -= dt;

        let target = null;
        let minD = Infinity;
        aliveAllies.forEach((a) => {
          const d = dist(e.x, e.y, a.x, a.y);
          if (d < minD) {
            minD = d;
            target = a;
          }
        });

        if (target && minD <= e.range + 16) {
          if (e.cooldown <= 0) {
            e.cooldown = 1 / atkRate;
            e.squash = 0.65;
            this._enemyAttack(state, e, target);
          }
        } else {
          let tx = 14;
          let ty = e.y;
          if (target) {
            tx = target.x;
            ty = target.y;
          }
          const ang = Math.atan2(ty - e.y, tx - e.x);
          let nextX = e.x + Math.cos(ang) * e.moveSpeed * speedFactor * dt;
          let nextY = e.y + Math.sin(ang) * e.moveSpeed * speedFactor * dt;

          if (barricade) {
            const stopX = barricade.x + e.radius + 8;
            if (e.x >= barricade.x - 10 && nextX < stopX) {
              nextX = stopX;
              if (Math.random() < 0.08) {
                this.spawnParticles(state, barricade.x + 6, e.y, '#fde047', 2, 30, 2);
              }
            }
          }

          e.x = Math.min(w - 16, nextX);
          e.y = Math.max(36, Math.min(h - 22, nextY));
        }

        if (e.x <= 18) {
          e.alive = false;
          const breachDmg = e.isBoss ? 2 : 1;
          state.farmHp = Math.max(0, state.farmHp - breachDmg);
          state.screenShake = Math.max(state.screenShake, 9);
          CQ.Audio.playAlert();
          this.spawnParticles(state, 18, e.y, '#ef4444', 18, 95, 4);
          this.spawnFloatText(state, 46, e.y, `방어선 돌파 -${breachDmg}❤️`, '#fca5a5', 13);
          if (this.onFarmDamaged) this.onFarmDamaged(e, breachDmg);
        }
      });
    }

    _enemyAttack(state, enemy, target) {
      let dmg = enemy.atk;
      let isCrit = false;
      if (enemy.effect === 'fastCrit' && Math.random() < 0.3) {
        dmg = Math.round(dmg * 1.35);
        isCrit = true;
      }

      if (enemy.range >= 70) {
        this._spawnProjectile(state, enemy.x - 10, enemy.y, target, 'enemy', dmg, enemy.color, false, enemy);
      } else {
        CQ.Audio.playEnemyHit();
        this._hitAllyWithDisease(state, target, enemy, dmg, isCrit);
      }
    }

    _hitAllyWithDisease(state, ally, enemy, rawDmg, isCrit) {
      if (!ally || !ally.alive) return;
      const effectiveDef = Math.max(0, ally.def - (ally.armorBreakTimer > 0 ? 5 : 0));
      const armorMult = ally.armorBreakTimer > 0 ? 1.25 : 1.0;
      // 🏅 3일차 베테랑 각성: 받는 피해 -10%
      const vetReduction = ally.daysSurvived >= 3 ? 0.9 : 1.0;
      const finalDmg = Math.max(3, Math.round((rawDmg - effectiveDef) * armorMult * vetReduction));

      this._applyRawAllyDamage(state, ally, finalDmg, isCrit ? '#fb7185' : '#fda4af');

      if (enemy.effect === 'aoe') {
        this.spawnParticles(state, ally.x, ally.y, '#f43f5e', 14, 80, 3.5);
        state.allies.forEach((other) => {
          if (other !== ally && other.alive && dist(other.x, other.y, ally.x, ally.y) <= 64) {
            this._applyRawAllyDamage(state, other, Math.max(2, Math.round(finalDmg * 0.55)), '#fda4af');
          }
        });
      }

      if (!ally.alive) return;

      const ef = enemy.effect;
      if (ef === 'slow' || ef === 'armorBreak' || ef === 'poison' || ef === 'confuse') {
        if (ally.vaccineTimer > 0) {
          if (Math.random() < 0.45) {
            this.spawnFloatText(state, ally.x, ally.y - 16, '💉면역!', '#6ee7b7', 10);
          }
        } else {
          // 🏅 3일차 베테랑 질병저항 50% + 💉선천 항체 유전자 -40% 중첩 적용!
          let debuffScale = 1.0;
          if (ally.daysSurvived >= 3) debuffScale *= 0.5;
          if (ally.genes && ally.genes.includes('antibody_plus')) debuffScale *= 0.6;

          if (ef === 'slow') {
            ally.slowTimer = Math.max(ally.slowTimer, 3.2 * debuffScale);
            if (!ally.speech && Math.random() < 0.4) this.say(ally, 'slow');
          } else if (ef === 'armorBreak') {
            ally.armorBreakTimer = Math.max(ally.armorBreakTimer, 4.5 * debuffScale);
            if (!ally.speech && Math.random() < 0.45) this.say(ally, 'armorBreak');
          } else if (ef === 'poison') {
            ally.poisonTimer = Math.max(ally.poisonTimer, 4.2 * debuffScale);
            if (!ally.speech && Math.random() < 0.45) this.say(ally, 'poison');
          } else if (ef === 'confuse' && Math.random() < 0.6) {
            ally.confuseTimer = Math.max(ally.confuseTimer, 2.0 * debuffScale);
            this.say(ally, 'confuse');
          }
        }
      }

      if (!ally.speech && Math.random() < 0.22) {
        this.say(ally, 'hit');
      }
    }

    _applyRawAllyDamage(state, ally, dmg, color) {
      if (!ally.alive) return;
      let rem = dmg;
      if (ally.shield > 0) {
        const absorbed = Math.min(ally.shield, rem);
        ally.shield -= absorbed;
        rem -= absorbed;
      }
      ally.hp -= rem;
      ally.hitFlash = 0.9;
      ally.squash = 0.55;
      ally.squashDir = -1;
      this.spawnFloatText(state, ally.x, ally.y, `-${dmg}`, color || '#fda4af', 11);

      if (ally.hp <= 0) {
        ally.hp = 0;
        ally.alive = false;
        this.spawnParticles(state, ally.x, ally.y, '#fef08a', 14, 80, 3.5);
        this.spawnFloatText(state, ally.x, ally.y - 8, `${ally.nickname} 후퇴!`, '#fde047', 10);
      }
    }

    _damageEnemy(state, enemy, rawDmg, color, withParticles) {
      if (!enemy || !enemy.alive) return;
      const isVuln = enemy.vulnTimer > 0;
      const def = isVuln ? 0 : enemy.def;
      const dmg = Math.max(2, Math.round((rawDmg - def) * (isVuln ? 1.6 : 1.0)));
      enemy.hp -= dmg;
      enemy.hitFlash = 0.95;
      enemy.squash = 0.6;
      if (withParticles) {
        this.spawnParticles(state, enemy.x, enemy.y, isVuln ? '#38bdf8' : enemy.color, 6, 65, 2.8);
      }
      this.spawnFloatText(state, enemy.x, enemy.y, isVuln ? `-${dmg}!` : `-${dmg}`, isVuln ? '#7dd3fc' : (color || '#ffffff'), isVuln ? 13 : 12);

      if (enemy.hp <= 0) {
        enemy.hp = 0;
        enemy.alive = false;
        state.screenShake = Math.max(state.screenShake, enemy.isBoss ? 8 : 2.5);
        this.spawnParticles(state, enemy.x, enemy.y, enemy.color, enemy.isBoss ? 28 : 12, 95, 3.8);
        if (this.onEnemyKilled) this.onEnemyKilled(enemy);
      }
    }

    _spawnProjectile(state, x, y, target, kind, value, color, isHeal, sourceEnemy) {
      const ang = Math.atan2(target.y - y, target.x - x);
      const sp = kind === 'heal' ? 230 : (kind === 'seed' ? 290 : 210);
      state.projectiles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        speed: sp,
        target,
        kind,
        value,
        color,
        isHeal,
        sourceEnemy: sourceEnemy || null,
        life: 2.0
      });
    }

    _updateProjectiles(state, dt) {
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.life -= dt;
        if (p.life <= 0 || !p.target || !p.target.alive) {
          state.projectiles.splice(i, 1);
          continue;
        }
        const ang = Math.atan2(p.target.y - p.y, p.target.x - p.x);
        p.vx = Math.cos(ang) * p.speed;
        p.vy = Math.sin(ang) * p.speed;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (dist(p.x, p.y, p.target.x, p.target.y) <= 15) {
          if (p.isHeal) {
            const healed = Math.min(p.target.maxHp - p.target.hp, p.value);
            p.target.hp = Math.min(p.target.maxHp, p.target.hp + p.value);
            p.target.squash = 0.45;
            this.spawnParticles(state, p.target.x, p.target.y, '#4ade80', 7, 50, 2.8);
            this.spawnFloatText(state, p.target.x, p.target.y, `+${Math.max(1, Math.round(healed))}`, '#4ade80', 11);
          } else if (p.kind === 'enemy') {
            CQ.Audio.playEnemyHit();
            this._hitAllyWithDisease(state, p.target, p.sourceEnemy, p.value, false);
          } else {
            this._damageEnemy(state, p.target, p.value, '#fef08a', true);
          }
          state.projectiles.splice(i, 1);
        }
      }
    }

    _separateUnits(state, dt) {
      const allyMinDist = state.farmId === 'chicken' ? 22 : (state.farmId === 'pig' ? 25 : 29);
      const pushGroup = (arr, minDist) => {
        for (let i = 0; i < arr.length; i++) {
          const a = arr[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < arr.length; j++) {
            const b = arr[j];
            if (!b.alive) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d > 0.1 && d < minDist) {
              const push = ((minDist - d) / minDist) * 42 * dt;
              const nx = dx / d;
              const ny = dy / d;
              a.x -= nx * push;
              a.y -= ny * push;
              b.x += nx * push;
              b.y += ny * push;
            }
          }
        }
      };
      pushGroup(state.allies, allyMinDist);
      pushGroup(state.enemies, 24);
    }
  }

  CQ.BattleEngine = BattleEngine;
})(window.CQ);
