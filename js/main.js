/* 원심방역단 — 메인 컨트롤러 (방역전력 ⚡ 비용 차등, 생존 각성, 레어/개체치, 우량종축 명예의 전당 & 은퇴 아카이브) */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  const MAX_FARM_HP = 5;
  const MAX_POWER = 5;
  const $ = (id) => document.getElementById(id);

  const dom = {
    startScreen: $('start-screen'),
    gameScreen: $('game-screen'),
    btnStartHof: $('btn-start-hof'),
    startHofLabel: $('start-hof-label'),
    startSoundBtn: $('start-sound-btn'),
    btnHudHof: $('btn-hud-hof'),
    btnSound: $('btn-sound'),
    btnReset: $('btn-reset'),
    btnDiseaseAlert: $('btn-disease-alert'),
    hudFarmEmoji: $('hud-farm-emoji'),
    hudFarmName: $('hud-farm-name'),
    hudWave: $('hud-wave'),
    hudHp: $('hud-hp'),
    hudDiseaseBadge: $('hud-disease-badge'),
    hudModules: $('hud-modules'),
    midSection: $('mid-section'),
    midStatusPill: $('mid-status-pill'),
    midBuffPill: $('mid-buff-pill'),
    targetingBanner: $('targeting-banner'),
    battleCanvas: $('battle-canvas'),
    centrifugeCanvas: $('centrifuge-canvas'),
    prepPanel: $('prep-panel'),
    battlePanel: $('battle-panel'),
    powerBadge: $('power-badge'),
    powerGainHint: $('power-gain-hint'),
    centrifugeZoneBadge: $('centrifuge-zone-badge'),
    centrifugeStatus: $('centrifuge-status'),
    btnRpmLow: $('btn-rpm-low'),
    btnRpmHigh: $('btn-rpm-high'),
    btnSpin: $('btn-spin'),
    spinBtnTitle: $('spin-btn-title'),
    spinCountLabel: $('spin-count-label'),
    btnForfeitTrain: $('btn-forfeit-train'),
    btnStartBattle: $('btn-start-battle'),
    interventionBadge: $('intervention-badge'),
    interventionCardWrap: $('intervention-card-wrap'),
    btnInterventionSingle: $('btn-intervention-single'),
    ivIcon: $('iv-icon'),
    ivName: $('iv-name'),
    ivDesc: $('iv-desc'),
    interventionUsedBanner: $('intervention-used-banner'),
    interventionUsedText: $('intervention-used-text'),
    interventionUsedTip: $('intervention-used-tip'),
    sampleInspector: $('sample-inspector'),
    siIcon: $('si-icon'),
    siTitle: $('si-title'),
    siWeight: $('si-weight'),
    siDesc: $('si-desc'),
    siLow: $('si-low'),
    siHigh: $('si-high'),
    siClose: $('si-close'),
    unitTooltip: $('unit-tooltip'),
    ttEarTag: $('tt-eartag'),
    ttRarity: $('tt-rarity'),
    ttBreed: $('tt-breed'),
    ttDays: $('tt-days'),
    ttLineage: $('tt-lineage'),
    ttTrait: $('tt-trait'),
    ttCosmetic: $('tt-cosmetic'),
    ttGenes: $('tt-genes'),
    ttIvHp: $('tt-iv-hp'),
    ttIvAtk: $('tt-iv-atk'),
    ttIvSpd: $('tt-iv-spd'),
    ttHp: $('tt-hp'),
    ttAtk: $('tt-atk'),
    ttDef: $('tt-def'),
    ttWeight: $('tt-weight'),
    ttAwaken: $('tt-awaken'),
    ttClose: $('tt-close'),
    toastContainer: $('toast-container'),
    modalOverlay: $('modal-overlay'),
    modalBox: $('modal-box')
  };

  const state = {
    screen: 'start',
    phase: 'prep',
    farmId: 'cow',
    wave: 1,
    farmHp: MAX_FARM_HP,
    power: 3, // ⚡ 방역 전력 (저속 ⚡1 / 확정 육성 ⚡1 / 고속 과농축 ⚡2)
    modules: new Set(),
    usedTags: new Set(),
    allies: [],
    runVeteranSnapshots: [], // 패배 시에도 2웨이브 이상 함께 싸운 가축을 전당 후보로 보존!
    enemies: [],
    projectiles: [],
    particles: [],
    floatTexts: [],
    activeEffects: [],
    officer: { active: false },
    officerAppearedInRun: false,
    autoSupportTriggered: false,
    colostrumStacks: 0,
    totalKills: 0,
    totalIncinerated: 0,
    battleSpeed: 1,
    battleIntroTimer: 0,
    battleElapsed: 0,
    initialBattleAllies: 0,
    battleResultSent: false,
    time: 0,
    screenShake: 0,
    selectedSlot: null,
    dragState: {
      pointerId: null,
      downX: 0,
      downY: 0,
      x: 0,
      y: 0,
      startSlot: -1,
      hoverSlot: -1,
      unit: null,
      active: false
    },
    assignedIntervention: 'vaccine',
    lastIntervention: null,
    interventionUsed: false,
    armedIntervention: null,
    pointerPos: null
  };

  let renderer = null;
  let centrifuge = null;
  let battle = null;
  let lastFrameTime = 0;

  // ==================== 토스트 & 모달 ====================
  function showToast(text, tone = 'dark') {
    const toneMap = {
      dark: 'bg-slate-900/92 text-white border-slate-600',
      gold: 'bg-amber-100/95 text-amber-950 border-amber-500',
      danger: 'bg-rose-600/95 text-white border-rose-300',
      success: 'bg-emerald-600/95 text-white border-emerald-300',
      sky: 'bg-sky-600/95 text-white border-sky-300',
      lhca: 'bg-blue-700/95 text-white border-blue-300',
      legend: 'bg-gradient-to-r from-amber-300 to-yellow-200 text-amber-950 border-amber-600'
    };
    const el = document.createElement('div');
    el.className = `toast-item px-3 py-1.5 rounded-full border text-[11px] font-extrabold shadow-lg text-center max-w-full truncate ${toneMap[tone] || toneMap.dark}`;
    el.textContent = text;
    dom.toastContainer.appendChild(el);

    while (dom.toastContainer.children.length > 3) {
      dom.toastContainer.removeChild(dom.toastContainer.firstChild);
    }

    setTimeout(() => {
      el.style.transition = 'opacity 0.35s ease';
      el.style.opacity = '0';
      setTimeout(() => {
        if (el.parentElement) el.parentElement.removeChild(el);
      }, 360);
    }, 3000);
  }

  function openModal(html) {
    dom.modalBox.innerHTML = html;
    dom.modalOverlay.classList.remove('hidden');
  }

  function closeModal() {
    dom.modalOverlay.classList.add('hidden');
    dom.modalBox.innerHTML = '';
  }

  // 모달 내 초상화 Canvas 일괄 그리기 헬퍼
  function hydrateModalPortraits(recordsById) {
    dom.modalBox.querySelectorAll('canvas[data-portrait-id]').forEach((cv) => {
      const rec = recordsById[cv.dataset.portraitId];
      if (rec) CQ.Renderer.drawUnitPortrait(cv, rec);
    });
  }

  // 시작 화면 명예의 전당 요약 & 농가별 혈통 배지 갱신
  function refreshStartScreenHallUI() {
    const counts = CQ.Storage.getTotalCount();
    const total = counts.active + counts.retired;
    dom.startHofLabel.textContent = total > 0
      ? `전당 ${counts.active} · 영광 ${counts.retired}`
      : '우량종축 전당';

    ['cow', 'pig', 'chicken'].forEach((fid) => {
      const pill = $('lineage-pill-' + fid);
      if (!pill) return;
      const hall = CQ.Storage.getFarmHall(fid);
      if (hall.active.length > 0) {
        const names = hall.active.map((r) => `${r.nickname}(${r.daysSurvived}일)`).join(' × ');
        pill.textContent = `🧬 우량종축 혈통 활성: ${names}`;
        pill.classList.remove('hidden');
      } else {
        pill.classList.add('hidden');
      }
    });
  }

  // ==================== 샘플 인스펙터 & 가축 툴팁 ====================
  function showSampleInspector(sample) {
    if (!sample) {
      dom.sampleInspector.classList.add('hidden');
      return;
    }
    hideUnitTooltip();
    const info = centrifuge.describeSample(sample);
    if (!info) return;
    dom.siIcon.textContent = info.icon;
    dom.siTitle.textContent = info.title;
    dom.siWeight.textContent = info.weightText;
    dom.siWeight.className = `text-[9.5px] font-black px-1.5 py-0.5 rounded-full text-white ${info.weightTone}`;
    dom.siDesc.textContent = info.desc;
    dom.siLow.textContent = info.lowOutcome;
    dom.siHigh.textContent = info.highOutcome;
    dom.sampleInspector.classList.remove('hidden');
  }

  function hideSampleInspector() {
    dom.sampleInspector.classList.add('hidden');
    if (centrifuge) centrifuge.selectedSampleId = null;
  }

  function formatIvStr(v) {
    const g = CQ.DATA.ivGrade(v || 0);
    const sign = (v || 0) >= 0 ? '+' : '';
    return `${g}(${sign}${v || 0}%)`;
  }

  function showUnitTooltip(ally) {
    if (!ally || !ally.alive || state.phase !== 'prep') {
      hideUnitTooltip();
      return;
    }
    hideSampleInspector();
    const rInfo = CQ.DATA.RARITIES[ally.rarity || 'common'];

    dom.ttEarTag.textContent = `${ally.tagCode} ${ally.nickname}`;
    dom.ttRarity.textContent = rInfo.badge;
    dom.ttRarity.className = `text-[8.5px] font-black px-1.5 py-0.5 rounded-full border ${rInfo.pillClass}`;
    dom.ttBreed.textContent = ally.tier > 1 ? `${ally.name} +${ally.tier - 1}` : ally.name;
    dom.ttDays.textContent = `생존 ${ally.daysSurvived}일차`;
    dom.ttLineage.textContent = ally.isDescendant ? `${ally.lineageText} (${ally.generation}세)` : '🌱 초대 종축';
    dom.ttTrait.textContent = `🏷️ ${ally.trait}`;
    dom.ttCosmetic.textContent = `${ally.accessoryLabel} · ${ally.patternLabel}`;

    // 유전 형질 칩
    dom.ttGenes.innerHTML = '';
    if (ally.genes && ally.genes.length > 0) {
      ally.genes.forEach((gId) => {
        const g = CQ.DATA.GENES[gId];
        if (!g) return;
        const chip = document.createElement('span');
        chip.className = 'text-[8.5px] font-black px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300';
        chip.textContent = `${g.icon}${g.name}`;
        chip.title = g.desc;
        dom.ttGenes.appendChild(chip);
      });
    } else {
      const chip = document.createElement('span');
      chip.className = 'text-[8.5px] font-semibold text-slate-400';
      chip.textContent = '유전 형질 없음 (고속 과농축으로 레어 노리기!)';
      dom.ttGenes.appendChild(chip);
    }

    dom.ttIvHp.textContent = formatIvStr(ally.iv?.hp);
    dom.ttIvAtk.textContent = formatIvStr(ally.iv?.atk);
    dom.ttIvSpd.textContent = formatIvStr(ally.iv?.spd);
    dom.ttHp.textContent = `${Math.ceil(ally.hp)}/${ally.maxHp}`;
    dom.ttAtk.textContent = ally.attackType === 'heal' ? `💚${ally.atk}` : `${ally.atk}`;
    dom.ttDef.textContent = `${ally.def} · ${ally.role.split(' ').pop()}`;
    dom.ttWeight.textContent = `${ally.atkSpeed}/s`;

    // 생존 각성 표시
    if (ally.daysSurvived >= 5) {
      dom.ttAwaken.textContent = '👑 5일 전설 각성: 치명/회복 +30% · 질병저항 50%';
      dom.ttAwaken.classList.remove('hidden');
    } else if (ally.daysSurvived >= 3) {
      dom.ttAwaken.textContent = '🏅 3일 베테랑 각성: 질병저항 50% · 피해감소 10%';
      dom.ttAwaken.classList.remove('hidden');
    } else {
      dom.ttAwaken.classList.add('hidden');
    }

    dom.unitTooltip.classList.remove('hidden');
  }

  function hideUnitTooltip() {
    dom.unitTooltip.classList.add('hidden');
  }

  // ==================== HUD 업데이트 ====================
  function updateSoundButtons() {
    const icon = CQ.Audio.enabled ? '🔊' : '🔇';
    dom.startSoundBtn.textContent = icon;
    dom.btnSound.textContent = icon;
  }

  function updateSpeedButtons() {
    document.querySelectorAll('.speed-btn').forEach((btn) => {
      const sp = parseFloat(btn.dataset.speed);
      if (sp === state.battleSpeed) {
        btn.classList.add('speed-btn-active');
        btn.classList.remove('speed-btn-idle');
      } else {
        btn.classList.remove('speed-btn-active');
        btn.classList.add('speed-btn-idle');
      }
    });
  }

  function getSpinCost() {
    return centrifuge && centrifuge.rpmMode === 'high' ? 2 : 1;
  }

  function updateHUD() {
    const farm = CQ.DATA.FARMS[state.farmId];
    const maxW = CQ.DATA.MAX_WAVES;
    const livingAllies = state.allies.filter((a) => a.alive);

    dom.hudFarmEmoji.textContent = farm.emoji;
    dom.hudFarmName.textContent = farm.name;
    dom.hudWave.textContent = `${state.wave}일차 · ${state.wave}/${maxW}${CQ.DATA.isBossWave(state.wave) ? ' 👑' : ''}`;
    dom.hudHp.textContent = `${state.farmHp}/${MAX_FARM_HP}`;

    const dNames = farm.diseases.map((id) => CQ.DATA.DISEASES[id].shortName);
    if (state.wave === maxW) {
      dom.hudDiseaseBadge.textContent = `👑 최종보스: ${CQ.DATA.DISEASES[farm.bossDisease].shortName}`;
    } else if (CQ.DATA.isBossWave(state.wave)) {
      dom.hudDiseaseBadge.textContent = `👑 중간보스(유물): ${CQ.DATA.DISEASES[farm.midBossDisease].shortName}`;
    } else {
      dom.hudDiseaseBadge.textContent = `경보: ${dNames.join(' · ')}`;
    }

    dom.hudModules.innerHTML = '';
    if (state.modules.size === 0) {
      const span = document.createElement('span');
      span.className = 'text-[9px] text-slate-400 font-semibold';
      span.textContent = '유물 0';
      dom.hudModules.appendChild(span);
    } else {
      state.modules.forEach((modId) => {
        const mod = CQ.DATA.MODULES.find((m) => m.id === modId);
        if (!mod) return;
        const badge = document.createElement('button');
        badge.type = 'button';
        badge.className = 'w-5 h-5 rounded bg-slate-800 border border-amber-400/70 flex items-center justify-center text-[11px] shrink-0';
        badge.textContent = mod.icon;
        badge.title = `${mod.name}: ${mod.desc}`;
        badge.addEventListener('click', () => {
          CQ.Audio.playClick();
          showToast(`${mod.icon} ${mod.name}: ${mod.desc}`, 'gold');
        });
        dom.hudModules.appendChild(badge);
      });
    }

    dom.centrifugeZoneBadge.textContent = state.modules.has('wide_pipette') ? '추출 135°' : '추출 90°';

    // 방역 전력(⚡) 표시
    const perWavePower = 2 + (state.modules.has('turbo_motor') ? 1 : 0);
    dom.powerBadge.textContent = `⚡ 전력 ${state.power}/${MAX_POWER}`;
    dom.powerGainHint.textContent = `매 웨이브 +${perWavePower} (이월)`;

    if (state.colostrumStacks > 0 && state.phase === 'prep') {
      dom.midBuffPill.classList.remove('hidden');
      dom.midBuffPill.textContent = `🥛 초유 보호막 ×${state.colostrumStacks}`;
    } else {
      dom.midBuffPill.classList.add('hidden');
    }

    // RPM 비용·보상 버튼 상태
    const isHigh = centrifuge && centrifuge.rpmMode === 'high';
    const busy = centrifuge && centrifuge.state !== 'idle';
    const spinCost = getSpinCost();
    const lowActive = 'bg-amber-500/25 border-amber-400 text-amber-100';
    const highActive = 'bg-yellow-500/20 border-yellow-400 text-yellow-100';
    const inactive = 'bg-slate-900/75 border-slate-700 text-slate-400';

    dom.btnRpmLow.className = `rpm-btn w-full py-1 px-1.5 rounded-lg text-left border-2 transition flex flex-col ${!isHigh ? lowActive : inactive}`;
    dom.btnRpmHigh.className = `rpm-btn w-full py-1 px-1.5 rounded-lg text-left border-2 transition flex flex-col ${isHigh ? highActive : inactive}`;
    dom.btnRpmLow.disabled = busy;
    dom.btnRpmHigh.disabled = busy;

    if (isHigh) {
      dom.spinBtnTitle.textContent = `🌀 고속 회전 (⚡2)`;
      dom.spinCountLabel.textContent = state.power >= 2 ? '👑특급 55%! + 혈통 발현!' : '⚡ 전력 2 필요 (저속 ⚡1 가능)';
      dom.btnSpin.className = 'btn-chunky w-full py-1.5 px-2 rounded-xl bg-gradient-to-b from-amber-400 to-orange-600 text-slate-950 border-2 border-yellow-200 leading-tight flex flex-col items-center justify-center';
    } else {
      dom.spinBtnTitle.textContent = `🌀 저속 회전 (⚡1)`;
      dom.spinCountLabel.textContent = state.power >= 1 ? '안전·탱커 유지 (일반~우수)' : '⚡ 전력 부족';
      dom.btnSpin.className = 'btn-chunky w-full py-1.5 px-2 rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 text-white border-2 border-sky-200/80 leading-tight flex flex-col items-center justify-center';
    }

    dom.btnSpin.disabled = busy || state.power < spinCost;
    dom.btnForfeitTrain.disabled = busy || state.power < 1 || livingAllies.length === 0;
    dom.btnStartBattle.disabled = busy;

    updateSpeedButtons();
  }

  function updateInterventionUI() {
    const info = CQ.DATA.INTERVENTIONS[state.assignedIntervention];
    if (!info) return;

    if (state.interventionUsed) {
      dom.interventionCardWrap.classList.add('hidden');
      dom.interventionUsedBanner.classList.remove('hidden');
      dom.interventionBadge.textContent = '출동 완료';
      dom.interventionBadge.className = 'text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-slate-700 text-slate-300 whitespace-nowrap';
      dom.targetingBanner.classList.add('hidden');
      return;
    }

    dom.interventionCardWrap.classList.remove('hidden');
    dom.interventionUsedBanner.classList.add('hidden');
    dom.ivIcon.textContent = info.icon;
    dom.ivName.textContent = info.name;
    dom.ivDesc.textContent = info.shortDesc;
    dom.btnInterventionSingle.className = `btn-chunky w-full rounded-2xl bg-gradient-to-r ${info.btnGrad} border-2 px-3 py-2 flex items-center gap-3 text-left ${state.armedIntervention ? 'intervention-armed' : ''}`;

    if (state.armedIntervention) {
      dom.interventionBadge.textContent = '전장 터치!';
      dom.interventionBadge.className = 'text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-yellow-400 text-slate-950 whitespace-nowrap';
      dom.targetingBanner.textContent = `🎯 ${info.icon} ${info.hint}`;
      dom.targetingBanner.classList.remove('hidden');
    } else {
      dom.interventionBadge.textContent = '5종 중 랜덤 1종';
      dom.interventionBadge.className = 'text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-blue-600 text-white whitespace-nowrap';
      dom.targetingBanner.classList.add('hidden');
    }
  }

  // ==================== 게임 시작 / 웨이브 관리 ====================
  function startNewRun(farmId) {
    CQ.Audio.init();
    CQ.Audio.playClick();
    closeModal();
    centrifuge.clearTimers();

    const farm = CQ.DATA.FARMS[farmId];
    state.screen = 'game';
    state.farmId = farmId;
    state.wave = 1;
    state.farmHp = MAX_FARM_HP;
    state.power = 1; // enterPrepPhase에서 +2 지급되어 1웨이브는 ⚡3으로 시작!
    state.modules = new Set();
    state.usedTags = new Set();
    state.allies = [];
    state.runVeteranSnapshots = [];
    state.enemies = [];
    state.projectiles = [];
    state.particles = [];
    state.floatTexts = [];
    state.activeEffects = [];
    state.officer = { active: false };
    state.officerAppearedInRun = false;
    state.autoSupportTriggered = false;
    state.colostrumStacks = 0;
    state.totalKills = 0;
    state.totalIncinerated = 0;
    state.battleSpeed = 1;
    state.lastIntervention = null;

    dom.startScreen.classList.add('hidden');
    dom.gameScreen.classList.remove('hidden');

    renderer.setGridDimensions(farm.gridRows, farm.gridCols);

    // 농가별 선발 가축 배치 (명예의 전당 우량종축이 있으면 100% 후손으로 출격!!)
    farm.starterUnits.forEach((unitId) => {
      const slot = findPreferredEmptySlot(unitId);
      if (slot !== -1) {
        const ally = CQ.DATA.createAllyInstance(unitId, slot, state.usedTags, { sourceMode: 'starter' });
        state.allies.push(ally);
      }
    });

    enterPrepPhase();

    requestAnimationFrame(() => {
      renderer.resize();
      centrifuge.resize();
      battle.layoutPrepEntities(state);
      if (state.allies[0]) {
        const a = state.allies[0];
        if (a.isDescendant) {
          battle.say(a, 'lineageStart', `${a.nickname} 출격!!`, 3.0);
          showToast(`🧬 명예의 전당 후손! ${a.tagCode} ${a.nickname} (${a.lineageText}) 합류!`, 'legend');
        } else {
          battle.say(a, 'battleStart', `${a.nickname} 출동!`, 2.8);
          showToast(`🏷️ ${a.tagCode} ${a.nickname} (${a.rarityBadge} · ${a.accessoryLabel}) 대기!`, 'gold');
        }
      }
    });
  }

  function enterPrepPhase() {
    const farm = CQ.DATA.FARMS[state.farmId];
    const totalSlots = farm.gridRows * farm.gridCols;

    state.phase = 'prep';
    state.selectedSlot = null;
    state.armedIntervention = null;
    state.interventionUsed = false;
    state.officer = { active: false };

    // ★ 매 웨이브 방역 전력 ⚡+2 지급 (터보 발전기 보유 시 ⚡+3, 최대 ⚡5 이월!)
    const gain = 2 + (state.modules.has('turbo_motor') ? 1 : 0);
    state.power = Math.min(MAX_POWER, state.power + gain);

    state.projectiles = [];
    state.activeEffects = [];
    state.enemies = CQ.DATA.buildWaveEnemies(state.farmId, state.wave);

    hideUnitTooltip();
    hideSampleInspector();
    dom.gameScreen.classList.remove('phase-battle');
    dom.prepPanel.classList.remove('hidden');
    dom.battlePanel.classList.add('hidden');
    dom.targetingBanner.classList.add('hidden');
    dom.midStatusPill.textContent = `🐾 ${totalSlots}칸 배치 · 전력 ⚡+${gain} 충전!`;
    dom.centrifugeStatus.textContent = '저속(⚡1·안전) vs 고속(⚡2·👑특급 55%) vs 확정육성(⚡1)';

    centrifuge.configure(state.farmId, state.wave, state.modules);
    updateHUD();

    setTimeout(() => {
      renderer.resize();
      centrifuge.resize();
      battle.layoutPrepEntities(state);
    }, 60);
    setTimeout(() => {
      renderer.resize();
      centrifuge.resize();
      battle.layoutPrepEntities(state);
    }, 520);
  }

  function snapshotRunVeterans() {
    // 현재 생존 가축들을 런 베테랑 스냅샷으로 저장 (전투 패배 시에도 애착 개체 전당 등재 가능!)
    const living = state.allies.filter((a) => a.alive);
    if (living.length > 0) {
      state.runVeteranSnapshots = living.map((a) => ({ ...a, genes: [...(a.genes || [])], iv: { ...(a.iv || {}) } }));
    }
  }

  function enterBattlePhase() {
    const livingAllies = state.allies.filter((a) => a.alive);
    if (livingAllies.length === 0) {
      CQ.Audio.playAlert();
      showToast('⚠️ 가축이 없습니다! 원심분리기를 돌려 소환하세요.', 'danger');
      return;
    }
    if (centrifuge.state !== 'idle') return;

    CQ.Audio.playClick();
    snapshotRunVeterans();

    state.phase = 'battle';
    state.selectedSlot = null;
    state.armedIntervention = null;
    state.interventionUsed = false;

    state.assignedIntervention = CQ.DATA.pickRandomIntervention(state.lastIntervention);
    state.lastIntervention = state.assignedIntervention;

    hideUnitTooltip();
    hideSampleInspector();
    dom.gameScreen.classList.add('phase-battle');
    dom.prepPanel.classList.add('hidden');
    dom.battlePanel.classList.remove('hidden');
    dom.midStatusPill.textContent = CQ.DATA.isBossWave(state.wave)
      ? `👑 웨이브 ${state.wave}/${CQ.DATA.MAX_WAVES} 보스전!`
      : `⚔️ 웨이브 ${state.wave}/${CQ.DATA.MAX_WAVES} 실시간 방역 중`;

    battle.beginBattle(state);
    updateHUD();
    updateInterventionUI();

    const ivInfo = CQ.DATA.INTERVENTIONS[state.assignedIntervention];
    showToast(`🚨 이번 전투 지원: ${ivInfo.icon} ${ivInfo.name}`, 'lhca');

    setTimeout(() => {
      const pw = renderer.width;
      const ph = renderer.height;
      renderer.resize();
      battle.rescaleOnResize(state, pw, ph, renderer.width, renderer.height);
    }, 120);
    setTimeout(() => {
      const pw = renderer.width;
      const ph = renderer.height;
      renderer.resize();
      battle.rescaleOnResize(state, pw, ph, renderer.width, renderer.height);
    }, 520);
  }

  // ==================== 기회비용: 확정 육성 (⚡1 소모, 리스크 0!) ====================
  function handleForfeitTrain() {
    if (state.phase !== 'prep' || centrifuge.state !== 'idle' || state.power < 1) return;
    const living = state.allies.filter((a) => a.alive);
    if (living.length === 0) {
      showToast('⚠️ 강화할 가축이 없습니다!', 'danger');
      return;
    }

    CQ.Audio.init();
    CQ.Audio.playTrainBoost();
    state.power -= 1;
    hideSampleInspector();

    living.forEach((a) => {
      const hpAdd = Math.max(12, Math.round(a.maxHp * 0.16));
      const atkAdd = Math.max(3, Math.round(a.atk * 0.14));
      a.maxHp += hpAdd;
      a.hp = Math.min(a.maxHp, a.hp + hpAdd + Math.round(a.maxHp * 0.4));
      a.atk += atkAdd;
      a.tier += 1;
      a.squash = 0.8;
      battle.spawnParticles(state, a.x, a.y, '#4ade80', 10, 70, 3.2);
      battle.spawnFloatText(state, a.x, a.y - 6, `HP+${hpAdd} 공+${atkAdd}`, '#86efac', 10);
    });

    const speaker = living[Math.floor(Math.random() * living.length)];
    battle.say(speaker, 'forfeitTrain', undefined, 2.8);
    showToast(`🥩 확정 육성(⚡1)! ${living.length}마리 전원 영구 강화 + 회복!`, 'success');
    dom.centrifugeStatus.textContent = `🥩 특식 급여 완료! (남은 전력 ⚡${state.power})`;

    if (state.selectedSlot !== null) {
      const sel = state.allies.find((a) => a.alive && a.slotIndex === state.selectedSlot);
      if (sel) showUnitTooltip(sel);
    }
    updateHUD();
  }

  // ==================== 원심분리기 추출/폐기 처리 ====================
  function findPreferredEmptySlot(unitId) {
    const farm = CQ.DATA.FARMS[state.farmId];
    const rows = farm.gridRows;
    const cols = farm.gridCols;
    const occupied = new Set(state.allies.filter((a) => a.alive).map((a) => a.slotIndex));
    const tpl = CQ.DATA.UNITS[unitId];

    const colOrder = [];
    if (tpl.attackType === 'melee') {
      for (let c = cols - 1; c >= 0; c--) colOrder.push(c);
    } else {
      for (let c = 0; c < cols; c++) colOrder.push(c);
    }

    const rowOrder = [];
    const mid = Math.floor(rows / 2);
    for (let offset = 0; offset < rows; offset++) {
      const r1 = mid + offset;
      const r2 = mid - offset;
      if (r1 < rows && !rowOrder.includes(r1)) rowOrder.push(r1);
      if (r2 >= 0 && !rowOrder.includes(r2)) rowOrder.push(r2);
    }

    for (let ci = 0; ci < colOrder.length; ci++) {
      for (let ri = 0; ri < rowOrder.length; ri++) {
        const idx = rowOrder[ri] * cols + colOrder[ci];
        if (!occupied.has(idx)) return idx;
      }
    }
    return -1;
  }

  function summonOrUpgradeUnit(unitId, bonusMult, isInnerSynergy, sourceMode) {
    const emptySlot = findPreferredEmptySlot(unitId);
    if (emptySlot !== -1) {
      const ally = CQ.DATA.createAllyInstance(unitId, emptySlot, state.usedTags, {
        bonusMult,
        sourceMode: sourceMode || 'low'
      });
      const pos = renderer.getSlotCenter(emptySlot);
      ally.x = pos.x;
      ally.y = pos.y;
      state.allies.push(ally);

      const isLegend = ally.rarity === 'legend';
      const particleCol = isLegend ? '#facc15' : (isInnerSynergy ? '#38bdf8' : '#fde047');
      battle.spawnParticles(state, ally.x, ally.y, particleCol, isLegend ? 22 : 12, isLegend ? 95 : 75, isLegend ? 4 : 3.2);

      if (isLegend) {
        battle.say(ally, 'battleStart', ally.isDescendant ? `👑특급 ${ally.nickname} 등장!!` : '👑특급 레어 등장!!', 3.0);
        showToast(`👑 특급 레어! ${ally.tagCode} ${ally.nickname} (${ally.isDescendant ? ally.lineageText : ally.accessoryLabel})!`, 'legend');
      } else if (ally.isDescendant) {
        battle.say(ally, 'lineageStart', `${ally.nickname} 합류!`, 2.8);
        showToast(`🧬 후손 출현! ${ally.tagCode} ${ally.nickname} (${ally.rarityBadge} · ${ally.lineageText})`, 'sky');
      } else {
        battle.say(ally, 'battleStart', isInnerSynergy ? '시너지 파워!!' : `${ally.nickname} 등장!`, 2.6);
        showToast(`🏷️ ${ally.tagCode} ${ally.nickname} (${ally.rarityBadge} · ${ally.accessoryLabel}) 합류!`, isInnerSynergy ? 'sky' : 'gold');
      }
      return ally;
    }

    const living = state.allies.filter((a) => a.alive);
    if (living.length === 0) return null;
    let target = living.find((a) => a.unitId === unitId) || living.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    const boostScale = sourceMode === 'high' ? 0.26 : 0.18;
    const hpBoost = Math.round(target.maxHp * boostScale);
    const atkBoost = Math.max(4, Math.round(target.atk * boostScale));
    target.maxHp += hpBoost;
    target.hp = Math.min(target.maxHp, target.hp + hpBoost + Math.round(target.maxHp * 0.25));
    target.atk += atkBoost;
    target.tier += 1;
    target.squash = 0.8;
    battle.spawnParticles(state, target.x, target.y, '#fbbf24', 14, 85, 3.5);
    battle.spawnFloatText(state, target.x, target.y - 10, `강화! HP+${hpBoost} 공+${atkBoost}`, '#fde047', 10);
    battle.say(target, 'upgrade', undefined, 2.6);
    showToast(`✨ 만석 강화! ${target.tagCode} ${target.nickname} +${target.tier - 1}강!`, 'success');
    return target;
  }

  function handleWasteDiscarded(discarded) {
    let totalDmg = 0;
    const virusDiscarded = discarded.filter((s) => s.kind === 'virus').length;
    const tankDiscarded = discarded.filter((s) => s.kind === 'unit').length;

    if (state.farmId === 'pig' && virusDiscarded > 0) {
      totalDmg += virusDiscarded * 28;
      state.totalIncinerated += virusDiscarded;
    }

    if (state.modules.has('outer_incinerator')) {
      totalDmg += discarded.length * 28;
      state.totalIncinerated += discarded.length;
    }

    if (totalDmg > 0) {
      battle.applyPrepAoeDamage(state, totalDmg, '🔥소각', '#fb923c', false);
      showToast(`🔥 외곽 소각! 적 전체 -${totalDmg} 피해!${tankDiscarded > 0 ? ` (🪨탱커 ${tankDiscarded} 폐기)` : ''}`, 'danger');
    } else if (tankDiscarded > 0) {
      showToast(`⚠️ 고속 리스크! 🦠${virusDiscarded} 폐기, 🪨탱커 ${tankDiscarded}도 폐기됨!`, 'danger');
    } else if (virusDiscarded > 0) {
      showToast(`🛡️ 고속(⚡2) 회전으로 바이러스 ${virusDiscarded}개 폐기 성공!`, 'sky');
    }
  }

  function handleSampleExtracted(sample, meta) {
    const mode = meta.rpmMode || 'low';
    if (sample.kind === 'unit') {
      const tpl = CQ.DATA.UNITS[sample.unitId];
      let count = tpl.spawnCount || 1;
      let mult = mode === 'high' ? 1.12 : 1.0;

      if (meta.isInner) {
        mult += state.farmId === 'chicken' ? 0.25 : 0.15;
        if (state.farmId === 'chicken' && meta.innerCount >= 1) {
          count += 1;
        }
      }

      if (meta.isInner && state.modules.has('inner_clone')) {
        count *= 2;
      }

      for (let i = 0; i < count; i++) {
        summonOrUpgradeUnit(sample.unitId, mult, meta.isInner, mode);
      }

      if (state.farmId === 'cow' && sample.unitId === 'cow_holstein') {
        centrifuge.triggerColostrumAura();
        CQ.Audio.playColostrum();
        state.colostrumStacks += 1;
        state.allies.forEach((a) => {
          if (!a.alive) return;
          const heal = Math.round(a.maxHp * 0.35);
          a.hp = Math.min(a.maxHp, a.hp + heal);
          battle.spawnFloatText(state, a.x, a.y, `🥛초유 +${heal}`, '#fef08a', 11);
          battle.say(a, 'colostrum', undefined, 2.7);
        });
        showToast('🥛 젖소 초유 발동! 전 아군 회복 + 전투 보호막 부여!', 'gold');
      }
    } else if (sample.kind === 'bomb') {
      const dmg = meta.isInner ? 82 : 56;
      const label = meta.isInner ? '💥초경량폭탄' : '🔥소독폭탄';
      battle.applyPrepAoeDamage(state, dmg, label, '#f97316', true);
      showToast(`${label} 투하! 적 전체 -${dmg} 광역 피해!`, 'gold');
    } else if (sample.kind === 'virus') {
      // 저속 안전 필터: 저속에서 나온 바이러스는 약화 체력(0.75×), 고속 변이균은 강력(1.05×)!
      const farm = CQ.DATA.FARMS[state.farmId];
      const dId = farm.diseases[Math.floor(Math.random() * farm.diseases.length)];
      const tpl = CQ.DATA.DISEASES[dId];
      const scale = (1 + (state.wave - 1) * 0.16) * (farm.enemyScale || 1.0) * (mode === 'low' ? 0.75 : 1.05);
      const maxHp = Math.round(tpl.hp * scale);
      const extraEnemy = {
        uid: 'ev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        diseaseId: dId,
        name: tpl.name,
        shortName: tpl.shortName + '+',
        isBoss: false,
        maxHp,
        hp: maxHp,
        atk: Math.round(tpl.atk * (1 + (state.wave - 1) * 0.1)),
        def: tpl.def,
        atkSpeed: tpl.atkSpeed,
        range: tpl.range,
        moveSpeed: tpl.moveSpeed,
        effect: tpl.effect,
        radius: tpl.radius,
        color: tpl.color,
        darkColor: tpl.darkColor,
        x: renderer.width - 36,
        y: renderer.height * 0.5,
        cooldown: 0.4,
        hitFlash: 0.9,
        squash: 0.7,
        squashDir: 1,
        animPhase: Math.random() * Math.PI * 2,
        slowTimer: 0,
        vulnTimer: 0,
        stunTimer: 0,
        alive: true
      };
      state.enemies.push(extraEnemy);
      battle.layoutPrepEntities(state);
      battle.spawnParticles(state, extraEnemy.x, extraEnemy.y, '#ef4444', 14, 70, 3.5);
      battle.spawnFloatText(state, extraEnemy.x, extraEnemy.y, '🦠적 증원!', '#fca5a5', 12);

      const livingAllies = state.allies.filter((a) => a.alive);
      if (livingAllies.length > 0) {
        const victim = livingAllies[Math.floor(Math.random() * livingAllies.length)];
        victim.hp = Math.max(15, victim.hp - 15);
        victim.hitFlash = 0.8;
        battle.say(victim, 'poison', '콜록! 바이러스 유출!!', 2.8);
      }
      showToast('🦠 바이러스 유출! 적 증원 + 아군 오염!', 'danger');
    }

    updateHUD();
  }

  // ==================== 웨이브 클리어 & 생존 일차 축사 적응 성장! ====================
  function handleWaveCleared() {
    const survivors = state.allies.filter((a) => a.alive);
    const growthLogs = [];

    survivors.forEach((a) => {
      // ★ 매일 생존 성장 (+12% HP, +10% 공, +1 방, 50% 회복) + 3일차/5일차 각성!
      const g = CQ.DATA.applySurvivalDayGrowth(a);
      a.shield = 0;
      a.slowTimer = 0;
      a.armorBreakTimer = 0;
      a.poisonTimer = 0;
      a.confuseTimer = 0;
      a.vaccineTimer = 0;
      a.squash = 0.75;

      if (a.daysSurvived === 5) {
        battle.say(a, 'awaken5', undefined, 3.0);
        battle.spawnParticles(state, a.x, a.y, '#facc15', 18, 90, 3.8);
      } else if (a.daysSurvived === 3) {
        battle.say(a, 'awaken3', undefined, 3.0);
        battle.spawnParticles(state, a.x, a.y, '#34d399', 16, 85, 3.5);
      } else {
        battle.say(a, 'survive', undefined, 2.6);
      }
      growthLogs.push({ ally: a, ...g });
    });

    state.allies = survivors;
    snapshotRunVeterans();

    const wasBossWave = CQ.DATA.isBossWave(state.wave);

    if (state.wave >= CQ.DATA.MAX_WAVES) {
      CQ.Audio.playVictory();
      showToast('🏆 최종 보스 격파! 6웨이브 완벽 방역 성공!', 'legend');
      setTimeout(() => showResultModal(true), 1900);
      return;
    }

    CQ.Audio.playWaveClear();
    const hasMilestone = growthLogs.some((g) => g.milestone);
    showToast(
      hasMilestone
        ? `🌟 생존 가축 각성 달성! 베테랑 능력을 획득했습니다!`
        : (wasBossWave ? `👑 웨이브 ${state.wave} 보스 격파! 유물을 선택하세요!` : `🎉 웨이브 ${state.wave} 방어 성공! 생존 가축 성장!`),
      hasMilestone || wasBossWave ? 'gold' : 'success'
    );

    setTimeout(() => {
      if (wasBossWave) {
        showBossRelicModal(growthLogs);
      } else {
        showNormalWaveClearModal(growthLogs);
      }
    }, 1900);
  }

  function buildSurvivalGrowthHtml(growthLogs) {
    if (!growthLogs || growthLogs.length === 0) {
      return `<div class="text-[11px] text-slate-500">생존 가축 없음 — 다음 웨이브에서 새로 소환하세요!</div>`;
    }
    return growthLogs.map(({ ally, hpGain, atkGain, milestone }) => `
      <div class="flex flex-col bg-white/80 border border-amber-300/70 rounded-lg px-2 py-1">
        <div class="flex items-center justify-between gap-1 text-[10px]">
          <span class="font-black text-amber-950 truncate">${ally.tagCode} ${ally.nickname} <span class="text-emerald-700">(생존 ${ally.daysSurvived}일차)</span></span>
          <span class="font-extrabold text-emerald-700 shrink-0">HP+${hpGain} 공+${atkGain} 방+1</span>
        </div>
        ${milestone ? `<div class="text-[9.5px] font-black text-amber-700 mt-0.5">${milestone}</div>` : ''}
      </div>
    `).join('');
  }

  function showNormalWaveClearModal(growthLogs) {
    const nextWave = state.wave + 1;
    const perWavePower = 2 + (state.modules.has('turbo_motor') ? 1 : 0);
    const nextIsBoss = CQ.DATA.isBossWave(nextWave);

    openModal(`
      <div class="text-center">
        <div class="inline-block px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-black">✅ 웨이브 ${state.wave} 방어 완료!</div>
        <h2 class="font-display text-2xl text-slate-900 mt-1">생존 가축 축사 적응 성장!</h2>
        <p class="text-[10.5px] text-slate-600 font-semibold mt-0.5">하루 버틸 때마다 영구 성장! (3일 베테랑 · 5일 전설 각성)</p>
      </div>

      <div class="mt-2.5 bg-amber-50 border border-amber-200 rounded-xl p-2">
        <div class="text-[10px] font-extrabold text-amber-900 mb-1.5">🏅 생존 베네핏 적용 (체력 50% 회복)</div>
        <div class="flex flex-col gap-1 max-h-36 overflow-y-auto thin-scroll">${buildSurvivalGrowthHtml(growthLogs)}</div>
      </div>

      <div class="mt-2.5 p-2 rounded-xl ${nextIsBoss ? 'bg-rose-50 border border-rose-300 text-rose-900' : 'bg-sky-50 border border-sky-200 text-sky-900'} text-[11px] font-bold">
        ${nextIsBoss
          ? `👑 다음은 <strong>웨이브 ${nextWave} 중간 보스전!</strong> 처치 시 코어 유물 3택 1 획득!`
          : `⚡ 다음 웨이브 방역 전력 +${perWavePower} 충전! 저속(⚡1) vs 고속(⚡2·특급 55%)을 고민하세요.`}
      </div>

      <button id="btn-next-wave" type="button" class="btn-chunky mt-3 w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 border-2 border-amber-600 font-display text-lg">웨이브 ${nextWave} 준비로 ▶</button>
    `);

    $('btn-next-wave').addEventListener('click', () => {
      CQ.Audio.playClick();
      closeModal();
      state.wave += 1;
      enterPrepPhase();
    });
  }

  function showBossRelicModal(growthLogs) {
    const unowned = CQ.DATA.MODULES.filter((m) => !state.modules.has(m.id));
    const pool = [...unowned];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const choices = pool.slice(0, 3);

    const cardsHtml = choices.map((m) => `
      <button type="button" data-module="${m.id}" class="module-pick-btn btn-chunky w-full text-left rounded-2xl p-2.5 bg-gradient-to-r ${m.color} text-white border-2 border-white/30 hover:brightness-110 transition">
        <div class="flex items-start gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-black/25 flex items-center justify-center text-2xl shrink-0">${m.icon}</div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="font-display text-base leading-none">${m.name}</span>
              <span class="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-white/20">${m.tag}</span>
            </div>
            <p class="text-[10.5px] text-white/90 mt-1 leading-snug">${m.desc}</p>
          </div>
        </div>
      </button>
    `).join('');

    openModal(`
      <div class="text-center">
        <div class="inline-block px-3 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-400 text-[11px] font-black">👑 웨이브 ${state.wave} 보스 처치 유물!</div>
        <h2 class="font-display text-2xl text-slate-900 mt-1">코어 유물 선택 (3택 1)</h2>
      </div>

      <div class="mt-2 bg-amber-50 border border-amber-200 rounded-xl p-2">
        <div class="text-[10px] font-extrabold text-amber-900 mb-1">🏅 생존 가축 성장 완료</div>
        <div class="flex flex-col gap-1 max-h-24 overflow-y-auto thin-scroll">${buildSurvivalGrowthHtml(growthLogs)}</div>
      </div>

      <div class="mt-2.5 flex flex-col gap-2">${cardsHtml}</div>
    `);

    dom.modalBox.querySelectorAll('.module-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modId = btn.dataset.module;
        const mod = CQ.DATA.MODULES.find((m) => m.id === modId);
        CQ.Audio.playPlace();
        state.modules.add(modId);
        closeModal();
        state.wave += 1;
        enterPrepPhase();
        if (mod) showToast(`👑 유물 [${mod.icon} ${mod.name}] 장착!`, 'gold');
      });
    });
  }

  // ==================== 런 종료 & 🏆 우량종축 명예의 전당 등재 (1마리 선택 + 2마리 초과 시 은퇴 교체) ====================
  function showResultModal(isVictory) {
    const farm = CQ.DATA.FARMS[state.farmId];
    const living = state.allies.filter((a) => a.alive);
    // 승리 시 생존 가축 전체, 패배 시에도 웨이브 2 이상 진행했으면 마지막 스냅샷 베테랑 후보 제공!
    const candidates = living.length > 0
      ? living
      : (state.wave >= 2 ? state.runVeteranSnapshots : []);
    // 생존 일차 -> 등급 -> 최대체력 순 정렬
    const sortedCandidates = [...candidates].sort((a, b) => (b.daysSurvived - a.daysSurvived) || (b.maxHp - a.maxHp));
    let selectedUid = sortedCandidates[0] ? sortedCandidates[0].uid : null;
    const recordsMap = {};

    const candidatesHtml = sortedCandidates.length > 0
      ? sortedCandidates.map((a, idx) => {
          const rec = CQ.Storage.toHallRecord(a, { farmId: state.farmId, wave: state.wave, isVictory });
          recordsMap[a.uid] = rec;
          const rInfo = CQ.DATA.RARITIES[a.rarity || 'common'];
          const geneLabels = (a.genes || []).map((gId) => CQ.DATA.GENES[gId] ? `${CQ.DATA.GENES[gId].icon}${CQ.DATA.GENES[gId].name}` : '').filter(Boolean).join(' · ');
          const activeClass = idx === 0 ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400' : 'border-slate-200 bg-white';
          return `
            <button type="button" data-cand-uid="${a.uid}" class="hof-cand-btn w-full text-left rounded-xl border-2 p-2 flex items-center gap-2 transition ${activeClass}">
              <canvas data-portrait-id="${a.uid}" data-size="48" class="shrink-0"></canvas>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1 flex-wrap">
                  <span class="ear-tag-badge px-1.5 py-0.5 text-[9.5px] font-black">${a.tagCode} ${a.nickname}</span>
                  <span class="text-[8.5px] font-black px-1.5 py-0.5 rounded-full border ${rInfo.pillClass}">${rInfo.badge}</span>
                  <span class="text-[9px] font-black text-emerald-700">생존 ${a.daysSurvived}일차</span>
                </div>
                <div class="text-[9.5px] text-indigo-700 font-bold truncate mt-0.5">${a.accessoryLabel} · ${a.patternLabel}</div>
                <div class="text-[9px] text-slate-600 font-semibold truncate">HP ${Math.round(a.maxHp)} · 공 ${Math.round(a.atk)} · 방 ${a.def} ${geneLabels ? '| ' + geneLabels : ''}</div>
              </div>
            </button>
          `;
        }).join('')
      : `<div class="text-xs text-slate-500 text-center py-2">등재 가능한 가축이 없습니다. (2웨이브 이상 진행 시 등재 가능)</div>`;

    openModal(`
      <div class="text-center">
        <div class="text-3xl mb-0.5">${isVictory ? '🏆' : '🚨'}</div>
        <h2 class="font-display text-2xl ${isVictory ? 'text-emerald-700' : 'text-rose-700'}">
          ${isVictory ? '6웨이브 완벽 방역 성공!' : '축사 방어선 돌파…'}
        </h2>
        <p class="text-[11px] text-slate-600 font-semibold mt-0.5">
          ${farm.emoji} ${farm.name} · 도달 ${state.wave}/${CQ.DATA.MAX_WAVES} · 박멸 ${state.totalKills}마리
        </p>
      </div>

      ${sortedCandidates.length > 0 ? `
        <div class="mt-2.5 p-2.5 rounded-2xl bg-amber-50/90 border-2 border-amber-400">
          <div class="text-[11px] font-black text-amber-950 flex items-center justify-between mb-1.5">
            <span>🧬 우량종축 명예의 전당 등재 (1마리 선택)</span>
            <span class="text-[9px] text-amber-700">다음 판 후손 계승!</span>
          </div>
          <div class="flex flex-col gap-1.5 max-h-40 overflow-y-auto thin-scroll">${candidatesHtml}</div>
          <button id="btn-nominate-hof" type="button" class="btn-chunky mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 border-2 border-amber-700 font-display text-base">🏆 선택한 가축을 우량종축으로 등재!</button>
        </div>
      ` : ''}

      <div class="mt-2.5 p-2 rounded-xl bg-blue-50 border border-blue-200 text-[10px] text-blue-900 font-bold text-center">
        🩺 가축위생방역지원본부 · 의심축 발견 시 즉시 신고 <strong>1588-4060</strong>
      </div>

      <div class="mt-3 grid grid-cols-2 gap-2">
        <button id="modal-retry-btn" type="button" class="btn-chunky py-2.5 rounded-xl bg-amber-400 text-slate-950 font-display text-base border-2 border-amber-600">같은 농가 재도전</button>
        <button id="modal-home-btn" type="button" class="btn-chunky py-2.5 rounded-xl bg-slate-800 text-white font-display text-base border-2 border-slate-600">농가 선택으로</button>
      </div>
    `);

    hydrateModalPortraits(recordsMap);

    // 후보 선택 토글
    dom.modalBox.querySelectorAll('.hof-cand-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        CQ.Audio.playClick();
        selectedUid = btn.dataset.candUid;
        dom.modalBox.querySelectorAll('.hof-cand-btn').forEach((b) => {
          if (b.dataset.candUid === selectedUid) {
            b.classList.add('border-amber-500', 'bg-amber-50', 'ring-2', 'ring-amber-400');
            b.classList.remove('border-slate-200', 'bg-white');
          } else {
            b.classList.remove('border-amber-500', 'bg-amber-50', 'ring-2', 'ring-amber-400');
            b.classList.add('border-slate-200', 'bg-white');
          }
        });
      });
    });

    const nomBtn = $('btn-nominate-hof');
    if (nomBtn) {
      nomBtn.addEventListener('click', () => {
        const chosen = sortedCandidates.find((a) => a.uid === selectedUid);
        if (!chosen) return;
        const newRec = CQ.Storage.toHallRecord(chosen, { farmId: state.farmId, wave: state.wave, isVictory });
        const hall = CQ.Storage.getFarmHall(state.farmId);

        if (hall.active.length < CQ.Storage.MAX_ACTIVE_PER_FARM) {
          CQ.Storage.registerChampion(state.farmId, newRec);
          CQ.Audio.playVictory();
          refreshStartScreenHallUI();
          showToast(`🏆 ${newRec.tagCode} ${newRec.nickname} 우량종축 명예의 전당 등재 완료!`, 'legend');
          showHallOfFameModal(state.farmId, true);
        } else {
          // 2마리 초과 -> 기존 현역 2마리 중 1마리를 '은퇴(과거의 영광)'로 보내는 선택 모달!
          showRetireSwapModal(state.farmId, newRec, hall.active);
        }
      });
    }

    $('modal-retry-btn').addEventListener('click', () => startNewRun(state.farmId));
    $('modal-home-btn').addEventListener('click', goHome);
  }

  // 2마리 초과 시 기존 현역 종축 1마리 은퇴 선택 모달
  function showRetireSwapModal(farmId, newRec, currentActive) {
    CQ.Audio.playClick();
    const map = { newRec };
    currentActive.forEach((r, idx) => { map['old_' + idx] = r; });

    const oldCards = currentActive.map((r, idx) => {
      const rInfo = CQ.DATA.RARITIES[r.rarity || 'common'];
      const genes = (r.genes || []).map((gId) => CQ.DATA.GENES[gId] ? `${CQ.DATA.GENES[gId].icon}${CQ.DATA.GENES[gId].name}` : '').filter(Boolean).join(' · ');
      return `
        <button type="button" data-retire-idx="${idx}" class="retire-pick-btn btn-chunky w-full text-left rounded-2xl border-2 border-amber-400 bg-white p-2.5 flex items-center gap-2.5 hover:bg-amber-50">
          <canvas data-portrait-id="old_${idx}" data-size="52" class="shrink-0"></canvas>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1 flex-wrap">
              <span class="ear-tag-badge px-1.5 py-0.5 text-[9.5px] font-black">${r.tagCode} ${r.nickname}</span>
              <span class="text-[8.5px] font-black px-1.5 py-0.5 rounded-full border ${rInfo.pillClass}">${rInfo.badge}</span>
            </div>
            <div class="text-[9.5px] text-slate-600 font-bold mt-0.5">생존 ${r.daysSurvived}일차 · HP ${r.finalMaxHp} · 공 ${r.finalAtk}</div>
            <div class="text-[9px] text-purple-700 font-bold truncate">${genes || '기본 형질'}</div>
            <div class="text-[9.5px] font-black text-rose-600 mt-0.5">📜 이 종축을 '과거의 영광'으로 은퇴시키고 교체 ▶</div>
          </div>
        </button>
      `;
    }).join('');

    openModal(`
      <div class="text-center">
        <div class="text-2xl">📜</div>
        <h3 class="font-display text-xl text-slate-900">현역 우량종축은 최대 2마리입니다</h3>
        <p class="text-[11px] text-slate-600 mt-0.5">은퇴할 종축 1마리를 선택하세요. 은퇴한 종축은 <strong>'과거의 영광'</strong> 아카이브에 외형과 함께 영구 보관됩니다!</p>
      </div>

      <div class="mt-2.5 p-2 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center gap-2">
        <canvas data-portrait-id="newRec" data-size="44" class="shrink-0"></canvas>
        <div class="text-[10.5px] font-bold text-emerald-950 min-w-0">
          <div>신규 등재: <strong>${newRec.tagCode} ${newRec.nickname}</strong></div>
          <div class="text-[9.5px] text-emerald-700 truncate">${newRec.accessoryLabel} · 생존 ${newRec.daysSurvived}일차</div>
        </div>
      </div>

      <div class="mt-2.5 flex flex-col gap-2">${oldCards}</div>

      <button id="retire-cancel-btn" type="button" class="btn-chunky mt-3 w-full py-2 rounded-xl bg-slate-200 text-slate-800 font-display text-sm">취소하고 돌아가기</button>
    `);

    hydrateModalPortraits(map);

    dom.modalBox.querySelectorAll('.retire-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.retireIdx, 10);
        const res = CQ.Storage.registerChampion(farmId, newRec, idx);
        CQ.Audio.playVictory();
        refreshStartScreenHallUI();
        if (res.retiredRecord) {
          showToast(`📜 ${res.retiredRecord.nickname} 명예 은퇴 → 🏆 ${newRec.nickname} 등재!`, 'legend');
        }
        showHallOfFameModal(farmId, true);
      });
    });

    $('retire-cancel-btn').addEventListener('click', () => goHome());
  }

  // ==================== 🏆 우량종축 명예의 전당 & 📜 과거의 영광 아카이브 모달 ====================
  function showHallOfFameModal(initialFarmId, returnHomeOnClose) {
    CQ.Audio.playClick();
    const activeFarm = initialFarmId || state.farmId || 'cow';
    const hall = CQ.Storage.getFarmHall(activeFarm);
    const farm = CQ.DATA.FARMS[activeFarm];
    const portraitMap = {};

    const tabsHtml = ['cow', 'pig', 'chicken'].map((fid) => {
      const f = CQ.DATA.FARMS[fid];
      const h = CQ.Storage.getFarmHall(fid);
      const isCur = fid === activeFarm;
      return `
        <button type="button" data-hof-tab="${fid}" class="hof-tab-btn flex-1 py-1.5 rounded-xl text-xs font-black border-2 transition ${isCur ? 'bg-slate-900 text-amber-300 border-amber-400' : 'bg-white text-slate-600 border-slate-300'}">
          ${f.emoji} ${f.name.split(' ')[0]} (${h.active.length}/2)
        </button>
      `;
    }).join('');

    const activeHtml = hall.active.length > 0
      ? hall.active.map((r, i) => {
          const pid = 'act_' + i;
          portraitMap[pid] = r;
          const rInfo = CQ.DATA.RARITIES[r.rarity || 'common'];
          const geneChips = (r.genes || []).map((gId) => {
            const g = CQ.DATA.GENES[gId];
            return g ? `<span class="text-[8.5px] font-black px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300">${g.icon}${g.name}</span>` : '';
          }).join('');
          return `
            <div class="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-white p-2.5 flex items-center gap-2.5 shadow-sm">
              <canvas data-portrait-id="${pid}" data-size="56" class="shrink-0"></canvas>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1 flex-wrap">
                  <span class="ear-tag-badge px-1.5 py-0.5 text-[9.5px] font-black">${r.tagCode} ${r.nickname}</span>
                  <span class="text-[8.5px] font-black px-1.5 py-0.5 rounded-full border ${rInfo.pillClass}">${rInfo.badge}</span>
                  <span class="text-[9px] font-black text-emerald-700">${r.daysSurvived}일 생존</span>
                </div>
                <div class="text-[9.5px] font-bold text-indigo-700 mt-0.5">${r.accessoryLabel} · ${r.patternLabel} (${r.generation || 1}세)</div>
                <div class="text-[9px] text-slate-600 font-bold">HP ${r.finalMaxHp} · 공 ${r.finalAtk} · 방 ${r.finalDef} | ${r.lineageText || '초대 종축'}</div>
                <div class="mt-1 flex flex-wrap gap-1">${geneChips || '<span class="text-[8.5px] text-slate-400">기본 유전</span>'}</div>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/40 p-4 text-center text-xs text-slate-500 font-semibold">아직 등재된 현역 우량종축이 없습니다.<br/>웨이브를 돌파해 애착 가축을 등재해 보세요!</div>`;

    const breedingPreview = hall.active.length === 2
      ? `<div class="mt-2 p-2 rounded-xl bg-purple-50 border border-purple-300 text-[10px] font-bold text-purple-900">🧬 <strong>교배 우성 계승 활성!</strong> 다음 ${farm.name} 플레이에서 <strong>${hall.active[0].nickname} × ${hall.active[1].nickname}</strong>의 우성 유전자와 외형을 물려받은 후손들이 등장합니다!</div>`
      : (hall.active.length === 1
        ? `<div class="mt-2 p-2 rounded-xl bg-purple-50 border border-purple-300 text-[10px] font-bold text-purple-900">🧬 <strong>직계 후손 계승 활성!</strong> 다음 ${farm.name} 플레이에서 <strong>${hall.active[0].nickname}</strong>의 후손들이 등장합니다! (1마리 더 등재하면 교배 조합 가능)</div>`
        : '');

    const retiredHtml = hall.retired.length > 0
      ? hall.retired.map((r, i) => {
          const pid = 'ret_' + i;
          portraitMap[pid] = r;
          const rInfo = CQ.DATA.RARITIES[r.rarity || 'common'];
          const geneText = (r.genes || []).map((gId) => CQ.DATA.GENES[gId] ? `${CQ.DATA.GENES[gId].icon}${CQ.DATA.GENES[gId].name}` : '').filter(Boolean).join(' · ');
          return `
            <div class="rounded-xl border border-slate-300 bg-slate-100/90 p-2 flex items-center gap-2 opacity-95">
              <canvas data-portrait-id="${pid}" data-size="46" class="shrink-0"></canvas>
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10.5px] font-black text-slate-800 truncate">${r.tagCode} ${r.nickname} <span class="text-[9px] font-bold text-amber-700">${rInfo.badge}</span></span>
                  <span class="text-[8.5px] font-bold text-slate-500 shrink-0">${r.retiredAt || r.recordedAt}</span>
                </div>
                <div class="text-[9px] font-bold text-indigo-700 truncate">${r.accessoryLabel} · ${r.patternLabel} · 생존 ${r.daysSurvived}일차</div>
                <div class="text-[8.5px] text-slate-600 font-semibold truncate">HP ${r.finalMaxHp} · 공 ${r.finalAtk} ${geneText ? '| ' + geneText : ''}</div>
              </div>
            </div>
          `;
        }).join('')
      : `<div class="text-[10.5px] text-slate-400 text-center py-2.5 bg-slate-50 rounded-xl border border-slate-200">아직 은퇴한 종축이 없습니다. 2마리 초과 등재 시 이곳에 과거의 영광으로 보관됩니다.</div>`;

    openModal(`
      <div class="flex items-center justify-between mb-2">
        <h2 class="font-display text-xl text-amber-950">🏆 우량종축 명예의 전당</h2>
        <button id="hof-close-x" type="button" class="w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-black text-xs">✕</button>
      </div>

      <div class="flex gap-1.5 mb-2.5">${tabsHtml}</div>

      <div class="text-[11px] font-black text-amber-900 mb-1.5">👑 현역 우량종축 (${hall.active.length}/2 · 교배 계승 활성)</div>
      <div class="flex flex-col gap-2">${activeHtml}</div>
      ${breedingPreview}

      <div class="mt-3 pt-2.5 border-t border-slate-200">
        <div class="text-[11px] font-black text-slate-700 mb-1.5 flex items-center justify-between">
          <span>📜 은퇴한 역대 종축 · 과거의 영광 (${hall.retired.length})</span>
          <span class="text-[9px] font-semibold text-slate-400">영구 보관 · 열람 전용</span>
        </div>
        <div class="flex flex-col gap-1.5 max-h-40 overflow-y-auto thin-scroll">${retiredHtml}</div>
      </div>

      <button id="hof-close-btn" type="button" class="btn-chunky mt-3 w-full py-2.5 rounded-xl bg-slate-900 text-white font-display text-base">
        ${returnHomeOnClose ? '농가 선택 화면으로' : '닫기'}
      </button>
    `);

    hydrateModalPortraits(portraitMap);

    dom.modalBox.querySelectorAll('.hof-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        showHallOfFameModal(btn.dataset.hofTab, returnHomeOnClose);
      });
    });

    const handleClose = () => {
      if (returnHomeOnClose) goHome();
      else closeModal();
    };
    $('hof-close-x').addEventListener('click', handleClose);
    $('hof-close-btn').addEventListener('click', handleClose);
  }

  function showDiseaseInfoModal() {
    CQ.Audio.playClick();
    const farm = CQ.DATA.FARMS[state.farmId];
    const list = [...farm.diseases, farm.midBossDisease, farm.bossDisease].map((id) => CQ.DATA.DISEASES[id]);
    const rows = list.map((d) => `
      <div class="flex items-center gap-2.5 p-2 rounded-xl bg-rose-50/80 border border-rose-200">
        <div class="w-8 h-8 rounded-full shrink-0 border-2 border-slate-900 flex items-center justify-center text-sm" style="background:${d.color}">🦠</div>
        <div class="min-w-0">
          <div class="text-xs font-black text-slate-900">${d.name}</div>
          <div class="text-[10.5px] font-semibold text-rose-700">${d.effectLabel}</div>
        </div>
      </div>
    `).join('');

    openModal(`
      <div class="flex items-center justify-between mb-2">
        <h3 class="font-display text-xl text-rose-800">🚨 ${farm.name} 방역 브리핑</h3>
        <button id="modal-close-x" type="button" class="w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-black text-xs">✕</button>
      </div>
      <div class="p-2 rounded-xl bg-amber-50 border border-amber-300 text-[10.5px] text-amber-950 font-bold mb-2">
        ✨ 농가 특성 (${farm.traitTitle}): ${farm.traitDesc}
      </div>
      <div class="p-2 rounded-xl bg-blue-50 border border-blue-200 text-[10.5px] text-blue-900 font-bold mb-2">
        🩺 가축위생방역지원본부: 의심 증상 발견 시 즉시 신고(1588-4060) &amp; 출입 통제!
      </div>
      <div class="flex flex-col gap-1.5">${rows}</div>
      <button id="modal-ok-btn" type="button" class="btn-chunky mt-3 w-full py-2.5 rounded-xl bg-slate-900 text-white font-display text-base">확인</button>
    `);

    $('modal-close-x').addEventListener('click', closeModal);
    $('modal-ok-btn').addEventListener('click', closeModal);
  }

  function showResetModal() {
    CQ.Audio.playClick();
    openModal(`
      <div class="text-center">
        <div class="text-3xl mb-1">🔄</div>
        <h3 class="font-display text-xl text-slate-900">농가 선택 화면으로 돌아갈까요?</h3>
        <p class="text-xs text-slate-500 mt-1">진행 중인 웨이브는 초기화되지만, 명예의 전당 기록은 영구 보관됩니다.</p>
      </div>
      <div class="mt-4 grid grid-cols-2 gap-2">
        <button id="reset-cancel" type="button" class="btn-chunky py-2.5 rounded-xl bg-slate-200 text-slate-800 font-display text-base">계속 플레이</button>
        <button id="reset-confirm" type="button" class="btn-chunky py-2.5 rounded-xl bg-rose-600 text-white font-display text-base">초기화하기</button>
      </div>
    `);

    $('reset-cancel').addEventListener('click', closeModal);
    $('reset-confirm').addEventListener('click', goHome);
  }

  function goHome() {
    CQ.Audio.playClick();
    closeModal();
    centrifuge.clearTimers();
    state.screen = 'start';
    state.phase = 'prep';
    dom.gameScreen.classList.add('hidden');
    dom.startScreen.classList.remove('hidden');
    refreshStartScreenHallUI();
  }

  // ==================== 포인터 입력 ====================
  function getCanvasCoords(canvas, evt) {
    const rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  function swapOrMoveUnit(fromSlot, toSlot) {
    const maxSlot = renderer.gridRows * renderer.gridCols - 1;
    if (fromSlot === toSlot || toSlot < 0 || toSlot > maxSlot) return;
    const moving = state.allies.find((a) => a.alive && a.slotIndex === fromSlot);
    if (!moving) return;
    const other = state.allies.find((a) => a.alive && a.slotIndex === toSlot);

    moving.slotIndex = toSlot;
    const targetPos = renderer.getSlotCenter(toSlot);
    moving.x = targetPos.x;
    moving.y = targetPos.y;
    moving.squash = 0.65;

    if (other) {
      other.slotIndex = fromSlot;
      const prevPos = renderer.getSlotCenter(fromSlot);
      other.x = prevPos.x;
      other.y = prevPos.y;
      other.squash = 0.55;
      CQ.Audio.playSwap();
    } else {
      CQ.Audio.playPlace();
    }
    battle.spawnParticles(state, moving.x, moving.y, '#facc15', 7, 45, 2.6);
  }

  function bindBattleCanvasInput() {
    const canvas = dom.battleCanvas;

    canvas.addEventListener('pointerdown', (e) => {
      CQ.Audio.init();
      const pt = getCanvasCoords(canvas, e);
      state.pointerPos = pt;

      if (state.phase === 'battle') {
        if (!state.interventionUsed && state.armedIntervention) {
          const type = state.armedIntervention;
          const ok = battle.triggerIntervention(state, type, pt.x, pt.y);
          if (ok) {
            state.interventionUsed = true;
            state.armedIntervention = null;
            const info = CQ.DATA.INTERVENTIONS[type];
            dom.interventionUsedText.textContent = `✅ 방역본부 방역사 [${info.icon} ${info.name}] 출동 완료!`;
            dom.interventionUsedTip.textContent = CQ.DATA.OFFICER_LINES[type] || '의심축 발견 시 1588-4060 신고!';
            updateInterventionUI();
          }
        }
        return;
      }

      if (state.phase !== 'prep') return;

      const slot = renderer.hitTestSlot(pt.x, pt.y);
      const occupant = slot !== -1 ? state.allies.find((a) => a.alive && a.slotIndex === slot) : null;

      state.dragState = {
        pointerId: e.pointerId,
        downX: pt.x,
        downY: pt.y,
        x: pt.x,
        y: pt.y,
        startSlot: slot,
        hoverSlot: slot,
        unit: occupant || null,
        active: false
      };

      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const pt = getCanvasCoords(canvas, e);
      state.pointerPos = pt;
      if (state.phase !== 'prep') return;
      const ds = state.dragState;
      if (ds.pointerId !== e.pointerId || !ds.unit) return;

      ds.x = pt.x;
      ds.y = pt.y;
      const moved = Math.hypot(pt.x - ds.downX, pt.y - ds.downY);
      if (!ds.active && moved > 8) {
        ds.active = true;
        hideUnitTooltip();
        hideSampleInspector();
        CQ.Audio.playClick();
      }
      if (ds.active) ds.hoverSlot = renderer.hitTestSlot(pt.x, pt.y);
    });

    const finishPointer = (e) => {
      const ds = state.dragState;
      if (state.phase !== 'prep' || ds.pointerId !== e.pointerId) return;

      const pt = getCanvasCoords(canvas, e);
      const endSlot = renderer.hitTestSlot(pt.x, pt.y);

      if (ds.active && ds.unit) {
        if (endSlot !== -1 && endSlot !== ds.startSlot) {
          swapOrMoveUnit(ds.startSlot, endSlot);
          state.selectedSlot = endSlot;
          showUnitTooltip(ds.unit);
        } else {
          const pos = renderer.getSlotCenter(ds.startSlot);
          ds.unit.x = pos.x;
          ds.unit.y = pos.y;
        }
      } else {
        if (endSlot !== -1) {
          if (state.selectedSlot !== null && state.selectedSlot !== endSlot) {
            const selectedUnit = state.allies.find((a) => a.alive && a.slotIndex === state.selectedSlot);
            if (selectedUnit) {
              swapOrMoveUnit(state.selectedSlot, endSlot);
              state.selectedSlot = null;
              hideUnitTooltip();
            } else {
              state.selectedSlot = endSlot;
              const u = state.allies.find((a) => a.alive && a.slotIndex === endSlot);
              if (u) {
                CQ.Audio.playClick();
                showUnitTooltip(u);
              } else {
                state.selectedSlot = null;
                hideUnitTooltip();
              }
            }
          } else {
            const u = state.allies.find((a) => a.alive && a.slotIndex === endSlot);
            if (u) {
              CQ.Audio.playClick();
              state.selectedSlot = endSlot;
              u.squash = 0.5;
              showUnitTooltip(u);
            } else {
              state.selectedSlot = null;
              hideUnitTooltip();
            }
          }
        } else {
          state.selectedSlot = null;
          hideUnitTooltip();
        }
      }

      ds.pointerId = null;
      ds.active = false;
      ds.unit = null;
      ds.hoverSlot = -1;
    };

    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', finishPointer);
  }

  function bindCentrifugeInput() {
    dom.centrifugeCanvas.addEventListener('pointerdown', (e) => {
      if (state.phase !== 'prep' || centrifuge.state !== 'idle') return;
      CQ.Audio.init();
      const pt = getCanvasCoords(dom.centrifugeCanvas, e);
      const hit = centrifuge.hitTestSample(pt.x, pt.y);
      if (hit) {
        CQ.Audio.playClick();
        centrifuge.selectSample(hit);
      } else {
        centrifuge.selectSample(null);
      }
    });
  }

  function bindUIEvents() {
    document.querySelectorAll('.farm-select-btn').forEach((btn) => {
      btn.addEventListener('click', () => startNewRun(btn.dataset.farm));
    });

    dom.btnStartHof.addEventListener('click', () => showHallOfFameModal('cow', false));
    dom.btnHudHof.addEventListener('click', () => showHallOfFameModal(state.farmId, false));

    const onSoundToggle = () => {
      CQ.Audio.toggle();
      updateSoundButtons();
      showToast(CQ.Audio.enabled ? '🔊 동물 소리·효과음 ON' : '🔇 효과음 OFF', 'dark');
    };
    dom.startSoundBtn.addEventListener('click', onSoundToggle);
    dom.btnSound.addEventListener('click', onSoundToggle);

    dom.btnReset.addEventListener('click', showResetModal);
    dom.btnDiseaseAlert.addEventListener('click', showDiseaseInfoModal);

    dom.ttClose.addEventListener('click', () => {
      state.selectedSlot = null;
      hideUnitTooltip();
    });
    dom.siClose.addEventListener('click', hideSampleInspector);

    dom.btnRpmLow.addEventListener('click', () => {
      if (centrifuge.setRpmMode('low')) {
        dom.centrifugeStatus.textContent = '🐢 저속(⚡1): 안전 · 탱커 유지 (일반~우수 등급)';
        updateHUD();
      }
    });
    dom.btnRpmHigh.addEventListener('click', () => {
      if (centrifuge.setRpmMode('high')) {
        dom.centrifugeStatus.textContent = '⚡ 고속(⚡2): 👑특급 55%! · 🦠폐기 / ⚠️🪨탱커 폐기';
        updateHUD();
      }
    });

    dom.btnSpin.addEventListener('click', () => {
      CQ.Audio.init();
      const cost = getSpinCost();
      if (state.power < cost || centrifuge.state !== 'idle') return;
      state.power -= cost;
      hideUnitTooltip();
      hideSampleInspector();
      state.selectedSlot = null;
      centrifuge.spin();
      updateHUD();
    });

    dom.btnForfeitTrain.addEventListener('click', handleForfeitTrain);
    dom.btnStartBattle.addEventListener('click', enterBattlePhase);

    document.querySelectorAll('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        CQ.Audio.playClick();
        state.battleSpeed = parseFloat(btn.dataset.speed) || 1;
        updateSpeedButtons();
        showToast(`⏩ 전투 속도 ×${state.battleSpeed}`, 'dark');
      });
    });

    dom.btnInterventionSingle.addEventListener('click', () => {
      if (state.phase !== 'battle' || state.interventionUsed) return;
      CQ.Audio.playClick();
      const id = state.assignedIntervention;
      state.armedIntervention = state.armedIntervention === id ? null : id;
      updateInterventionUI();
    });

    if (window.ResizeObserver) {
      const midObs = new ResizeObserver(() => {
        if (state.screen !== 'game') return;
        const pw = renderer.width;
        const ph = renderer.height;
        renderer.resize();
        battle.rescaleOnResize(state, pw, ph, renderer.width, renderer.height);
      });
      midObs.observe(dom.midSection);

      const centObs = new ResizeObserver(() => {
        if (state.screen !== 'game') return;
        centrifuge.resize();
      });
      centObs.observe(dom.centrifugeCanvas.parentElement);
    }

    window.addEventListener('resize', () => {
      if (state.screen !== 'game') return;
      renderer.resize();
      centrifuge.resize();
      if (state.phase === 'prep') battle.layoutPrepEntities(state);
    });
  }

  function loop(ts) {
    const dt = lastFrameTime ? Math.min(0.05, (ts - lastFrameTime) / 1000) : 0.016;
    lastFrameTime = ts;

    if (state.screen === 'game') {
      battle.update(state, dt);
      renderer.render(state);
      if (state.phase === 'prep') {
        centrifuge.update(dt);
        centrifuge.draw();
      }
    }

    requestAnimationFrame(loop);
  }

  function bootstrap() {
    renderer = new CQ.Renderer(dom.battleCanvas);
    centrifuge = new CQ.Centrifuge(dom.centrifugeCanvas);
    battle = new CQ.BattleEngine(renderer);

    centrifuge.onWasteDiscarded = handleWasteDiscarded;
    centrifuge.onSampleExtracted = handleSampleExtracted;
    centrifuge.onSampleInspect = showSampleInspector;
    centrifuge.onStatusChange = (msg) => {
      dom.centrifugeStatus.textContent = msg;
    };
    centrifuge.onSpinComplete = () => {
      if (state.power <= 0 && state.allies.filter((a) => a.alive).length === 0) {
        const starterId = CQ.DATA.FARMS[state.farmId].starterUnits[0];
        summonOrUpgradeUnit(starterId, 1, false, 'starter');
        showToast('🚑 긴급 지원 가축 1마리가 농장에 파견되었습니다!', 'success');
      }
      dom.centrifugeStatus.textContent = state.power > 0
        ? `추출 완료! 남은 전력 ⚡${state.power} (회전 또는 확정 육성)`
        : '전력 소진! ⚔️ 전투 개시를 눌러주세요!';
      updateHUD();
    };

    battle.onFarmDamaged = (enemy, dmg) => {
      updateHUD();
      showToast(`🚨 ${enemy.shortName} 방어선 돌파! (농장 방어력 -${dmg})`, 'danger');
    };
    battle.onEnemyKilled = () => {
      state.totalKills += 1;
    };
    battle.onAutoOfficerSupport = () => {
      showToast('🩺 가축위생방역지원본부 방역사 긴급 자동 지원 출동!', 'lhca');
    };
    battle.onWaveCleared = handleWaveCleared;
    battle.onBattleDefeat = () => {
      CQ.Audio.playDefeat();
      setTimeout(() => showResultModal(false), 1200);
    };

    bindBattleCanvasInput();
    bindCentrifugeInput();
    bindUIEvents();
    updateSoundButtons();
    refreshStartScreenHallUI();
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.CQ);
