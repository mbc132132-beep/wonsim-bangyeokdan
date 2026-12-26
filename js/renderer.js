/* 원심방역단 — B급 개성 가축(악세사리·무늬), 방역본부 방역사, 6/9/12 격자 Canvas 렌더러 */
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

    setGridDimensions(rows, cols) {
      this.gridRows = rows;
      this.gridCols = cols;
      this.computeGridRects();
    }

    getUnitScale(farmId) {
      if (farmId === 'chicken') return 0.78;
      if (farmId === 'pig') return 0.88;
      return 1.0;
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
      if (this.canvas.width === targetW && this.canvas.height === targetH && this.width === nextW && this.height === nextH) {
        return;
      }
      this.width = nextW;
      this.height = nextH;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.computeGridRects();
    }

    // 농가별 동적 격자 계산 (소 3×2=6칸 / 돼지 3×3=9칸 / 닭 4×3=12칸)
    computeGridRects() {
      const w = this.width;
      const h = this.height;
      const padTop = 34;
      const padBottom = 14;
      const padLeft = 12;
      const cols = this.gridCols || 2;
      const rows = this.gridRows || 3;
      const gridRatio = cols >= 3 ? 0.59 : 0.54;
      const gridW = Math.min(w * gridRatio, cols >= 3 ? 242 : 216);
      const gridH = Math.max(120, h - padTop - padBottom);
      const gapX = cols >= 3 ? 5 : 7;
      const gapY = rows >= 4 ? 5 : 7;
      const cellW = (gridW - gapX * (cols - 1)) / cols;
      const cellH = (gridH - gapY * (rows - 1)) / rows;

      this.gridRects = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = padLeft + c * (cellW + gapX);
          const y = padTop + r * (cellH + gapY);
          this.gridRects.push({
            index: r * cols + c,
            row: r,
            col: c,
            x,
            y,
            w: cellW,
            h: cellH,
            cx: x + cellW / 2,
            cy: y + cellH / 2 + 2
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
        if (px >= g.x && px <= g.x + g.w && py >= g.y && py <= g.y + g.h) {
          return i;
        }
      }
      return -1;
    }

    render(state) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      if (w <= 0 || h <= 0) return;

      const farm = CQ.DATA.FARMS[state.farmId] || CQ.DATA.FARMS.cow;
      ctx.save();

      if (state.screenShake > 0.2) {
        const dx = (Math.random() - 0.5) * state.screenShake * 2;
        const dy = (Math.random() - 0.5) * state.screenShake * 2;
        ctx.translate(dx, dy);
      }

      // 1) 배경
      this._drawBackground(ctx, w, h, farm, state);

      // 2) 준비 페이즈: 격자 & 적 미리보기
      if (state.phase === 'prep') {
        this._drawPrepGrid(ctx, state);
        this._drawEnemyPreviewZone(ctx, w, h, state);
      }

      // 3) 긴급 방역 바닥 장판 / 스캔 / 통제선 / 소독차 분무
      this._drawActiveInterventions(ctx, w, h, state);

      // 4) 유닛 Y정렬 렌더링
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

      // 드래그 중인 가축
      if (state.phase === 'prep' && state.dragState && state.dragState.active && state.dragState.unit) {
        const u = state.dragState.unit;
        const sc = this.getUnitScale(state.farmId) * 1.15;
        ctx.save();
        ctx.translate(state.dragState.x, state.dragState.y - 10);
        ctx.scale(sc, sc);
        this._drawLivestockBody(ctx, u, state.time);
        ctx.restore();
      }

      // 5) 투사체 & 파티클 & 대미지 텍스트
      this._drawProjectiles(ctx, state.projectiles);
      this._drawParticles(ctx, state.particles);
      this._drawFloatTexts(ctx, state.floatTexts);

      // 6) 가축 말풍선 (충분한 여유·선명한 가독성)
      state.allies.forEach((a) => {
        if (a.alive && a.speech && a.speechTimer > 0) {
          this._drawSpeechBubble(ctx, a.x, a.y - 36 * this.getUnitScale(state.farmId) - 4, a.speech, a.speechTimer, false);
        }
      });

      // 7) 가축위생방역지원본부 방역사 교육/홍보 말풍선 (최상단!)
      if (state.officer && state.officer.active && state.officer.speech && state.officer.speechTimer > 0) {
        this._drawOfficerBubble(ctx, state.officer.x, state.officer.y - 44, state.officer.speech, state.officer.speechTimer);
      }

      // 8) 전투 시작 전 1.1초 출동 준비 배너
      if (state.phase === 'battle' && state.battleIntroTimer > 0) {
        ctx.save();
        const alpha = Math.min(1, state.battleIntroTimer * 2);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        this._roundRect(ctx, w / 2 - 110, h * 0.42 - 18, 220, 36, 18);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          CQ.DATA.isBossWave(state.wave) ? `👑 웨이브 ${state.wave} 보스 방역 개시!` : `⚔️ 웨이브 ${state.wave} 방역 출동!`,
          w / 2,
          h * 0.42
        );
        ctx.restore();
      }

      // 9) 긴급 방역 타겟팅 미리보기
      if (state.phase === 'battle' && state.armedIntervention) {
        this._drawTargetingPreview(ctx, w, h, state);
      }

      ctx.restore();
    }

    _drawBackground(ctx, w, h, farm, state) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, farm.fieldTint);
      grad.addColorStop(1, '#ddd2b7');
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

      // 왼쪽 축사 방어선
      ctx.fillStyle = 'rgba(146, 64, 14, 0.16)';
      ctx.fillRect(0, 0, 9, h);
      ctx.strokeStyle = farm.fenceColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(9, h);
      ctx.stroke();

      ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
      for (let x = 16; x < w; x += 44) {
        ctx.fillRect(x, 0, 5, 10);
      }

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
      const cols = this.gridCols;
      if (this.gridRects.length >= cols) {
        ctx.save();
        ctx.font = '800 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#57534e';
        const labels = cols === 2 ? ['후열', '전열'] : ['후열', '중열', '전열'];
        for (let c = 0; c < cols; c++) {
          ctx.fillText(labels[c] || '', this.gridRects[c].cx, 28);
        }
        ctx.restore();
      }

      this.gridRects.forEach((g) => {
        const isSelected = state.selectedSlot === g.index;
        const isHover = state.dragState && state.dragState.active && state.dragState.hoverSlot === g.index;
        const occupant = state.allies.find((a) => a.alive && a.slotIndex === g.index);

        ctx.save();
        ctx.beginPath();
        this._roundRect(ctx, g.x, g.y, g.w, g.h, 9);

        if (isHover) {
          ctx.fillStyle = occupant ? 'rgba(251, 191, 36, 0.34)' : 'rgba(52, 211, 153, 0.32)';
          ctx.strokeStyle = occupant ? '#d97706' : '#059669';
          ctx.lineWidth = 2.4;
        } else if (isSelected) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          ctx.strokeStyle = '#ca8a04';
          ctx.lineWidth = 2.4;
        } else {
          ctx.fillStyle = g.col === cols - 1 ? 'rgba(255, 251, 235, 0.52)' : 'rgba(255, 255, 255, 0.36)';
          ctx.strokeStyle = 'rgba(120, 113, 108, 0.42)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
        }

        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        if (!occupant) {
          ctx.fillStyle = 'rgba(120, 113, 108, 0.35)';
          ctx.font = '700 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+', g.cx, g.cy - 1);
        }

        ctx.restore();
      });
    }

    _drawEnemyPreviewZone(ctx, w, h, state) {
      const rightMostCol = this.gridCols - 1;
      const lastCell = this.gridRects[rightMostCol];
      const leftEdge = lastCell ? lastCell.x + lastCell.w + 8 : w * 0.6;
      const boxW = Math.max(76, w - leftEdge - 8);
      const boxY = 34;
      const boxH = Math.max(100, h - 48);

      ctx.save();
      ctx.beginPath();
      this._roundRect(ctx, leftEdge, boxY, boxW, boxH, 12);
      ctx.fillStyle = CQ.DATA.isBossWave(state.wave) ? 'rgba(190, 18, 60, 0.14)' : 'rgba(225, 29, 72, 0.08)';
      ctx.fill();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = CQ.DATA.isBossWave(state.wave) ? 'rgba(225, 29, 72, 0.72)' : 'rgba(225, 29, 72, 0.42)';
      ctx.lineWidth = CQ.DATA.isBossWave(state.wave) ? 2 : 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      const aliveCount = state.enemies.filter((e) => e.alive).length;
      ctx.font = '800 9.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#be123c';
      const title = CQ.DATA.isBossWave(state.wave) ? `👑 보스 웨이브 (${aliveCount})` : `⚠️ 다가올 질병 (${aliveCount})`;
      ctx.fillText(title, leftEdge + boxW / 2, 28);
      ctx.restore();
    }

    // ==================== 긴급 방역 5종 바닥 이펙트 ====================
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
          const ringR = ef.radius * (0.4 + prog * 0.72);
          ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - prog) * 0.95})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ringR, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ef.type === 'diag_kit') {
          // 🔬 간이진단키트 정밀 레이더 스캔
          const prog = 1 - ef.timer / ef.maxDuration;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(56, 189, 248, ${(1 - prog) * 0.25})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(2, 132, 199, ${(1 - prog) * 0.95})`;
          ctx.lineWidth = 3;
          ctx.stroke();
          // 십자선 스캔
          ctx.beginPath();
          ctx.moveTo(ef.x - ef.radius, ef.y);
          ctx.lineTo(ef.x + ef.radius, ef.y);
          ctx.moveTo(ef.x, ef.y - ef.radius);
          ctx.lineTo(ef.x, ef.y + ef.radius);
          ctx.stroke();
        } else if (ef.type === 'spray_truck') {
          // 🚚 거점 소독차 고압 분무 물줄기 벽!
          const prog = 1 - ef.timer / ef.maxDuration;
          const waveX = prog * (w + 60) - 30;
          const grad = ctx.createLinearGradient(waveX - 45, 0, waveX + 18, 0);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          grad.addColorStop(0.7, 'rgba(186, 230, 253, 0.75)');
          grad.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
          ctx.fillStyle = grad;
          ctx.fillRect(waveX - 45, 16, 63, h - 24);

          // 미니 소독차 실루엣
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
          const alpha = Math.min(1, ef.timer / 0.5);
          ctx.globalAlpha = alpha;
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

          [24, h - 18].forEach((cy) => {
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.moveTo(bx, cy - 10);
            ctx.lineTo(bx - 8, cy + 5);
            ctx.lineTo(bx + 8, cy + 5);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(bx - 4, cy - 1);
            ctx.lineTo(bx + 4, cy - 1);
            ctx.stroke();
          });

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
        const fill = id === 'vaccine'
          ? 'rgba(52, 211, 153, 0.24)'
          : (id === 'diag_kit' ? 'rgba(56, 189, 248, 0.24)' : 'rgba(255, 255, 255, 0.36)');
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = id === 'vaccine' ? '#10b981' : (id === 'diag_kit' ? '#0284c7' : '#334155');
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // ==================== 가축위생방역지원본부 하얀 방역복 방역사 ====================
    _drawOfficer(ctx, officer, state) {
      ctx.save();
      ctx.translate(officer.x, officer.y);

      const bounce = Math.abs(Math.sin(state.time * 10)) * -3.5;

      // 바닥 그림자
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, bounce);

      // 등에 멘 파란 소독 분무통
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      this._roundRect(ctx, -17, -11, 9, 17, 3);
      ctx.fill();
      ctx.stroke();

      // 파란 방역 장화
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-7, 10, 5.5, 8);
      ctx.fillRect(1.5, 10, 5.5, 8);
      ctx.strokeRect(-7, 10, 5.5, 8);
      ctx.strokeRect(1.5, 10, 5.5, 8);

      // 하얀 전신 방역복 몸통!
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      this._roundRect(ctx, -10, -10, 20, 22, 6);
      ctx.fill();
      ctx.stroke();

      // 방역복 지퍼 라인 + 가슴 파란 방패 (방역본부 엠블럼)
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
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

      // 하얀 방역복 후드 머리
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -18, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 파란 방역 고글 + 하얀 마스크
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

      // 팔 & 파란 라텍스 장갑 + 소독 노즐/장비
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

      // 장비 (손에 든 분무 노즐)
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(18, -4);
      ctx.lineTo(27, -7);
      ctx.stroke();

      ctx.restore();

      // 하단 기관명 배지
      ctx.fillStyle = '#1e3a8a';
      this._roundRect(ctx, -31, 19, 62, 12, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 7.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('방역본부 방역사', 0, 27.5);

      ctx.restore();
    }

    // ==================== 아군 가축 그리기 ====================
    _drawAlly(ctx, ally, state) {
      const baseScale = this.getUnitScale(state.farmId);
      ctx.save();
      ctx.translate(ally.x, ally.y);

      // 레어 등급 / 전설 각성 바닥 오라 (특급 레어 = 황금 반짝임, 우수 = 하늘 테두리)
      if (ally.rarity === 'legend' || ally.daysSurvived >= 5) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 12 * baseScale, 21 * baseScale, 7.5 * baseScale, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.stroke();
        // 작은 황금 반짝이 별 2개
        const spA = state.time * 2.5 + ally.animPhase;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(Math.cos(spA) * 19 * baseScale, -10 * baseScale + Math.sin(spA) * 5, 2.2, 0, Math.PI * 2);
        ctx.arc(Math.cos(spA + Math.PI) * 18 * baseScale, -4 * baseScale + Math.sin(spA + Math.PI) * 5, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (ally.rarity === 'rare') {
        ctx.beginPath();
        ctx.ellipse(0, 12 * baseScale, 19 * baseScale, 6.8 * baseScale, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      if (state.phase === 'prep' && state.selectedSlot === ally.slotIndex) {
        ctx.beginPath();
        ctx.ellipse(0, 12 * baseScale, 23 * baseScale, 8 * baseScale, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      if (ally.vaccineTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, -2, (23 + Math.sin(state.time * 10) * 2) * baseScale, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (ally.colostrumTimer > 0 || ally.shield > 0) {
        ctx.beginPath();
        ctx.arc(0, -2, 22 * baseScale, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 14 * baseScale, 17 * baseScale, 5.5 * baseScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const idleHop = Math.sin(state.time * 5.2 + ally.animPhase) * 0.045;
      const sq = ally.squash * 0.28 * (ally.squashDir || 1);
      const sx = (1 + sq - idleHop) * baseScale;
      const sy = (1 - sq + idleHop) * baseScale;
      const hopY = Math.abs(Math.sin(state.time * 5.2 + ally.animPhase)) * (state.phase === 'battle' ? -3.2 : -1.5);

      ctx.save();
      ctx.translate(0, hopY);
      if (ally.confuseTimer > 0) {
        ctx.rotate(Math.sin(state.time * 16) * 0.22);
      }
      ctx.scale(sx, sy);
      this._drawLivestockBody(ctx, ally, state.time);
      ctx.restore();

      if (ally.hitFlash > 0) {
        ctx.beginPath();
        ctx.arc(0, -2, 18 * baseScale, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${ally.hitFlash * 0.7})`;
        ctx.fill();
      }

      // 체력 바
      const barW = Math.round(34 * baseScale);
      const barH = 4.2;
      const bx = -barW / 2;
      const by = Math.round(-27 * baseScale);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      const ratio = Math.max(0, Math.min(1, ally.hp / ally.maxHp));
      ctx.fillStyle = ratio > 0.45 ? '#22c55e' : (ratio > 0.22 ? '#f59e0b' : '#ef4444');
      ctx.fillRect(bx, by, barW * ratio, barH);

      if (ally.shield > 0) {
        const shRatio = Math.min(1, ally.shield / ally.maxHp);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx, by, barW * shRatio, 2);
      }

      // 귀표 태그 (준비 페이즈)
      if (state.phase === 'prep') {
        const compact = this.gridCols >= 3;
        const label = compact ? `${ally.tagCode}` : `${ally.tagCode} ${ally.nickname}`;
        ctx.font = `800 ${compact ? 7.5 : 8.5}px sans-serif`;
        ctx.textAlign = 'center';
        const tw = ctx.measureText(label).width + 6;
        const ty = Math.round(14 * baseScale);
        ctx.fillStyle = '#fef08a';
        this._roundRect(ctx, -tw / 2, ty, tw, 11, 3.5);
        ctx.fill();
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#422006';
        ctx.fillText(label, 0, ty + 8);
      }

      // 생존 N일차(베테랑/전설 각성!) 또는 특급/강화 배지
      const badgeY = by - 12;
      if (ally.daysSurvived >= 5) {
        ctx.fillStyle = '#b45309';
        this._roundRect(ctx, -20, badgeY, 40, 11, 5);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 7.2px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`👑${ally.daysSurvived}일전설`, 0, badgeY + 8);
      } else if (ally.daysSurvived >= 3) {
        ctx.fillStyle = '#047857';
        this._roundRect(ctx, -19, badgeY, 38, 11, 5);
        ctx.fill();
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ecfdf5';
        ctx.font = '900 7.2px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🏅${ally.daysSurvived}일각성`, 0, badgeY + 8);
      } else if (ally.daysSurvived >= 2) {
        ctx.fillStyle = '#065f46';
        this._roundRect(ctx, -16, badgeY, 32, 10.5, 5);
        ctx.fill();
        ctx.fillStyle = '#d1fae5';
        ctx.font = '900 7.2px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`★${ally.daysSurvived}일`, 0, badgeY + 7.8);
      } else if (ally.rarity === 'legend') {
        ctx.fillStyle = '#d97706';
        this._roundRect(ctx, -15, badgeY, 30, 10.5, 5);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.font = '900 7.2px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👑특급', 0, badgeY + 7.8);
      } else if (ally.rarity === 'rare') {
        ctx.fillStyle = '#0284c7';
        this._roundRect(ctx, -14, badgeY, 28, 10.5, 5);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '900 7.2px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🟦우수', 0, badgeY + 7.8);
      } else if (ally.tier > 1) {
        ctx.fillStyle = '#b45309';
        this._roundRect(ctx, -13, badgeY, 26, 10.5, 5);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.font = '900 7.2px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`+${ally.tier - 1}강`, 0, badgeY + 7.8);
      }

      // 상태이상 아이콘
      const icons = [];
      if (ally.vaccineTimer > 0) icons.push('💉');
      if (ally.slowTimer > 0) icons.push('❄️');
      if (ally.armorBreakTimer > 0) icons.push('💔');
      if (ally.poisonTimer > 0) icons.push('☠️');
      if (ally.confuseTimer > 0) icons.push('💫');
      if (icons.length > 0) {
        ctx.font = '9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(icons.join(''), 0, badgeY - 3);
      }

      ctx.restore();
    }

    // ==================== 품종별 + 개체별 악세사리 & 무늬 드로잉 ====================
    _drawLivestockBody(ctx, ally, time) {
      const id = ally.unitId;
      const acc = ally.accessory || 'none';
      const pat = ally.pattern || 'classic';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (id === 'cow_hanwoo' || id === 'cow_holstein' || id === 'cow_black') {
        const isHanwoo = id === 'cow_hanwoo';
        const isHolstein = id === 'cow_holstein';
        const bodyCol = isHanwoo ? '#d97706' : (isHolstein ? '#f8fafc' : '#27272a');
        const snoutCol = isHanwoo ? '#f59e0b' : (isHolstein ? '#fbcfe8' : '#52525b');

        // 다리
        ctx.fillStyle = isHolstein ? '#1e293b' : (isHanwoo ? '#78350f' : '#18181b');
        [-10, -4, 5, 11].forEach((lx) => ctx.fillRect(lx - 2, 6, 4, 8));

        // 몸통
        ctx.fillStyle = bodyCol;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        this._roundRect(ctx, -16, -12, 32, 22, 9);
        ctx.fill();
        ctx.stroke();

        // 무늬 차별화! (젖소 기본 얼룩 + 개체별 dapple / stripe / heart)
        if (isHolstein) {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.ellipse(-7, -3, 5.5, 4.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(2, 4, 4.5, 3.5, -0.2, 0, Math.PI * 2);
          ctx.fill();
        }
        if (pat === 'stripe') {
          // 칡소 호랑이 줄무늬!
          ctx.strokeStyle = isHolstein ? '#64748b' : (isHanwoo ? '#78350f' : '#52525b');
          ctx.lineWidth = 2.4;
          [-9, -3, 3].forEach((sx) => {
            ctx.beginPath();
            ctx.moveTo(sx, -11);
            ctx.lineTo(sx - 2, 2);
            ctx.stroke();
          });
        } else if (pat === 'dapple') {
          ctx.fillStyle = isHanwoo ? '#fef3c7' : (isHolstein ? '#94a3b8' : '#52525b');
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

        // 뿔
        ctx.strokeStyle = '#fef3c7';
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

        // ★ 소 악세사리: 목 방울 종 / 밀짚모자 / 빨간 스카프 / 들꽃!
        if (acc === 'bell') {
          // 빨간 목줄 + 딸랑이는 황금 종!
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(6, 5);
          ctx.lineTo(13, 9);
          ctx.stroke();
          const swing = Math.sin(time * 8 + ally.animPhase) * 1.5;
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#854d0e';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(11 + swing, 12.5, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#854d0e';
          ctx.beginPath();
          ctx.arc(11 + swing, 13.5, 1.1, 0, Math.PI * 2);
          ctx.fill();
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
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-3, -15);
          ctx.lineTo(9, -15);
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

        // 눈
        ctx.fillStyle = '#fff';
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

        if (id === 'cow_black') {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-6, -10);
          ctx.lineTo(12, -9);
          ctx.stroke();
        }
      } else if (id === 'pig_pink' || id === 'pig_black' || id === 'pig_mini') {
        const isPink = id === 'pig_pink';
        const isBlack = id === 'pig_black';
        const isMini = id === 'pig_mini';
        const sc = isMini ? 0.84 : 1.02;

        ctx.save();
        ctx.scale(sc, sc);

        // 꼬리 & 다리
        ctx.strokeStyle = isBlack ? '#27272a' : '#f472b6';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.bezierCurveTo(-23, -5, -22, 6, -18, 4);
        ctx.stroke();

        ctx.fillStyle = isBlack ? '#18181b' : '#db2777';
        [-9, -3, 5, 10].forEach((lx) => ctx.fillRect(lx - 2, 7, 4, 7));

        // 돼지 몸통
        ctx.fillStyle = isPink ? '#f9a8d4' : (isBlack ? '#27272a' : '#fde68a');
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 13.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 무늬 차별화!
        if (isMini || pat === 'spots') {
          ctx.fillStyle = isBlack ? '#52525b' : '#44403c';
          ctx.beginPath();
          ctx.arc(-7, -3, 4.2, 0, Math.PI * 2);
          ctx.arc(2, 5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (pat === 'saddle') {
          ctx.fillStyle = isBlack ? '#e2e8f0' : '#fbcfe8';
          ctx.fillRect(-5, -12, 7, 24);
        } else if (pat === 'belly_patch') {
          ctx.fillStyle = isBlack ? '#52525b' : '#fff1f2';
          ctx.beginPath();
          ctx.ellipse(0, 6, 10, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // ★ 옷 입은 돼지 악세사리! (파란 멜빵바지 / 형광 방역조끼 / 줄무늬 티셔츠!)
        if (acc === 'overalls') {
          ctx.fillStyle = '#2563eb';
          ctx.strokeStyle = '#1e3a8a';
          ctx.lineWidth = 1.4;
          this._roundRect(ctx, -11, 0, 18, 12, 4);
          ctx.fill();
          ctx.stroke();
          // 멜빵 끈
          ctx.fillRect(-7, -11, 3.2, 12);
          ctx.fillRect(1, -11, 3.2, 12);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(-5.4, 2, 1.5, 0, Math.PI * 2);
          ctx.arc(2.6, 2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (acc === 'vest') {
          // 노란 형광 방역 조끼!
          ctx.fillStyle = '#bef264';
          ctx.strokeStyle = '#3f6212';
          ctx.lineWidth = 1.4;
          this._roundRect(ctx, -10, -10, 16, 19, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-9, -2, 14, 3);
          ctx.fillRect(-9, 3, 14, 2.5);
        } else if (acc === 'striped_shirt') {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.3;
          this._roundRect(ctx, -11, -9, 17, 17, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-10, -6, 15, 3);
          ctx.fillRect(-10, 0, 15, 3);
          ctx.fillRect(-10, 5, 15, 2.5);
        }

        // 흑돼지 삐죽 등털
        if (isBlack) {
          ctx.fillStyle = '#09090b';
          ctx.beginPath();
          ctx.moveTo(-12, -10);
          ctx.lineTo(-9, -20);
          ctx.lineTo(-4, -12);
          ctx.lineTo(0, -22);
          ctx.lineTo(5, -12);
          ctx.lineTo(9, -19);
          ctx.lineTo(12, -10);
          ctx.closePath();
          ctx.fill();
        }

        // 귀 + 노란 귀표
        ctx.fillStyle = isPink ? '#f472b6' : (isBlack ? '#3f3f46' : '#f59e0b');
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(3, -12, 5, 3.5, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#facc15';
        ctx.fillRect(-1, -13, 5, 5);
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1;
        ctx.strokeRect(-1, -13, 5, 5);

        if (acc === 'ribbon') {
          ctx.fillStyle = '#ec4899';
          ctx.beginPath();
          ctx.moveTo(4, -15);
          ctx.lineTo(-1, -19);
          ctx.lineTo(-1, -12);
          ctx.closePath();
          ctx.moveTo(4, -15);
          ctx.lineTo(9, -19);
          ctx.lineTo(9, -12);
          ctx.closePath();
          ctx.fill();
        }

        // 돼지코
        ctx.fillStyle = isBlack ? '#71717a' : '#f472b6';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(16, 1, 5.5, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(14.5, 1, 1.3, 0, Math.PI * 2);
        ctx.arc(17.8, 1, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // 눈 또는 쿨한 선글라스!
        if (acc === 'sunglasses') {
          ctx.fillStyle = '#0f172a';
          this._roundRect(ctx, 4, -8, 10, 5.5, 2);
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(6, -6.5);
          ctx.lineTo(9, -4);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(8, -4.5, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(9.2, -4.5, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      } else {
        // 🐔 닭 농가 (벼슬 대신 모자·안전모·왕관 + 깃털 무늬!)
        const isNative = id === 'chicken_native';
        const isBroiler = id === 'chicken_broiler';
        const isChick = id === 'chicken_chick';
        const sc = isChick ? 0.82 : (isBroiler ? 1.14 : 0.98);
        const wearsHat = acc === 'cap' || acc === 'straw_hat' || acc === 'helmet' || acc === 'mini_crown';

        ctx.save();
        ctx.scale(sc, sc);

        // 다리
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-4, 9);
        ctx.lineTo(-4, 15);
        ctx.moveTo(4, 9);
        ctx.lineTo(4, 15);
        ctx.stroke();

        // 꼬리 깃털
        if (isNative || pat === 'fluffy') {
          ctx.fillStyle = isNative ? '#7c2d12' : (isBroiler ? '#cbd5e1' : '#eab308');
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-11, -2);
          ctx.quadraticCurveTo(-23, -15, -18, -2);
          ctx.quadraticCurveTo(-24, -4, -15, 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // 몸통
        ctx.fillStyle = isNative ? '#b45309' : (isBroiler ? '#ffffff' : '#fde047');
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 1, isBroiler ? 16 : 13, isBroiler ? 14 : 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 깃털 무늬 차별화!
        if (pat === 'speckled') {
          ctx.fillStyle = isNative ? '#fef08a' : (isBroiler ? '#94a3b8' : '#f97316');
          [[-6, -3], [0, 5], [-3, -7], [5, 4]].forEach(([px, py]) => {
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (pat === 'barred') {
          ctx.strokeStyle = isNative ? '#451a03' : (isBroiler ? '#94a3b8' : '#ca8a04');
          ctx.lineWidth = 1.8;
          [-5, 0, 5].forEach((py) => {
            ctx.beginPath();
            ctx.moveTo(-10, py);
            ctx.lineTo(6, py);
            ctx.stroke();
          });
        }

        // 날개
        ctx.fillStyle = isNative ? '#92400e' : (isBroiler ? '#e2e8f0' : '#facc15');
        ctx.beginPath();
        ctx.ellipse(-2, 3, 7, 4.5, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // ★ 모자 악세사리 (벼슬 대신 모자를 쓴 닭!!) vs 기본 벼슬
        if (wearsHat) {
          if (acc === 'cap') {
            // 야구모자!
            ctx.fillStyle = isNative ? '#2563eb' : '#ef4444';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(4, -10, 8.5, Math.PI, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillRect(6, -11, 11, 3.2);
            ctx.strokeRect(6, -11, 11, 3.2);
          } else if (acc === 'straw_hat') {
            ctx.fillStyle = '#fde047';
            ctx.strokeStyle = '#a16207';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(4, -11, 12.5, 3.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(4, -12, 6, Math.PI, 0);
            ctx.fill();
            ctx.stroke();
          } else if (acc === 'helmet') {
            // 노란 방역 안전모!
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#854d0e';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(4, -10, 9, Math.PI, 0);
            ctx.lineTo(15, -10);
            ctx.lineTo(-7, -10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(3, -16, 2.2, 5);
            ctx.fillRect(1.6, -14.6, 5, 2.2);
          } else if (acc === 'mini_crown') {
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#854d0e';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(-2, -10);
            ctx.lineTo(-3, -19);
            ctx.lineTo(2, -14);
            ctx.lineTo(5, -20);
            ctx.lineTo(8, -14);
            ctx.lineTo(12, -19);
            ctx.lineTo(11, -10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else if (isNative) {
          ctx.fillStyle = '#ef4444';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(3, -12, 4.5, 0, Math.PI * 2);
          ctx.arc(8, -14, 5, 0, Math.PI * 2);
          ctx.arc(13, -11, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (isBroiler) {
          ctx.fillStyle = '#f87171';
          ctx.beginPath();
          ctx.arc(6, -13, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#ca8a04';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(2, -10);
          ctx.lineTo(0, -16);
          ctx.moveTo(4, -10);
          ctx.lineTo(6, -15);
          ctx.stroke();
        }

        // 나비넥타이 악세사리
        if (acc === 'bowtie') {
          ctx.fillStyle = '#ef4444';
          ctx.strokeStyle = '#7f1d1d';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(11, 5);
          ctx.lineTo(7, 2);
          ctx.lineTo(7, 8);
          ctx.closePath();
          ctx.moveTo(11, 5);
          ctx.lineTo(15, 2);
          ctx.lineTo(15, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // 부리
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(12, -4);
        ctx.lineTo(20, -1);
        ctx.lineTo(12, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 노란 귀표(윙태그)
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1;
        ctx.fillRect(-10, -6, 5, 5);
        ctx.strokeRect(-10, -6, 5, 5);

        // 눈
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(7, -4.5, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(8, -4.5, 1.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    // ==================== 적 질병 그리기 ====================
    _drawEnemy(ctx, enemy, state) {
      ctx.save();
      ctx.translate(enemy.x, enemy.y);

      const r = enemy.radius;
      const wobble = Math.sin(state.time * 6 + enemy.animPhase) * 0.07;
      const sq = enemy.squash * 0.25;
      const floatY = Math.sin(state.time * 4.5 + enemy.animPhase) * 2.5;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.85, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, floatY);
      ctx.scale(1 + wobble + sq, 1 - wobble - sq);

      const spikes = enemy.isBoss ? 10 : (enemy.effect === 'fastCrit' ? 8 : 6);
      ctx.fillStyle = enemy.darkColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2 + state.time * (enemy.effect === 'confuse' ? 2.5 : 0.6);
        const sx = Math.cos(a) * (r + 5);
        const sy = Math.sin(a) * (r + 5);
        ctx.beginPath();
        ctx.arc(sx, sy, enemy.effect === 'armorBreak' ? 4.2 : 3.0, 0, Math.PI * 2);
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

      // 보스 왕관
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

      // 눈 & 입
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
      ctx.moveTo(-9, -7);
      ctx.lineTo(-2, -5);
      ctx.moveTo(8, -7);
      ctx.lineTo(1, -5);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-6, 5);
      ctx.lineTo(-2, 8);
      ctx.lineTo(2, 5);
      ctx.lineTo(6, 8);
      ctx.stroke();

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

      // 간이진단키트 약점 노출 타겟 마크!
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

      // 적 체력바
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
        } else if (p.kind === 'seed') {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.5, 3.2, Math.atan2(p.vy, p.vx), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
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
        const alpha = Math.min(1, ft.life / 0.45);
        ctx.globalAlpha = Math.max(0, alpha);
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

    // 가축 말풍선 (여유롭게 오래 읽히는 크고 깔끔한 디자인)
    _drawSpeechBubble(ctx, x, y, text, timer) {
      ctx.save();
      const alpha = Math.min(1, timer * 2.2);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = '800 10.5px sans-serif';
      const padX = 8;
      const tw = ctx.measureText(text).width + padX * 2;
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
      ctx.moveTo(bx - 4, by - 1);
      ctx.lineTo(bx, by + 5);
      ctx.lineTo(bx + 4, by - 1);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx, by - th / 2 + 0.5);
      ctx.restore();
    }

    // 가축위생방역지원본부 방역사 전용 홍보/교육 말풍선 (2줄 자동 줄바꿈 지원)
    _drawOfficerBubble(ctx, x, y, text, timer) {
      ctx.save();
      const alpha = Math.min(1, timer * 2.0);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = '800 10.5px sans-serif';

      // 깔끔한 2줄 분할
      const maxW = Math.min(250, this.width - 28);
      const words = text.split(' ');
      const lines = [];
      let cur = '';
      words.forEach((word) => {
        const test = cur ? cur + ' ' + word : word;
        if (ctx.measureText(test).width > maxW - 18 && cur) {
          lines.push(cur);
          cur = word;
        } else {
          cur = test;
        }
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
      ctx.moveTo(bx - 5, by - 1);
      ctx.lineTo(bx, by + 6);
      ctx.lineTo(bx + 5, by - 1);
      ctx.closePath();
      ctx.fillStyle = '#eff6ff';
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e3a8a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => {
        ctx.fillText(l, bx, by - boxH + 10 + i * lineH + 4);
      });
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

  // 우량종축 명예의 전당 & 은퇴 아카이브용 실제 외형 미니 초상화 렌더러!
  BattleRenderer.drawUnitPortrait = function (canvas, record) {
    if (!canvas || !record) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = parseInt(canvas.dataset.size || '56', 10);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // 등급별 배경 원형 배지
    const cx = size / 2;
    const cy = size / 2 + 2;
    const bg = record.rarity === 'legend'
      ? '#fef3c7'
      : (record.rarity === 'rare' ? '#e0f2fe' : '#f1f5f9');
    const border = record.rarity === 'legend'
      ? '#f59e0b'
      : (record.rarity === 'rare' ? '#0284c7' : '#94a3b8');

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, size / 2, size * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 가축 본체 + 악세사리 + 무늬 그대로 그리기!
    const dummy = {
      unitId: record.unitId,
      accessory: record.accessory || 'none',
      pattern: record.pattern || 'classic',
      animPhase: 0
    };
    ctx.save();
    ctx.translate(cx - 1, cy + 1);
    const sc = (size / 56) * 0.96;
    ctx.scale(sc, sc);
    BattleRenderer.prototype._drawLivestockBody.call(BattleRenderer.prototype, ctx, dummy, 0.4);
    ctx.restore();
  };

  CQ.Renderer = BattleRenderer;
})(window.CQ);
