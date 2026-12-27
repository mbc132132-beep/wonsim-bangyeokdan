/* 원심방역단 2.0 — 소 농가 3품종 + 4종 과가속 변이 소 + 매개모기 + 방역사 + 도감 초상화 Canvas 렌더러 */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  class BattleRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 390;
      this.height = 300;
      this.dpr = window.devicePixelRatio || 1;
      this.gridRows = 3;
      this.gridCols = 2;
      this.gridRects = [];
    }

    resize() {
      if (!this.canvas || !this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      const nextW = Math.min(1200, Math.round(rect.width));
      const nextH = Math.min(1600, Math.round(rect.height));
      const targetW = Math.round(nextW * this.dpr);
      const targetH = Math.round(nextH * this.dpr);
      if (this.canvas.width === targetW && this.canvas.height === targetH && this.width === nextW && this.height === nextH) return;
      this.width = nextW;
      this.height = nextH;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.computeGridRects();
    }

    computeGridRects() {
      const w = this.width;
      const h = this.height;
      const padTop = 36;
      const padBottom = 14;
      const padLeft = 14;
      const gridW = Math.min(w * 0.54, 218);
      const gridH = Math.max(120, h - padTop - padBottom);
      const gapX = 7;
      const gapY = 7;
      const cellW = (gridW - gapX) / 2;
      const cellH = (gridH - gapY * 2) / 3;

      this.gridRects = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const x = padLeft + c * (cellW + gapX);
          const y = padTop + r * (cellH + gapY);
          this.gridRects.push({
            index: r * 2 + c, row: r, col: c,
            x, y, w: cellW, h: cellH,
            cx: x + cellW / 2, cy: y + cellH / 2 + 4
          });
        }
      }
    }

    getSlotCenter(slotIndex) {
      const cell = this.gridRects[slotIndex] || this.gridRects[0];
      return cell ? { x: cell.cx, y: cell.cy } : { x: 80, y: 120 };
    }

    hitTestSlot(px, py) {
      for (let i = 0; i < this.gridRects.length; i++) {
        const g = this.gridRects[i];
        if (px >= g.x && px <= g.x + g.w && py >= g.y && py <= g.y + g.h) return i;
      }
      return -1;
    }

    render(state) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      if (w <= 0 || h <= 0) return;

      ctx.save();
      if (state.screenShake > 0.2) {
        ctx.translate((Math.random() - 0.5) * state.screenShake * 2, (Math.random() - 0.5) * state.screenShake * 2);
      }

      this._drawBackground(ctx, w, h, state);

      if (state.phase === 'prep') {
        this._drawPrepGrid(ctx, state);
        this._drawEnemyPreviewZone(ctx, w, h, state);
      }

      this._drawActiveInterventions(ctx, w, h, state);

      // Y정렬 렌더링
      const renderables = [];
      state.allies.forEach((a) => {
        if (!a.alive) return;
        if (state.dragState && state.dragState.active && state.dragState.unit === a) return;
        renderables.push({ type: 'ally', y: a.y, obj: a });
      });
      state.enemies.forEach((e) => {
        if (!e.alive) return;
        renderables.push({ type: 'enemy', y: e.y, obj: e });
      });
      if (state.officer && state.officer.active) {
        renderables.push({ type: 'officer', y: state.officer.y, obj: state.officer });
      }
      renderables.sort((a, b) => a.y - b.y);

      renderables.forEach((item) => {
        if (item.type === 'ally') this._drawAlly(ctx, item.obj, state);
        else if (item.type === 'enemy') this._drawEnemy(ctx, item.obj, state);
        else this._drawOfficer(ctx, item.obj, state);
      });

      if (state.phase === 'prep' && state.dragState && state.dragState.active && state.dragState.unit) {
        const u = state.dragState.unit;
        ctx.save();
        ctx.translate(state.dragState.x, state.dragState.y - 10);
        ctx.scale(1.12, 1.12);
        this._drawCowBody(ctx, u, state.time);
        ctx.restore();
      }

      // ⚡ 과전류 흑우 연쇄 번개 아크
      if (state.lightningArcs && state.lightningArcs.length > 0) {
        state.lightningArcs.forEach((arc) => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, arc.life / 0.25);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 4;
          this._strokeJagged(ctx, arc.x1, arc.y1, arc.x2, arc.y2);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.8;
          this._strokeJagged(ctx, arc.x1, arc.y1, arc.x2, arc.y2);
          ctx.restore();
        });
      }

      this._drawProjectiles(ctx, state.projectiles);
      this._drawParticles(ctx, state.particles);
      this._drawFloatTexts(ctx, state.floatTexts);

      state.allies.forEach((a) => {
        if (a.alive && a.speech && a.speechTimer > 0) {
          this._drawSpeechBubble(ctx, a.x, a.y - 40, a.speech, a.speechTimer);
        }
      });

      if (state.officer && state.officer.active && state.officer.speech && state.officer.speechTimer > 0) {
        this._drawOfficerBubble(ctx, state.officer.x, state.officer.y - 44, state.officer.speech, state.officer.speechTimer);
      }

      if (state.phase === 'battle' && state.battleIntroTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, state.battleIntroTimer * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        this._roundRect(ctx, w / 2 - 115, h * 0.42 - 18, 230, 36, 18);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const introLabel = state.currentNodeType === 'boss'
          ? '👑 최종 대유행 보스 결전!'
          : (state.currentNodeType === 'elite' ? '💀 엘리트 변이주 방역 개시!' : `⚔️ ${state.floor}층 방역 작전 개시!`);
        ctx.fillText(introLabel, w / 2, h * 0.42);
        ctx.restore();
      }

      if (state.phase === 'battle' && state.armedIntervention) {
        this._drawTargetingPreview(ctx, w, h, state);
      }

      ctx.restore();
    }

    _strokeJagged(ctx, x1, y1, x2, y2) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const midX = (x1 + x2) / 2 + (Math.random() - 0.5) * 16;
      const midY = (y1 + y2) / 2 + (Math.random() - 0.5) * 16;
      ctx.lineTo(midX, midY);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    _drawBackground(ctx, w, h, state) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ebe4cf');
      grad.addColorStop(1, '#dcd0b2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(120, 113, 108, 0.08)';
      for (let i = 0; i < 14; i++) {
        const px = ((i * 89 + 23) % (w - 20)) + 10;
        const py = ((i * 57 + 41) % (h - 30)) + 25;
        ctx.beginPath();
        ctx.ellipse(px, py, 16 + (i % 3) * 8, 5 + (i % 2) * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(146, 64, 14, 0.16)';
      ctx.fillRect(0, 0, 9, h);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(9, h);
      ctx.stroke();

      ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
      for (let x = 16; x < w; x += 44) ctx.fillRect(x, 0, 5, 10);

      if (state.phase === 'battle') {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.2)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 22);
        ctx.lineTo(w * 0.5, h - 10);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawPrepGrid(ctx, state) {
      if (this.gridRects.length >= 2) {
        ctx.save();
        ctx.font = '800 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#57534e';
        ctx.fillText('후열 (힐러·지원)', this.gridRects[0].cx, 30);
        ctx.fillText('전열 (탱커·근접)', this.gridRects[1].cx, 30);
        ctx.restore();
      }

      this.gridRects.forEach((g) => {
        const isSelected = state.selectedSlot === g.index;
        const isHover = state.dragState && state.dragState.active && state.dragState.hoverSlot === g.index;
        const occupant = state.allies.find((a) => a.alive && a.slotIndex === g.index);

        ctx.save();
        ctx.beginPath();
        this._roundRect(ctx, g.x, g.y, g.w, g.h, 11);

        if (isHover) {
          ctx.fillStyle = occupant ? 'rgba(251, 191, 36, 0.34)' : 'rgba(52, 211, 153, 0.32)';
          ctx.strokeStyle = occupant ? '#d97706' : '#059669';
          ctx.lineWidth = 2.5;
        } else if (isSelected) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          ctx.strokeStyle = '#ca8a04';
          ctx.lineWidth = 2.5;
        } else {
          ctx.fillStyle = g.col === 1 ? 'rgba(255, 251, 235, 0.52)' : 'rgba(255, 255, 255, 0.38)';
          ctx.strokeStyle = 'rgba(120, 113, 108, 0.42)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
        }

        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        if (!occupant) {
          ctx.fillStyle = 'rgba(120, 113, 108, 0.35)';
          ctx.font = '700 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+', g.cx, g.cy - 2);
        }
        ctx.restore();
      });
    }

    _drawEnemyPreviewZone(ctx, w, h, state) {
      const leftEdge = this.gridRects.length > 1 ? this.gridRects[1].x + this.gridRects[1].w + 10 : w * 0.58;
      const boxW = Math.max(80, w - leftEdge - 10);
      const boxY = 36;
      const boxH = Math.max(100, h - 50);
      const isBoss = state.currentNodeType === 'boss' || state.currentNodeType === 'elite';

      ctx.save();
      ctx.beginPath();
      this._roundRect(ctx, leftEdge, boxY, boxW, boxH, 12);
      ctx.fillStyle = isBoss ? 'rgba(190, 18, 60, 0.14)' : 'rgba(225, 29, 72, 0.08)';
      ctx.fill();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = isBoss ? 'rgba(225, 29, 72, 0.72)' : 'rgba(225, 29, 72, 0.42)';
      ctx.lineWidth = isBoss ? 2 : 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      const aliveCount = state.enemies.filter((e) => e.alive).length;
      ctx.font = '800 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#be123c';
      ctx.fillText(isBoss ? `👑 보스 위협 (${aliveCount})` : `⚠️ 다가올 질병 (${aliveCount})`, leftEdge + boxW / 2, 30);
      ctx.restore();
    }

    _drawActiveInterventions(ctx, w, h, state) {
      state.activeEffects.forEach((ef) => {
        ctx.save();
        if (ef.type === 'lime') {
          const alpha = Math.min(1, ef.timer / 0.8);
          const grad = ctx.createRadialGradient(ef.x, ef.y, 8, ef.x, ef.y, ef.radius);
          grad.addColorStop(0, `rgba(255, 255, 255, ${0.74 * alpha})`);
          grad.addColorStop(0.7, `rgba(226, 232, 240, ${0.46 * alpha})`);
          grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = `rgba(148, 163, 184, ${0.8 * alpha})`;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(51, 65, 85, ${0.9 * alpha})`;
          ctx.font = '800 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`🚿 생석회 ${ef.timer.toFixed(1)}s`, ef.x, ef.y - ef.radius + 14);
        } else if (ef.type === 'vaccine') {
          const prog = 1 - ef.timer / ef.maxDuration;
          ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - prog) * 0.95})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius * (0.4 + prog * 0.72), 0, Math.PI * 2);
          ctx.stroke();
        } else if (ef.type === 'diag_kit') {
          const prog = 1 - ef.timer / ef.maxDuration;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(56, 189, 248, ${(1 - prog) * 0.25})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(2, 132, 199, ${(1 - prog) * 0.95})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ef.x - ef.radius, ef.y);
          ctx.lineTo(ef.x + ef.radius, ef.y);
          ctx.moveTo(ef.x, ef.y - ef.radius);
          ctx.lineTo(ef.x, ef.y + ef.radius);
          ctx.stroke();
        } else if (ef.type === 'spray_truck') {
          const prog = 1 - ef.timer / ef.maxDuration;
          const waveX = prog * (w + 60) - 30;
          const grad = ctx.createLinearGradient(waveX - 45, 0, waveX + 18, 0);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          grad.addColorStop(0.7, 'rgba(186, 230, 253, 0.75)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
          ctx.fillStyle = grad;
          ctx.fillRect(waveX - 45, 16, 63, h - 24);
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#1d4ed8';
          ctx.lineWidth = 2;
          this._roundRect(ctx, waveX - 42, h * 0.5 - 14, 34, 24, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#1d4ed8';
          ctx.font = '900 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('방역', waveX - 25, h * 0.5 + 1);
        } else if (ef.type === 'barricade') {
          const bx = ef.x;
          ctx.globalAlpha = Math.min(1, ef.timer / 0.5);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(bx - 6, 20, 12, h - 32);
          ctx.save();
          ctx.beginPath();
          ctx.rect(bx - 6, 20, 12, h - 32);
          ctx.clip();
          ctx.fillStyle = '#1e293b';
          for (let y = 10; y < h; y += 18) {
            ctx.beginPath();
            ctx.moveTo(bx - 8, y);
            ctx.lineTo(bx + 8, y + 9);
            ctx.lineTo(bx + 8, y + 17);
            ctx.lineTo(bx - 8, y + 8);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          ctx.strokeStyle = '#854d0e';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx - 6, 20, 12, h - 32);
          ctx.fillStyle = '#1e293b';
          this._roundRect(ctx, bx - 36, 24, 72, 16, 8);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.font = '900 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`🚧 통제선 ${ef.timer.toFixed(1)}s`, bx, 35);
        }
        ctx.restore();
      });
    }

    _drawTargetingPreview(ctx, w, h, state) {
      const id = state.armedIntervention;
      const info = CQ.DATA.INTERVENTIONS[id];
      const tx = state.pointerPos ? state.pointerPos.x : w * 0.5;
      const ty = state.pointerPos ? state.pointerPos.y : h * 0.5;
      ctx.save();
      if (id === 'barricade') {
        const bx = Math.max(w * 0.34, Math.min(w * 0.72, tx));
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.fillRect(bx - 10, 18, 20, h - 30);
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx - 10, 18, 20, h - 30);
      } else if (id === 'spray_truck') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.fillRect(14, 20, w - 28, h - 32);
        ctx.setLineDash([8, 5]);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(14, 20, w - 28, h - 32);
      } else {
        ctx.beginPath();
        ctx.arc(tx, ty, info.radius, 0, Math.PI * 2);
        ctx.fillStyle = id === 'vaccine' ? 'rgba(52, 211, 153, 0.24)' : (id === 'diag_kit' ? 'rgba(56, 189, 248, 0.24)' : 'rgba(255, 255, 255, 0.36)');
        ctx.fill();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = id === 'vaccine' ? '#10b981' : (id === 'diag_kit' ? '#0284c7' : '#334155');
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // ==================== 방역본부 하얀 방역복 방역사 ====================
    _drawOfficer(ctx, officer, state) {
      ctx.save();
      ctx.translate(officer.x, officer.y);
      const bounce = Math.abs(Math.sin(state.time * 10)) * -3.5;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, bounce);

      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      this._roundRect(ctx, -17, -11, 9, 17, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-7, 10, 5.5, 8);
      ctx.fillRect(1.5, 10, 5.5, 8);
      ctx.strokeRect(-7, 10, 5.5, 8);
      ctx.strokeRect(1.5, 10, 5.5, 8);

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      this._roundRect(ctx, -10, -10, 20, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(2, -5);
      ctx.lineTo(7, -5);
      ctx.lineTo(7, 0);
      ctx.lineTo(4.5, 2.5);
      ctx.lineTo(2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -18, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      this._roundRect(ctx, -6, -22, 13, 5.5, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      this._roundRect(ctx, -4.5, -15.5, 10, 5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 1.8;
      this._roundRect(ctx, 7, -6, 9, 5, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(17, -3.5, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(18, -4);
      ctx.lineTo(27, -7);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#1e3a8a';
      this._roundRect(ctx, -31, 19, 62, 12, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 7.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('방역본부 방역사', 0, 27.5);
      ctx.restore();
    }

    // ==================== 아군 소 (+ 4종 변이 소) 그리기 ====================
    _drawAlly(ctx, ally, state) {
      const sizeScale = ally.mutantId === 'bulldozer_hanwoo' ? 1.2 : (ally.unitId === 'cow_calf' ? 0.72 : 1.0);
      ctx.save();
      ctx.translate(ally.x, ally.y);

      // 등급 / 변이 바닥 오라
      if (ally.rarity === 'mutant') {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 12 * sizeScale, 23 * sizeScale, 8 * sizeScale, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(168, 85, 247, 0.3)';
        ctx.fill();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        const spA = state.time * 4 + ally.animPhase;
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(Math.cos(spA) * 21 * sizeScale, -10 + Math.sin(spA) * 6, 2.5, 0, Math.PI * 2);
        ctx.arc(Math.cos(spA + Math.PI) * 19 * sizeScale, -4 + Math.sin(spA + Math.PI) * 6, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (ally.rarity === 'legend' || ally.daysSurvived >= 5) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 12 * sizeScale, 21 * sizeScale, 7.5 * sizeScale, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (ally.rarity === 'rare') {
        ctx.beginPath();
        ctx.ellipse(0, 12 * sizeScale, 19 * sizeScale, 6.8 * sizeScale, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      if (state.phase === 'prep' && state.selectedSlot === ally.slotIndex) {
        ctx.beginPath();
        ctx.ellipse(0, 13 * sizeScale, 24 * sizeScale, 8.5 * sizeScale, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      if (ally.vaccineTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, -2, (23 + Math.sin(state.time * 10) * 2) * sizeScale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (ally.shield > 0) {
        ctx.beginPath();
        ctx.arc(0, -2, 22 * sizeScale, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 14 * sizeScale, 17 * sizeScale, 5.5 * sizeScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const idleHop = Math.sin(state.time * 5.2 + ally.animPhase) * 0.045;
      const sq = ally.squash * 0.28 * (ally.squashDir || 1);
      const sx = (1 + sq - idleHop) * sizeScale;
      const sy = (1 - sq + idleHop) * sizeScale;
      const hopY = Math.abs(Math.sin(state.time * 5.2 + ally.animPhase)) * (state.phase === 'battle' ? -3.2 : -1.5);

      ctx.save();
      ctx.translate(0, hopY);
      ctx.scale(sx, sy);
      this._drawCowBody(ctx, ally, state.time);
      ctx.restore();

      if (ally.hitFlash > 0) {
        ctx.beginPath();
        ctx.arc(0, -2, 18 * sizeScale, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${ally.hitFlash * 0.7})`;
        ctx.fill();
      }

      // 체력 바
      const barW = Math.round(35 * sizeScale);
      const barH = 4.5;
      const bx = -barW / 2;
      const by = Math.round(-28 * sizeScale);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      const ratio = Math.max(0, Math.min(1, ally.hp / ally.maxHp));
      ctx.fillStyle = ratio > 0.45 ? '#22c55e' : (ratio > 0.22 ? '#f59e0b' : '#ef4444');
      ctx.fillRect(bx, by, barW * ratio, barH);
      if (ally.shield > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx, by, barW * Math.min(1, ally.shield / ally.maxHp), 2);
      }

      // 준비 페이즈 귀표 + 시너지 아이콘
      if (state.phase === 'prep') {
        const synIcon = CQ.DATA.SYNERGIES[ally.synergy]?.icon || '';
        const label = `${synIcon}${ally.tagCode} ${ally.nickname}`;
        ctx.font = '800 8.2px sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(label).width + 8;
        const ty = Math.round(15 * sizeScale);
        ctx.fillStyle = ally.rarity === 'mutant' ? '#f3e8ff' : '#fef08a';
        this._roundRect(ctx, -tw / 2, ty, tw, 12, 4);
        ctx.fill();
        ctx.strokeStyle = ally.rarity === 'mutant' ? '#7e22ce' : '#854d0e';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = ally.rarity === 'mutant' ? '#581c87' : '#422006';
        ctx.fillText(label, 0, ty + 8.5);
      }

      // 상단 배지 (변이 / 5일 전설 / 3일 베테랑 / 특급)
      const badgeY = by - 12.5;
      let badgeText = null;
      let badgeBg = '#065f46';
      let badgeFg = '#d1fae5';
      if (ally.rarity === 'mutant') {
        badgeText = ally.daysSurvived >= 2 ? `🟣변이·${ally.daysSurvived}일` : '🟣변이';
        badgeBg = '#7e22ce'; badgeFg = '#f3e8ff';
      } else if (ally.daysSurvived >= 5) {
        badgeText = `👑${ally.daysSurvived}일전설`; badgeBg = '#b45309'; badgeFg = '#fef08a';
      } else if (ally.daysSurvived >= 3) {
        badgeText = `🏅${ally.daysSurvived}일각성`; badgeBg = '#047857'; badgeFg = '#ecfdf5';
      } else if (ally.daysSurvived >= 2) {
        badgeText = `★${ally.daysSurvived}일`; badgeBg = '#065f46'; badgeFg = '#d1fae5';
      } else if (ally.rarity === 'legend') {
        badgeText = '👑특급'; badgeBg = '#d97706'; badgeFg = '#fef9c3';
      } else if (ally.rarity === 'rare') {
        badgeText = '🟦우수'; badgeBg = '#0284c7'; badgeFg = '#e0f2fe';
      }

      if (badgeText) {
        ctx.font = '900 7.4px sans-serif';
        const bw2 = Math.max(30, ctx.measureText(badgeText).width + 8);
        ctx.fillStyle = badgeBg;
        this._roundRect(ctx, -bw2 / 2, badgeY, bw2, 11, 5);
        ctx.fill();
        ctx.fillStyle = badgeFg;
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, 0, badgeY + 8);
      }

      const icons = [];
      if (ally.vaccineTimer > 0) icons.push('💉');
      if (ally.slowTimer > 0) icons.push('❄️');
      if (ally.armorBreakTimer > 0) icons.push('💔');
      if (icons.length > 0) {
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(icons.join(''), 0, badgeY - 3);
      }

      ctx.restore();
    }

    // ==================== 소 품종 + 악세사리/무늬 + 4종 변이 외형 드로잉 ====================
    _drawCowBody(ctx, ally, time) {
      const id = ally.unitId;
      const mut = ally.mutantId || null;
      const acc = ally.accessory || 'none';
      const pat = ally.pattern || 'classic';
      const isHanwoo = id === 'cow_hanwoo' || id === 'cow_calf';
      const isHolstein = id === 'cow_holstein';
      const isBlack = id === 'cow_black';

      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      let bodyCol = isHanwoo ? '#d97706' : (isHolstein ? '#f8fafc' : '#27272a');
      let snoutCol = isHanwoo ? '#f59e0b' : (isHolstein ? '#fbcfe8' : '#52525b');
      if (mut === 'spark_black') bodyCol = '#3b0764';
      else if (mut === 'split_holstein') bodyCol = '#fefce8';
      else if (mut === 'bulldozer_hanwoo') bodyCol = '#9a3412';
      else if (mut === 'antibody_cow') bodyCol = '#065f46';

      // 다리
      ctx.fillStyle = isHolstein ? '#1e293b' : '#451a03';
      [-10, -4, 5, 11].forEach((lx) => ctx.fillRect(lx - 2, 6, 4, 8));

      // 몸통
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = mut ? '#a855f7' : '#1e293b';
      ctx.lineWidth = mut ? 2.4 : 2;
      this._roundRect(ctx, -16, -12, 32, 22, 9);
      ctx.fill();
      ctx.stroke();

      // 무늬
      if (isHolstein) {
        ctx.fillStyle = mut === 'split_holstein' ? '#f59e0b' : '#1e293b';
        ctx.beginPath();
        ctx.ellipse(-7, -3, 5.5, 4.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(2, 4, 4.5, 3.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pat === 'stripe') {
        ctx.strokeStyle = isHolstein ? '#64748b' : '#78350f';
        ctx.lineWidth = 2.4;
        [-9, -3, 3].forEach((sx) => { ctx.beginPath(); ctx.moveTo(sx, -11); ctx.lineTo(sx - 2, 2); ctx.stroke(); });
      } else if (pat === 'dapple') {
        ctx.fillStyle = isHanwoo ? '#fef3c7' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(-8, 1, 3.5, 0, Math.PI * 2);
        ctx.arc(-2, -6, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (pat === 'heart') {
        ctx.fillStyle = isHolstein ? '#f43f5e' : '#fef3c7';
        ctx.beginPath();
        ctx.arc(-7, -2, 2.5, 0, Math.PI * 2);
        ctx.arc(-3.5, -2, 2.5, 0, Math.PI * 2);
        ctx.lineTo(-5.2, 3);
        ctx.closePath();
        ctx.fill();
      }

      // 변이별 시그니처 장비!
      if (mut === 'bulldozer_hanwoo') {
        // 강철 불도저 철갑!
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        this._roundRect(ctx, -14, -8, 18, 12, 3);
        ctx.fill();
        ctx.stroke();
      } else if (mut === 'split_holstein') {
        // 둥둥 떠다니는 황금 초유 거품!
        ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1;
        [[-18, -10], [16, -14], [-14, 9]].forEach(([bx, by], i) => {
          ctx.beginPath();
          ctx.arc(bx, by + Math.sin(time * 5 + i) * 2.5, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      } else if (mut === 'antibody_cow') {
        // 항체 십자 방패 문양!
        ctx.fillStyle = '#34d399';
        ctx.fillRect(-9, -4, 3, 9);
        ctx.fillRect(-12, -1, 9, 3);
      }

      // 뿔 (⚡과전류 흑우는 지그재그 번개 뿔!)
      if (mut === 'spark_black') {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(4, -11);
        ctx.lineTo(10, -18);
        ctx.lineTo(7, -21);
        ctx.lineTo(16, -26);
        ctx.moveTo(-2, -11);
        ctx.lineTo(-7, -18);
        ctx.lineTo(-4, -21);
        ctx.lineTo(-12, -25);
        ctx.stroke();
      } else {
        ctx.strokeStyle = mut === 'bulldozer_hanwoo' ? '#fb923c' : '#fef3c7';
        ctx.lineWidth = isHanwoo ? 4 : 3.2;
        ctx.beginPath();
        ctx.moveTo(4, -11);
        ctx.quadraticCurveTo(10, -22, 16, -18);
        ctx.moveTo(-1, -11);
        ctx.quadraticCurveTo(-5, -21, -10, -17);
        ctx.stroke();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // 젖소 간호사 모자
      if (isHolstein && acc !== 'straw_hat') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(-2, -17, 10, 6);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-2, -17, 10, 6);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(2, -16, 2, 4);
        ctx.fillRect(1, -15, 4, 2);
      }

      // 악세사리 (목 방울 종 / 밀짚모자 / 스카프 / 들꽃)
      if (acc === 'bell') {
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(6, 5);
        ctx.lineTo(13, 9);
        ctx.stroke();
        const swing = Math.sin(time * 8 + (ally.animPhase || 0)) * 1.5;
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(11 + swing, 12.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (acc === 'bandana') {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(5, 7);
        ctx.lineTo(15, 7);
        ctx.lineTo(10, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (acc === 'straw_hat') {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(3, -14, 12, 3.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(3, -15, 6, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      } else if (acc === 'flower') {
        ctx.fillStyle = '#fef08a';
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(-6 + Math.cos(a) * 3, -13 + Math.sin(a) * 3, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(-6, -13, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 노란 귀표
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-15, -13, 6, 7);
      ctx.strokeRect(-15, -13, 6, 7);

      // 코/주둥이 & 코뚜레
      ctx.fillStyle = snoutCol;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(14, 1, 7.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(12, 0, 1.3, 0, Math.PI * 2);
      ctx.arc(16.5, 0, 1.3, 0, Math.PI * 2);
      ctx.fill();

      if (isHanwoo) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(14.5, 5, 3.3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 눈 (변이 소는 빛나는 특수 눈!)
      ctx.fillStyle = mut === 'spark_black' ? '#38bdf8' : (mut === 'antibody_cow' ? '#4ade80' : '#fff');
      ctx.beginPath();
      ctx.arc(6, -5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(7.2, -5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      if (isBlack && !mut) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-6, -10);
        ctx.lineTo(12, -9);
        ctx.stroke();
      }
    }

    // ==================== 적 질병 & 매개 흡혈모기 그리기 ====================
    _drawEnemy(ctx, enemy, state) {
      ctx.save();
      ctx.translate(enemy.x, enemy.y);

      const r = enemy.radius;
      const wobble = Math.sin(state.time * 6 + enemy.animPhase) * 0.07;
      const sq = enemy.squash * 0.25;
      const floatY = Math.sin(state.time * (enemy.isMosquito ? 14 : 4.5) + enemy.animPhase) * (enemy.isMosquito ? 4.5 : 2.5);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.85, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, floatY);
      ctx.scale(1 + wobble + sq, 1 - wobble - sq);

      if (enemy.isMosquito) {
        // 🦟 럼피스킨 매개 흡혈모기!
        const wingFlap = Math.sin(state.time * 38 + enemy.animPhase) * 0.5;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.2;
        ctx.save();
        ctx.rotate(wingFlap);
        ctx.beginPath();
        ctx.ellipse(2, -9, 9, 4, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 긴 침(주둥이)
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, 1);
        ctx.lineTo(-20, 4);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#4d7c0f';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-4, -2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(-5, -2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const spikes = enemy.isBoss ? 10 : 6;
        ctx.fillStyle = enemy.darkColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        for (let i = 0; i < spikes; i++) {
          const a = (i / spikes) * Math.PI * 2 + state.time * 0.6;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5), enemy.effect === 'armorBreak' ? 4.2 : 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = enemy.color;
        ctx.fill();
        ctx.lineWidth = enemy.isBoss ? 3 : 2;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        if (enemy.isBoss) {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#713f12';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-10, -r + 2);
          ctx.lineTo(-12, -r - 10);
          ctx.lineTo(-4, -r - 4);
          ctx.lineTo(0, -r - 13);
          ctx.lineTo(4, -r - 4);
          ctx.lineTo(12, -r - 10);
          ctx.lineTo(10, -r + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-5, -2, r * 0.24, 0, Math.PI * 2);
        ctx.arc(4, -2, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-6, -2, r * 0.11, 0, Math.PI * 2);
        ctx.arc(3, -2, r * 0.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, -7); ctx.lineTo(-2, -5);
        ctx.moveTo(8, -7); ctx.lineTo(1, -5);
        ctx.moveTo(-6, 5); ctx.lineTo(-2, 8); ctx.lineTo(2, 5); ctx.lineTo(6, 8);
        ctx.stroke();
      }

      if (enemy.slowTimer > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (enemy.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${enemy.hitFlash * 0.8})`;
        ctx.beginPath();
        ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (enemy.vulnTimer > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.stunTimer > 0 ? '🎯💫' : '🎯', 0, -r - (enemy.isBoss ? 27 : 18));
      }

      const bw = enemy.isBoss ? 48 : 28;
      const bh = enemy.isBoss ? 5.5 : 4;
      const bx = -bw / 2;
      const by = -r - (enemy.isBoss ? 21 : 11);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = enemy.vulnTimer > 0 ? '#38bdf8' : '#f43f5e';
      ctx.fillRect(bx, by, bw * Math.max(0, enemy.hp / enemy.maxHp), bh);

      if (state.phase === 'prep' || enemy.isBoss) {
        ctx.font = '800 7.8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#881337';
        ctx.fillText(enemy.shortName, 0, r + 11);
      }
      ctx.restore();
    }

    _drawProjectiles(ctx, projectiles) {
      projectiles.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.kind === 'heal') {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(-1, -3, 2, 6);
          ctx.fillRect(-3, -1, 6, 2);
        } else {
          ctx.fillStyle = p.color || '#a855f7';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    _drawParticles(ctx, particles) {
      particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    _drawFloatTexts(ctx, texts) {
      texts.forEach((ft) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / 0.45));
        ctx.font = `900 ${ft.size || 12}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color || '#ffffff';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });
    }

    _drawSpeechBubble(ctx, x, y, text, timer) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, timer * 2.2));
      ctx.font = '800 10.5px sans-serif';
      const tw = ctx.measureText(text).width + 16;
      const th = 21;
      const bx = Math.max(tw / 2 + 5, Math.min(this.width - tw / 2 - 5, x));
      const by = Math.max(24, y);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      this._roundRect(ctx, bx - tw / 2, by - th, tw, th, 9);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 4, by - 1); ctx.lineTo(bx, by + 5); ctx.lineTo(bx + 4, by - 1); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx, by - th / 2 + 0.5);
      ctx.restore();
    }

    _drawOfficerBubble(ctx, x, y, text, timer) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, timer * 2.0));
      ctx.font = '800 10.5px sans-serif';
      const maxW = Math.min(250, this.width - 28);
      const words = text.split(' ');
      const lines = [];
      let cur = '';
      words.forEach((word) => {
        const test = cur ? cur + ' ' + word : word;
        if (ctx.measureText(test).width > maxW - 18 && cur) { lines.push(cur); cur = word; }
        else cur = test;
      });
      if (cur) lines.push(cur);
      const lineH = 14;
      const boxW = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20);
      const boxH = lines.length * lineH + 14;
      const bx = Math.max(boxW / 2 + 6, Math.min(this.width - boxW / 2 - 6, x));
      const by = Math.max(boxH + 8, y);

      ctx.fillStyle = '#eff6ff';
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 2.2;
      this._roundRect(ctx, bx - boxW / 2, by - boxH, boxW, boxH, 11);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx - 5, by - 1); ctx.lineTo(bx, by + 6); ctx.lineTo(bx + 5, by - 1); ctx.closePath();
      ctx.fillStyle = '#eff6ff'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e3a8a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => ctx.fillText(l, bx, by - boxH + 10 + i * lineH + 4));
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  // 전당 · 은퇴 아카이브 · 도감(미발견 실루엣 지원!) 초상화 렌더러
  BattleRenderer.drawUnitPortrait = function (canvas, record, isSilhouette) {
    if (!canvas || !record) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = parseInt(canvas.dataset.size || '54', 10);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2 + 2;

    const bg = isSilhouette ? '#e2e8f0'
      : (record.rarity === 'mutant' ? '#f3e8ff' : (record.rarity === 'legend' ? '#fef3c7' : (record.rarity === 'rare' ? '#e0f2fe' : '#f1f5f9')));
    const border = isSilhouette ? '#94a3b8'
      : (record.rarity === 'mutant' ? '#9333ea' : (record.rarity === 'legend' ? '#f59e0b' : (record.rarity === 'rare' ? '#0284c7' : '#94a3b8')));

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, size / 2, size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    if (isSilhouette) {
      ctx.fillStyle = '#64748b';
      ctx.font = `900 ${Math.round(size * 0.44)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cx, size / 2 + 1);
      return;
    }

    const dummy = {
      unitId: record.unitId,
      mutantId: record.mutantId || null,
      accessory: record.accessory || 'none',
      pattern: record.pattern || 'classic',
      animPhase: 0
    };
    ctx.save();
    ctx.translate(cx - 1, cy + 1);
    const sc = (size / 56) * 0.94;
    ctx.scale(sc, sc);
    BattleRenderer.prototype._drawCowBody.call(BattleRenderer.prototype, ctx, dummy, 0.4);
    ctx.restore();
  };

  CQ.Renderer = BattleRenderer;
})(window.CQ);
