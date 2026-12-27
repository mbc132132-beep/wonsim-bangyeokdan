/* 원심방역단 2.0 — TFT 유전자 시너지(2·3중첩), 4종 변이 패시브, 방역 9:1 규칙, 방역사 출동 오토배틀 엔진 */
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
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 12,
          r: radius * (0.65 + Math.random() * 0.7), color,
          life: 0.42 + Math.random() * 0.32, maxLife: 0.74
        });
      }
    }

    spawnFloatText(state, x, y, text, color = '#ffffff', size = 12) {
      state.floatTexts.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y - 14, vy: -24, text, color, size, life: 1.1
      });
    }

    dispatchOfficer(state, targetX, targetY, speechText) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      state.officerAppearedInRun = true;
      state.officer = {
        active: true, phase: 'enter',
        x: -26, y: Math.max(66, Math.min(h - 42, targetY)),
        targetX: Math.max(46, Math.min(w * 0.45, targetX - 24)),
        targetY: Math.max(66, Math.min(h - 42, targetY)),
        stayTimer: 3.6, speech: speechText, speechTimer: 3.9
      };
      CQ.Audio.playOfficerDispatch();
    }

    layoutPrepEntities(state) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      state.allies.forEach((a) => {
        if (!a.alive || a.isClone) return;
        const pos = this.renderer.getSlotCenter(a.slotIndex);
        a.x = pos.x;
        a.y = pos.y;
      });

      const leftEdge = this.renderer.gridRects.length > 1 ? this.renderer.gridRects[1].x + this.renderer.gridRects[1].w + 18 : w * 0.62;
      const areaW = Math.max(52, w - 16 - leftEdge);
      const areaTop = 58;
      const areaH = Math.max(80, h - 84);
      const livingEnemies = state.enemies.filter((e) => e.alive);
      const cols = livingEnemies.length > 4 ? 2 : 1;
      const rows = Math.max(1, Math.ceil(livingEnemies.length / cols));

      livingEnemies.forEach((e, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        e.x = leftEdge + areaW * (cols === 1 ? 0.5 : (c + 0.5) / cols);
        e.y = areaTop + areaH * ((r + 0.5) / rows);
      });
    }

    beginBattle(state) {
      state.projectiles = [];
      state.activeEffects = [];
      state.lightningArcs = [];
      state.battleResultSent = false;
      state.battleIntroTimer = 1.1;
      state.battleElapsed = 0;

      // 이전 전투 복제 송아지 정리
      state.allies = state.allies.filter((a) => a.alive && !a.isClone);

      const w = this.renderer.width;
      const h = this.renderer.height;
      const syn = CQ.DATA.computeSynergies(state.allies);
      state.activeSynergies = syn;

      const hasPreVaccine = !!state.bioFlags.fmdVaccineActive;
      const purifierShield = state.relics.has('auto_purifier') ? 30 : 0;

      state.allies.forEach((a) => {
        const pos = this.renderer.getSlotCenter(a.slotIndex);
        a.x = Math.min(w * 0.45, pos.x);
        a.y = Math.max(44, Math.min(h - 32, pos.y));
        a.cooldown = 0.25 + Math.random() * 0.25;
        a.slowTimer = 0;
        a.armorBreakTimer = 0;
        a.vaccineTimer = hasPreVaccine ? 8.0 : 0; // 구제역 선제 백신 발효!
        a.splitUsed = false;
        a.cheatDeathUsed = false;
        a.antibodyStacks = 0;

        // 🥛 초유 시너지 2/3중첩 보호막 + 재생
        a.shield = purifierShield + (syn.colostrum >= 2 ? 45 : 0);
        a.colostrumTimer = syn.colostrum >= 3 ? 99 : 0;
      });

      // ⚡ 증식 시너지 3중첩: 복제 송아지 1마리 즉시 추가 출격!
      if (syn.swarm >= 3) {
        const calf = CQ.DATA.createAllyInstance('cow_calf', 0, state.usedTags, { rarity: 'rare', isClone: true, synergy: 'swarm' });
        calf.x = w * 0.34;
        calf.y = h * 0.5;
        calf.shield = 25;
        state.allies.push(calf);
        this.spawnParticles(state, calf.x, calf.y, '#34d399', 16, 75, 3.5);
        this.say(calf, 'synergy3', '⚡증식 3중첩! 송아지 출격!', 2.9);
      }

      state.initialBattleAllies = state.allies.length;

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

      // 조기 신고 모범 보상: 방역본부 방역사 전투 시작과 함께 선제 지원 출동!
      if (state.bioFlags.earlyReportNext) {
        state.bioFlags.earlyReportNext = false;
        this.dispatchOfficer(state, w * 0.36, h * 0.45, CQ.DATA.OFFICER_LINES.early_support);
        state.allies.forEach((a) => { a.shield += 35; });
      }
      state.bioFlags.delayedReportNext = false;
      state.bioFlags.extraMosquitoNext = false;

      // 출동 대사
      const mutant = state.allies.find((a) => a.mutantId);
      const desc = state.allies.find((a) => a.isDescendant);
      if (mutant) this.say(mutant, 'mutantStart', undefined, 2.9);
      else if (desc) this.say(desc, 'lineageStart', undefined, 2.9);
      else if (state.allies[0]) this.say(state.allies[0], 'battleStart', undefined, 2.8);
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
      state.activeEffects.forEach((ef) => { ef.x *= rx; ef.y *= ry; });
      if (state.officer && state.officer.active) {
        state.officer.x *= rx; state.officer.y *= ry;
        state.officer.targetX *= rx; state.officer.targetY *= ry;
      }
    }

    applyPrepAoeDamage(state, damage, label, color) {
      const living = state.enemies.filter((e) => e.alive);
      if (living.length === 0) return 0;
      CQ.Audio.playBomb();
      state.screenShake = Math.max(state.screenShake, 7);
      let kills = 0;
      living.forEach((e) => {
        const rem = state.enemies.filter((x) => x.alive).length;
        let hp = e.hp - damage;
        if (hp <= 0 && (rem <= 1 || e.isBoss)) hp = Math.max(1, e.isBoss ? Math.round(e.maxHp * 0.12) : 1);
        e.hp = Math.max(0, hp);
        e.hitFlash = 1.0;
        e.squash = 0.7;
        this.spawnParticles(state, e.x, e.y, color || '#fb923c', 12, 85);
        this.spawnFloatText(state, e.x, e.y, `${label} -${damage}`, color || '#fdba74', 12);
        if (e.hp <= 0) {
          e.alive = false;
          kills++;
          if (this.onEnemyKilled) this.onEnemyKilled(e);
        }
      });
      return kills;
    }

    triggerIntervention(state, type, x, y) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      const info = CQ.DATA.INTERVENTIONS[type];
      if (!info) return false;

      this.dispatchOfficer(state, x, y, CQ.DATA.OFFICER_LINES[type] || CQ.DATA.OFFICER_LINES.auto_support);

      if (type === 'lime') {
        CQ.Audio.playLime();
        state.activeEffects.push({ type: 'lime', x, y, radius: info.radius, timer: info.duration, maxDuration: info.duration, tickAcc: 0.45 });
        this.spawnParticles(state, x, y, '#ffffff', 30, 105, 4.5);
        this.spawnFloatText(state, x, y - 16, '🚿 생석회 광역 소독!', '#f8fafc', 13);
        state.allies.forEach((a) => { if (a.alive && dist(a.x, a.y, x, y) <= info.radius + 55) this.say(a, 'lime', undefined, 2.7); });
        return true;
      }
      if (type === 'vaccine') {
        CQ.Audio.playVaccine();
        state.activeEffects.push({ type: 'vaccine', x, y, radius: info.radius, timer: 0.85, maxDuration: 0.85 });
        this.spawnParticles(state, x, y, '#34d399', 26, 95, 4);
        this.spawnFloatText(state, x, y - 20, '💉 긴급 링 백신!', '#6ee7b7', 13);
        const living = state.allies.filter((a) => a.alive);
        let buffed = living.filter((a) => dist(a.x, a.y, x, y) <= info.radius + 16);
        if (buffed.length === 0 && living.length > 0) {
          living.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
          buffed = [living[0]];
        }
        buffed.forEach((a) => {
          const healAmt = Math.round(a.maxHp * 0.45);
          a.hp = Math.min(a.maxHp, a.hp + healAmt);
          a.vaccineTimer = info.duration;
          a.slowTimer = 0; a.armorBreakTimer = 0; a.squash = 0.75;
          this.spawnFloatText(state, a.x, a.y + 18, `+${healAmt} 면역·공1.5×`, '#34d399', 10.5);
          this.say(a, 'vaccine', '아 따가워!!', 2.8);
        });
        return true;
      }
      if (type === 'barricade') {
        CQ.Audio.playBarricade();
        const bx = Math.max(w * 0.34, Math.min(w * 0.72, x));
        state.activeEffects.push({ type: 'barricade', x: bx, y: h / 2, timer: info.duration, maxDuration: info.duration });
        state.screenShake = Math.max(state.screenShake, 5);
        this.spawnFloatText(state, bx, 58, '🚧 이동중지 통제선!', '#fde047', 13);
        state.enemies.forEach((e) => {
          if (e.alive && e.x < bx + e.radius + 10 && e.x > bx - 35) e.x = Math.min(w - 16, bx + e.radius + 12);
        });
        if (state.allies[0]) this.say(state.allies[0], 'barricade', undefined, 2.7);
        return true;
      }
      if (type === 'diag_kit') {
        CQ.Audio.playDiagKit();
        state.activeEffects.push({ type: 'diag_kit', x, y, radius: info.radius, timer: 1.0, maxDuration: 1.0 });
        this.spawnParticles(state, x, y, '#38bdf8', 24, 90, 3.6);
        this.spawnFloatText(state, x, y - 20, '🔬 현장 진단! 약점 노출!', '#7dd3fc', 13);
        const living = state.enemies.filter((e) => e.alive);
        let targets = living.filter((e) => dist(e.x, e.y, x, y) <= info.radius + e.radius);
        if (targets.length === 0 && living.length > 0) {
          living.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
          targets = [living[0]];
        }
        targets.forEach((e) => {
          e.vulnTimer = info.duration; e.stunTimer = 2.0; e.hitFlash = 1.0;
          this.spawnFloatText(state, e.x, e.y, '🎯방어0 · 피해1.6×', '#38bdf8', 11);
        });
        if (state.allies[0]) this.say(state.allies[0], 'diagKit', undefined, 2.7);
        return true;
      }
      if (type === 'spray_truck') {
        CQ.Audio.playSprayTruck();
        state.activeEffects.push({ type: 'spray_truck', x: 0, y: h / 2, radius: info.radius, timer: info.duration, maxDuration: info.duration });
        state.screenShake = Math.max(state.screenShake, 6);
        this.spawnFloatText(state, w * 0.5, 58, '🚚 거점 소독차 고압 분무!', '#bae6fd', 13);
        state.enemies.forEach((e) => {
          if (!e.alive) return;
          e.x = Math.min(w - 22, e.x + (e.isBoss ? 52 : 90));
          e.slowTimer = Math.max(e.slowTimer, 2.2);
          this._damageEnemy(state, e, 40, '#bae6fd', true);
        });
        state.allies.forEach((a) => {
          if (!a.alive) return;
          a.slowTimer = 0; a.armorBreakTimer = 0;
          a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.18));
        });
        if (state.allies[0]) this.say(state.allies[0], 'sprayTruck', undefined, 2.8);
        return true;
      }
      return false;
    }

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
        a.shield += 30;
        a.slowTimer = 0; a.armorBreakTimer = 0;
        this.spawnFloatText(state, a.x, a.y + 14, `🩺지원 +${heal}`, '#93c5fd', 10.5);
      });
      state.enemies.forEach((e) => {
        if (!e.alive) return;
        e.x = Math.min(w - 20, e.x + 36);
        this._damageEnemy(state, e, 24, '#93c5fd', true);
      });
      if (this.onAutoOfficerSupport) this.onAutoOfficerSupport();
    }

    update(state, rawDt) {
      const dt = Math.min(0.05, rawDt);
      const speedMult = state.phase === 'battle' ? (state.battleSpeed || 1) : 1;
      const bdt = dt * speedMult;

      state.time += dt;
      if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 22);

      state.allies.forEach((a) => {
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 4.5);
        if (a.squash > 0) a.squash = Math.max(0, a.squash - dt * 4.0);
        if (a.speechTimer > 0) { a.speechTimer -= dt; if (a.speechTimer <= 0) a.speech = null; }
      });
      state.enemies.forEach((e) => {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 4.5);
        if (e.squash > 0) e.squash = Math.max(0, e.squash - dt * 4.0);
      });

      if (state.lightningArcs) {
        for (let i = state.lightningArcs.length - 1; i >= 0; i--) {
          state.lightningArcs[i].life -= dt;
          if (state.lightningArcs[i].life <= 0) state.lightningArcs.splice(i, 1);
        }
      }

      if (state.officer && state.officer.active) {
        const of = state.officer;
        if (of.speechTimer > 0) of.speechTimer -= dt;
        if (of.phase === 'enter') {
          of.x += 170 * dt;
          if (of.x >= of.targetX) { of.x = of.targetX; of.phase = 'stay'; }
        } else if (of.phase === 'stay') {
          of.stayTimer -= dt;
          if (of.stayTimer <= 0) of.phase = 'exit';
        } else {
          of.x -= 155 * dt;
          if (of.x < -40) of.active = false;
        }
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.floatTexts.length - 1; i >= 0; i--) {
        const ft = state.floatTexts[i];
        ft.y += ft.vy * dt; ft.life -= dt;
        if (ft.life <= 0) state.floatTexts.splice(i, 1);
      }

      if (state.phase !== 'battle' || state.battleResultSent) return;

      if (state.battleIntroTimer > 0) {
        state.battleIntroTimer = Math.max(0, state.battleIntroTimer - dt);
        return;
      }

      state.battleElapsed += bdt;

      if (!state.officerAppearedInRun && !state.autoSupportTriggered) {
        const livingAllies = state.allies.filter((a) => a.alive);
        if (state.farmHp <= 3 || (state.floor >= 2 && state.battleElapsed >= 4.5 && livingAllies.length <= Math.max(1, Math.floor((state.initialBattleAllies || 1) * 0.5)))) {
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
              if (e.alive && dist(e.x, e.y, ef.x, ef.y) <= ef.radius + e.radius * 0.5) {
                e.slowTimer = Math.max(e.slowTimer, 1.15);
                this._damageEnemy(state, e, 13, '#e2e8f0', false);
              }
            });
          }
        }
        if (ef.timer <= 0) state.activeEffects.splice(i, 1);
      }
    }

    _updateAllies(state, dt) {
      const w = this.renderer.width;
      const h = this.renderer.height;
      const syn = state.activeSynergies || { frenzy: 0, colostrum: 0, fortress: 0, swarm: 0 };
      const aliveEnemies = state.enemies.filter((e) => e.alive);
      const aliveAllies = state.allies.filter((a) => a.alive);

      aliveAllies.forEach((a) => {
        if (a.slowTimer > 0) a.slowTimer = Math.max(0, a.slowTimer - dt);
        if (a.armorBreakTimer > 0) a.armorBreakTimer = Math.max(0, a.armorBreakTimer - dt);
        if (a.vaccineTimer > 0) a.vaccineTimer = Math.max(0, a.vaccineTimer - dt);

        // 🥛 초유 3중첩 팀 전체 매초 HP 재생!
        if (a.colostrumTimer > 0) {
          a.hp = Math.min(a.maxHp, a.hp + 8 * dt);
        }

        const speedFactor = a.slowTimer > 0 ? 0.58 : 1.0;
        const synSpd = (syn.swarm >= 2 ? 1.18 : 1.0) * (syn.frenzy >= 3 ? 1.35 : 1.0);
        const atkRate = a.atkSpeed * speedFactor * synSpd;
        a.cooldown -= dt;

        if (a.attackType === 'heal') {
          let targetAlly = null;
          let lowestRatio = 0.99;
          aliveAllies.forEach((other) => {
            const r = other.hp / other.maxHp;
            if (r < lowestRatio) { lowestRatio = r; targetAlly = other; }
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
              const healVal = Math.round(a.atk * (a.vaccineTimer > 0 ? 1.5 : 1) * (a.daysSurvived >= 5 ? 1.3 : 1));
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
          if (d < minD) { minD = d; nearest = e; }
        });
        if (!nearest) return;

        if (minD > a.range + nearest.radius * 0.65) {
          const ang = Math.atan2(nearest.y - a.y, nearest.x - a.x);
          a.x += Math.cos(ang) * a.moveSpeed * speedFactor * dt;
          a.y += Math.sin(ang) * a.moveSpeed * speedFactor * dt;
        } else if (a.cooldown <= 0) {
          a.cooldown = 1 / atkRate;
          a.squash = 0.72;
          a.squashDir = 1;

          // 공격력 산출 (광폭 시너지 + 항체 폭주 + 5일 전설 각성 + 투지 치명타!)
          let dmg = a.atk * (a.vaccineTimer > 0 ? 1.5 : 1);
          if (syn.frenzy >= 2) dmg *= 1.2;
          if (syn.frenzy >= 3) {
            const missingRatio = Math.max(0, 1 - a.hp / a.maxHp);
            dmg *= 1 + missingRatio * 0.6;
          }
          if (a.antibodyStacks > 0) dmg *= 1 + a.antibodyStacks * 0.12;

          let isCrit = false;
          if (a.daysSurvived >= 5) { dmg *= 1.3; isCrit = true; }
          if (a.genes && a.genes.includes('crit_spirit') && Math.random() < 0.25) { dmg *= 1.5; isCrit = true; }
          dmg = Math.round(dmg);

          if (a.attackType === 'heal') {
            CQ.Audio.playAttack('ranged');
            this._spawnProjectile(state, a.x + 12, a.y - 3, nearest, 'seed', dmg, '#fef08a', false);
          } else {
            // ★ 변이 소 특수 공격!
            if (a.mutantId === 'spark_black') {
              CQ.Audio.playAttack('lightning');
              this._damageEnemy(state, nearest, dmg, '#e879f9', true);
              // 연쇄 번개 주변 적 2마리!
              const others = aliveEnemies.filter((e) => e !== nearest && e.alive && dist(e.x, e.y, nearest.x, nearest.y) <= 130).slice(0, 2);
              others.forEach((o) => {
                state.lightningArcs.push({ x1: nearest.x, y1: nearest.y, x2: o.x, y2: o.y, life: 0.25 });
                this._damageEnemy(state, o, Math.round(dmg * 0.65), '#c084fc', true);
              });
            } else if (a.mutantId === 'bulldozer_hanwoo') {
              CQ.Audio.playAttack('melee');
              state.screenShake = Math.max(state.screenShake, 4);
              this._damageEnemy(state, nearest, dmg, '#fb923c', true);
              // 광역 넉백!
              aliveEnemies.forEach((e) => {
                if (e.alive && dist(e.x, e.y, nearest.x, nearest.y) <= 68) {
                  e.x = Math.min(w - 18, e.x + (e.isBoss ? 18 : 38));
                  e.squash = 0.6;
                }
              });
            } else {
              CQ.Audio.playAttack('melee');
              this._damageEnemy(state, nearest, dmg, isCrit ? '#fde047' : (a.vaccineTimer > 0 ? '#6ee7b7' : '#ffffff'), true);
            }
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
        if (e.stunTimer > 0) { e.stunTimer = Math.max(0, e.stunTimer - dt); return; }

        const speedFactor = e.slowTimer > 0 ? 0.5 : 1.0;
        const atkRate = e.atkSpeed * speedFactor;
        e.cooldown -= dt;

        let target = null;
        let minD = Infinity;
        aliveAllies.forEach((a) => {
          const d = dist(e.x, e.y, a.x, a.y);
          if (d < minD) { minD = d; target = a; }
        });

        if (target && minD <= e.range + 16) {
          if (e.cooldown <= 0) {
            e.cooldown = 1 / atkRate;
            e.squash = 0.65;
            if (e.range >= 70) {
              this._spawnProjectile(state, e.x - 10, e.y, target, 'enemy', e.atk, e.color, false, e);
            } else {
              CQ.Audio.playEnemyHit();
              this._hitAllyWithDisease(state, target, e, e.atk);
            }
          }
        } else {
          const tx = target ? target.x : 14;
          const ty = target ? target.y : e.y;
          const ang = Math.atan2(ty - e.y, tx - e.x);
          let nextX = e.x + Math.cos(ang) * e.moveSpeed * speedFactor * dt;
          let nextY = e.y + Math.sin(ang) * e.moveSpeed * speedFactor * dt;

          if (barricade) {
            const stopX = barricade.x + e.radius + 8;
            if (e.x >= barricade.x - 10 && nextX < stopX) nextX = stopX;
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

          // 방역 리포트 원인 기록
          if (state.bioReport) state.bioReport.lastBreachEnemy = e.diseaseId;
          if (this.onFarmDamaged) this.onFarmDamaged(e, breachDmg);
        }
      });
    }

    _hitAllyWithDisease(state, ally, enemy, rawDmg) {
      if (!ally || !ally.alive) return;
      const syn = state.activeSynergies || { frenzy: 0, colostrum: 0, fortress: 0, swarm: 0 };
      const synDef = syn.fortress >= 2 ? 5 : 0;
      const vacDef = state.bioFlags.fmdVaccineActive ? 3 : 0;
      const effectiveDef = Math.max(0, ally.def + synDef + vacDef - (ally.armorBreakTimer > 0 ? 5 : 0));
      const armorMult = ally.armorBreakTimer > 0 ? 1.25 : 1.0;
      const vetRed = ally.daysSurvived >= 3 ? 0.9 : 1.0;
      const finalDmg = Math.max(3, Math.round((rawDmg - effectiveDef) * armorMult * vetRed));

      // 🛡️ 철벽 3중첩 근접 반사 피해!
      if (syn.fortress >= 3 && enemy && enemy.alive && enemy.range < 70) {
        this._damageEnemy(state, enemy, 18, '#7dd3fc', false);
      }

      // ☢️ 항체 돌연변이 소: 피격될 때마다 공격력 +12% 폭증!
      if (ally.mutantId === 'antibody_cow') {
        ally.antibodyStacks = Math.min(10, (ally.antibodyStacks || 0) + 1);
        this.spawnFloatText(state, ally.x, ally.y - 22, `☢️폭주×${ally.antibodyStacks}`, '#4ade80', 10);
      }

      this._applyRawAllyDamage(state, ally, finalDmg, '#fda4af');
      if (!ally.alive) return;

      // 🫧 분열 초유젖소 패시브: HP 55% 이하 시 전 아군 회복 + 복제 송아지 소환!
      if (ally.mutantId === 'split_holstein' && !ally.splitUsed && ally.hp / ally.maxHp <= 0.55) {
        ally.splitUsed = true;
        CQ.Audio.playColostrum();
        state.allies.forEach((other) => {
          if (other.alive) other.hp = Math.min(other.maxHp, other.hp + Math.round(other.maxHp * 0.35));
        });
        const calf = CQ.DATA.createAllyInstance('cow_calf', 0, state.usedTags, { rarity: 'rare', isClone: true, synergy: 'colostrum' });
        calf.x = Math.min(this.renderer.width - 40, ally.x + 26);
        calf.y = ally.y + 10;
        state.allies.push(calf);
        this.spawnParticles(state, ally.x, ally.y, '#fef08a', 20, 90, 4);
        this.say(ally, 'mutantStart', '🫧분열 초유 폭발!!', 2.8);
      }

      // 방역 리포트용 카운트
      if (state.bioReport) {
        if (enemy.isMosquito) state.bioReport.mosquitoHits += 1;
        else if (enemy.effect === 'slow') state.bioReport.fmdHits += 1;
        else if (enemy.effect === 'armorBreak') state.bioReport.lumpyHits += 1;
      }

      // 질병 디버프 (백신 면역 / 항체 돌연변이 완전 면역 / 선제 구제역 백신 면역!)
      const isFmdImmune = enemy.effect === 'slow' && state.bioFlags.fmdVaccineActive;
      if (ally.vaccineTimer > 0 || ally.mutantId === 'antibody_cow' || isFmdImmune) {
        if (Math.random() < 0.4) this.spawnFloatText(state, ally.x, ally.y - 16, '💉면역!', '#6ee7b7', 10);
        return;
      }

      let debuffScale = 1.0;
      if (ally.daysSurvived >= 3) debuffScale *= 0.5;
      if (syn.fortress >= 3) debuffScale *= 0.4;
      if (ally.genes && ally.genes.includes('antibody_plus')) debuffScale *= 0.6;

      if (enemy.effect === 'slow') {
        ally.slowTimer = Math.max(ally.slowTimer, 3.2 * debuffScale);
        if (!ally.speech && Math.random() < 0.4) this.say(ally, 'slow');
      } else if (enemy.effect === 'armorBreak') {
        ally.armorBreakTimer = Math.max(ally.armorBreakTimer, 4.5 * debuffScale);
        if (!ally.speech && Math.random() < 0.45) this.say(ally, 'armorBreak');
      } else if (!ally.speech && Math.random() < 0.22) {
        this.say(ally, 'hit');
      }
    }

    _applyRawAllyDamage(state, ally, dmg, color) {
      if (!ally.alive) return;
      const syn = state.activeSynergies || {};
      let rem = dmg;
      if (ally.shield > 0) {
        const ab = Math.min(ally.shield, rem);
        ally.shield -= ab;
        rem -= ab;
      }
      ally.hp -= rem;
      ally.hitFlash = 0.9;
      ally.squash = 0.55;
      ally.squashDir = -1;
      this.spawnFloatText(state, ally.x, ally.y, `-${dmg}`, color || '#fda4af', 11);

      // 🥛 초유 3중첩 치명 피해 1회 방어!
      if (ally.hp <= 0 && syn.colostrum >= 3 && !ally.cheatDeathUsed) {
        ally.cheatDeathUsed = true;
        ally.hp = Math.round(ally.maxHp * 0.25);
        ally.shield += 35;
        this.spawnParticles(state, ally.x, ally.y, '#fef08a', 14, 75, 3.5);
        this.say(ally, 'synergy3', '🥛황금 초유로 버텼다!!', 2.8);
        return;
      }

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
      const dmg = Math.max(2, Math.round((rawDmg - (isVuln ? 0 : enemy.def)) * (isVuln ? 1.6 : 1.0)));
      enemy.hp -= dmg;
      enemy.hitFlash = 0.95;
      enemy.squash = 0.6;
      if (withParticles) this.spawnParticles(state, enemy.x, enemy.y, isVuln ? '#38bdf8' : enemy.color, 6, 65, 2.8);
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
      const sp = kind === 'heal' ? 235 : 220;
      state.projectiles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, speed: sp, target, kind, value, color, isHeal, sourceEnemy: sourceEnemy || null, life: 2.0 });
    }

    _updateProjectiles(state, dt) {
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.life -= dt;
        if (p.life <= 0 || !p.target || !p.target.alive) { state.projectiles.splice(i, 1); continue; }
        const ang = Math.atan2(p.target.y - p.y, p.target.x - p.x);
        p.x += Math.cos(ang) * p.speed * dt;
        p.y += Math.sin(ang) * p.speed * dt;
        if (dist(p.x, p.y, p.target.x, p.target.y) <= 15) {
          if (p.isHeal) {
            const healed = Math.min(p.target.maxHp - p.target.hp, p.value);
            p.target.hp = Math.min(p.target.maxHp, p.target.hp + p.value);
            this.spawnParticles(state, p.target.x, p.target.y, '#4ade80', 7, 50, 2.8);
            this.spawnFloatText(state, p.target.x, p.target.y, `+${Math.max(1, Math.round(healed))}`, '#4ade80', 11);
          } else if (p.kind === 'enemy') {
            CQ.Audio.playEnemyHit();
            this._hitAllyWithDisease(state, p.target, p.sourceEnemy, p.value);
          } else {
            this._damageEnemy(state, p.target, p.value, '#fef08a', true);
          }
          state.projectiles.splice(i, 1);
        }
      }
    }

    _separateUnits(state, dt) {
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
              a.x -= (dx / d) * push; a.y -= (dy / d) * push;
              b.x += (dx / d) * push; b.y += (dy / d) * push;
            }
          }
        }
      };
      pushGroup(state.allies, 29);
      pushGroup(state.enemies, 24);
    }
  }

  CQ.BattleEngine = BattleEngine;
})(window.CQ);
