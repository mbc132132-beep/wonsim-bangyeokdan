/* 원심방역단 2.0 — 메인 컨트롤러 (7층 스파이어 맵, 직접장전·비대칭·꾹 눌러 가속, 층 분리 공개, 로터 덱빌딩, 시너지, 전당·도감) */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  const MAX_FARM_HP = 5;
  const $ = (id) => document.getElementById(id);

  const dom = {
    startScreen: $('start-screen'),
    mapScreen: $('map-screen'),
    gameScreen: $('game-screen'),
    startSoundBtn: $('start-sound-btn'),
    btnStartRun: $('btn-start-run'),
    btnStartHof: $('btn-start-hof'),
    btnStartCodex: $('btn-start-codex'),
    startHofSub: $('start-hof-sub'),
    startCodexSub: $('start-codex-sub'),
    startLineageBox: $('start-lineage-box'),
    startLineageText: $('start-lineage-text'),
    mapFloorLabel: $('map-floor-label'),
    mapHp: $('map-hp'),
    btnMapDeck: $('btn-map-deck'),
    btnMapReset: $('btn-map-reset'),
    mapSquadSummary: $('map-squad-summary'),
    mapBioBadges: $('map-bio-badges'),
    mapFloorsContainer: $('map-floors-container'),
    hudFloor: $('hud-floor'),
    hudHp: $('hud-hp'),
    hudSynergies: $('hud-synergies'),
    btnHudHof: $('btn-hud-hof'),
    btnSound: $('btn-sound'),
    btnReset: $('btn-reset'),
    midSection: $('mid-section'),
    midStatusPill: $('mid-status-pill'),
    midBuffPill: $('mid-buff-pill'),
    targetingBanner: $('targeting-banner'),
    battleCanvas: $('battle-canvas'),
    centrifugeCanvas: $('centrifuge-canvas'),
    prepPanel: $('prep-panel'),
    battlePanel: $('battle-panel'),
    balancePill: $('balance-pill'),
    pityBadge: $('pity-badge'),
    spinLeftBadge: $('spin-left-badge'),
    holdMeterWrap: $('hold-meter-wrap'),
    holdStressBar: $('hold-stress-bar'),
    tubeTray: $('tube-tray'),
    btnAutoSym: $('btn-auto-sym'),
    btnAutoAsym: $('btn-auto-asym'),
    btnHoldSpin: $('btn-hold-spin'),
    holdBtnTitle: $('hold-btn-title'),
    holdBtnSub: $('hold-btn-sub'),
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
    unitTooltip: $('unit-tooltip'),
    ttEarTag: $('tt-eartag'),
    ttRarity: $('tt-rarity'),
    ttBreed: $('tt-breed'),
    ttDays: $('tt-days'),
    ttSynergy: $('tt-synergy'),
    ttLineage: $('tt-lineage'),
    ttMutantDesc: $('tt-mutant-desc'),
    ttCosmetic: $('tt-cosmetic'),
    ttGenes: $('tt-genes'),
    ttIvHp: $('tt-iv-hp'),
    ttIvAtk: $('tt-iv-atk'),
    ttHp: $('tt-hp'),
    ttAtk: $('tt-atk'),
    ttClose: $('tt-close'),
    toastContainer: $('toast-container'),
    modalOverlay: $('modal-overlay'),
    modalBox: $('modal-box')
  };

  const state = {
    screen: 'start', // 'start' | 'map' | 'game'
    phase: 'prep',   // 'prep' | 'battle'
    floor: 1,
    currentNodeType: 'battle',
    currentNodeTitle: '초동 방역전',
    operationMap: [],
    clearedFloors: new Set(),
    usedEvents: new Set(),
    farmHp: MAX_FARM_HP,
    deck: [],
    relics: new Set(),
    pityGauge: 0,
    spinsLeft: 1,
    usedTags: new Set(),
    allies: [],
    runVeteranSnapshots: [],
    enemies: [],
    projectiles: [],
    particles: [],
    floatTexts: [],
    activeEffects: [],
    lightningArcs: [],
    activeSynergies: { frenzy: 0, colostrum: 0, fortress: 0, swarm: 0 },
    bioFlags: {
      earlyReportNext: false,
      delayedReportNext: false,
      puddleCleared: false,
      extraMosquitoNext: false,
      fmdVaccinePending: false, // 이번 전투 끝나고 다음 전투부터 발효!
      fmdVaccineActive: false
    },
    bioReport: { fmdHits: 0, lumpyHits: 0, mosquitoHits: 0, lastBreachEnemy: null },
    officer: { active: false },
    officerAppearedInRun: false,
    autoSupportTriggered: false,
    totalKills: 0,
    battleSpeed: 1,
    battleIntroTimer: 0,
    battleElapsed: 0,
    initialBattleAllies: 0,
    battleResultSent: false,
    time: 0,
    screenShake: 0,
    selectedSlot: null,
    dragState: { pointerId: null, downX: 0, downY: 0, x: 0, y: 0, startSlot: -1, hoverSlot: -1, unit: null, active: false },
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
  let revealTimers = [];

  function clearRevealTimers() {
    revealTimers.forEach((id) => clearTimeout(id));
    revealTimers = [];
  }

  // ==================== 토스트 & 모달 ====================
  function showToast(text, tone = 'dark') {
    const toneMap = {
      dark: 'bg-slate-900/92 text-white border-slate-600',
      gold: 'bg-amber-100/95 text-amber-950 border-amber-500',
      danger: 'bg-rose-600/95 text-white border-rose-300',
      success: 'bg-emerald-600/95 text-white border-emerald-300',
      sky: 'bg-sky-600/95 text-white border-sky-300',
      lhca: 'bg-blue-700/95 text-white border-blue-300',
      mutant: 'bg-purple-700/95 text-purple-100 border-purple-300'
    };
    const el = document.createElement('div');
    el.className = `toast-item px-3 py-1.5 rounded-full border text-[11px] font-extrabold shadow-lg text-center max-w-full truncate ${toneMap[tone] || toneMap.dark}`;
    el.textContent = text;
    dom.toastContainer.appendChild(el);
    while (dom.toastContainer.children.length > 3) dom.toastContainer.removeChild(dom.toastContainer.firstChild);
    setTimeout(() => {
      el.style.transition = 'opacity 0.35s ease';
      el.style.opacity = '0';
      setTimeout(() => { if (el.parentElement) el.parentElement.removeChild(el); }, 360);
    }, 3000);
  }

  function openModal(html) {
    dom.modalBox.innerHTML = html;
    dom.modalOverlay.classList.remove('hidden');
  }

  function closeModal() {
    clearRevealTimers();
    dom.modalOverlay.classList.add('hidden');
    dom.modalBox.innerHTML = '';
  }

  function hydratePortraits(recordsMap, silhouetteSet) {
    dom.modalBox.querySelectorAll('canvas[data-portrait-id]').forEach((cv) => {
      const id = cv.dataset.portraitId;
      const rec = recordsMap[id];
      if (rec) CQ.Renderer.drawUnitPortrait(cv, rec, !!(silhouetteSet && silhouetteSet.has(id)));
    });
  }

  function switchScreen(name) {
    state.screen = name;
    dom.startScreen.classList.toggle('hidden', name !== 'start');
    dom.mapScreen.classList.toggle('hidden', name !== 'map');
    dom.gameScreen.classList.toggle('hidden', name !== 'game');
  }

  // ==================== 시작 화면 갱신 ====================
  function refreshStartScreen() {
    const hall = CQ.Storage.loadHall();
    const codex = CQ.Storage.loadCodex();
    const foundCount = Object.keys(codex).length;
    const totalCodex = CQ.DATA.CODEX_ENTRIES.length;

    dom.startHofSub.textContent = `현역 ${hall.active.length}/2 · 은퇴 ${hall.retired.length}`;
    dom.startCodexSub.textContent = `발견 ${foundCount} / ${totalCodex}종`;

    if (hall.active.length > 0) {
      const names = hall.active.map((r) => `${r.nickname}(${r.daysSurvived}일)`).join(' × ');
      dom.startLineageText.textContent = `다음 작전에서 ${names}의 우성 유전자와 외형을 물려받은 후손이 출격합니다!`;
      dom.startLineageBox.classList.remove('hidden');
    } else {
      dom.startLineageBox.classList.add('hidden');
    }
  }

  // ==================== 7층 스파이어 방역 작전 지도 ====================
  function openMapScreen() {
    closeModal();
    CQ.Audio.stopHoldMotor();
    switchScreen('map');
    renderOperationMap();
  }

  function renderOperationMap() {
    dom.mapFloorLabel.textContent = `현재 ${state.floor}층 / ${CQ.DATA.MAX_FLOORS}층`;
    dom.mapHp.textContent = `${state.farmHp}/${MAX_FARM_HP}`;
    dom.btnMapDeck.textContent = `🧪 덱 ${state.deck.length}`;

    const living = state.allies.filter((a) => a.alive && !a.isClone);
    const syn = CQ.DATA.computeSynergies(living);
    const activeSynLabels = Object.keys(syn)
      .filter((k) => syn[k] >= 2)
      .map((k) => `${CQ.DATA.SYNERGIES[k].icon}${CQ.DATA.SYNERGIES[k].name}${syn[k]}`);
    dom.mapSquadSummary.textContent = `🐮 아군 ${living.length}/6 ${activeSynLabels.length ? '· ' + activeSynLabels.join(' ') : ''}`;

    const bioTags = [];
    if (state.bioFlags.fmdVaccineActive || state.bioFlags.fmdVaccinePending) bioTags.push('💉백신');
    if (state.bioFlags.puddleCleared) bioTags.push('🧹배수완료');
    if (state.bioFlags.earlyReportNext) bioTags.push('📞조기신고');
    dom.mapBioBadges.innerHTML = bioTags.map((t) => `<span class="px-1.5 py-0.5 rounded-full bg-emerald-900/90 border border-emerald-400/60 text-emerald-200 font-black text-[9px]">${t}</span>`).join('');

    // 7층(보스) -> 1층(입구) 위에서 아래로 표시 (등반 감각!)
    const reversed = [...state.operationMap].reverse();
    dom.mapFloorsContainer.innerHTML = reversed.map((row) => {
      const isCur = row.floor === state.floor;
      const isDone = row.floor < state.floor;
      const typeMeta = {
        battle: { icon: '⚔️', cls: 'from-rose-900/80 to-slate-800 border-rose-400/70' },
        event: { icon: '❓', cls: 'from-indigo-900/80 to-slate-800 border-indigo-400/70' },
        camp: { icon: '🛠️', cls: 'from-emerald-900/80 to-slate-800 border-emerald-400/70' },
        elite: { icon: '💀', cls: 'from-amber-900/85 to-rose-950 border-amber-400' },
        boss: { icon: '👑', cls: 'from-purple-900/90 to-rose-950 border-yellow-400' }
      };

      const nodesHtml = row.nodes.map((node) => {
        const tm = typeMeta[node.type] || typeMeta.battle;
        const stateCls = isCur
          ? `bg-gradient-to-br ${tm.cls} ring-2 ring-yellow-400 shadow-lg cursor-pointer hover:brightness-110`
          : (isDone ? 'bg-slate-800/50 border-slate-700 opacity-50' : 'bg-slate-900/60 border-slate-700/70 opacity-70');
        return `
          <button type="button" data-floor="${row.floor}" data-node-id="${node.id}" ${isCur ? '' : 'disabled'} class="map-node-btn btn-chunky flex-1 rounded-2xl border-2 p-2.5 text-left transition ${stateCls}">
            <div class="flex items-center justify-between gap-1">
              <span class="text-base leading-none">${isDone ? '✅' : tm.icon}</span>
              <span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-black/35 text-amber-200">${row.floor}층</span>
            </div>
            <div class="font-display text-sm text-white mt-1 leading-tight">${node.title}</div>
            <div class="text-[9.5px] text-slate-300 font-semibold mt-0.5 leading-snug">${node.desc}</div>
          </button>
        `;
      }).join('');

      return `
        <div class="flex flex-col gap-1">
          <div class="flex gap-2">${nodesHtml}</div>
        </div>
      `;
    }).join('');

    dom.mapFloorsContainer.querySelectorAll('.map-node-btn:not(:disabled)').forEach((btn) => {
      btn.addEventListener('click', () => {
        const floor = parseInt(btn.dataset.floor, 10);
        const row = state.operationMap.find((r) => r.floor === floor);
        const node = row && row.nodes.find((n) => n.id === btn.dataset.nodeId);
        if (node) enterMapNode(node);
      });
    });

    // 현재 층으로 자연스럽게 스크롤
    requestAnimationFrame(() => {
      const curBtn = dom.mapFloorsContainer.querySelector('.map-node-btn:not(:disabled)');
      if (curBtn) curBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  function enterMapNode(node) {
    CQ.Audio.playClick();
    state.currentNodeType = node.type;
    state.currentNodeTitle = node.title;

    if (node.type === 'event') {
      showBioEventModal();
    } else if (node.type === 'camp') {
      showCampModal();
    } else {
      // battle | elite | boss -> 전투 & 원심분리 화면으로 진입!
      enterPrepPhase();
    }
  }

  // ==================== 방역 돌발 이벤트 모달 (9:1 전략 선택, 신고 무벌칙!) ====================
  function showBioEventModal() {
    const unused = CQ.DATA.EVENTS.filter((ev) => !state.usedEvents.has(ev.id));
    const pool = unused.length > 0 ? unused : CQ.DATA.EVENTS;
    const ev = pool[Math.floor(Math.random() * pool.length)];
    state.usedEvents.add(ev.id);

    const choicesHtml = ev.choices.map((ch, idx) => `
      <button type="button" data-ev-idx="${idx}" class="ev-choice-btn btn-chunky w-full text-left rounded-2xl border-2 border-slate-300 bg-white hover:bg-amber-50 p-3 transition">
        <div class="font-display text-sm text-slate-900">${ch.label}</div>
        <div class="text-[10.5px] font-bold text-slate-600 mt-1 leading-snug">${ch.sub}</div>
      </button>
    `).join('');

    openModal(`
      <div class="text-center">
        <div class="text-4xl mb-1">${ev.icon}</div>
        <div class="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300 text-[10px] font-black">${state.floor}층 방역 돌발 사건</div>
        <h2 class="font-display text-xl text-slate-900 mt-1">${ev.title}</h2>
        <p class="text-xs text-slate-600 font-semibold mt-1 leading-relaxed">${ev.story}</p>
      </div>
      <div class="mt-3.5 flex flex-col gap-2">${choicesHtml}</div>
    `);

    dom.modalBox.querySelectorAll('.ev-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = ev.choices[parseInt(btn.dataset.evIdx, 10)];
        applyEventEffect(ch.effect);
        closeModal();
        state.floor += 1;
        openMapScreen();
      });
    });
  }

  function addTubeToDeck(tubeId) {
    state.deck.push({ uid: 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5), tubeId });
  }

  function removeOneVirusTube() {
    const idx = state.deck.findIndex((t) => CQ.DATA.TUBES[t.tubeId]?.kind === 'virus');
    if (idx !== -1) { state.deck.splice(idx, 1); return true; }
    return false;
  }

  function applyEventEffect(effect) {
    CQ.Audio.playPlace();
    if (effect === 'early_report_yes') {
      state.bioFlags.earlyReportNext = true;
      const cleaned = removeOneVirusTube();
      showToast(`📞 조기 신고 모범! 다음 전투 적 대폭 감소 + 방역사 지원${cleaned ? ' + 오염검체 정제!' : '!'}`, 'lhca');
    } else if (effect === 'early_report_delay') {
      state.bioFlags.delayedReportNext = true;
      addTubeToDeck('tube_frenzy_black');
      showToast('⚠️ [광폭 농축관] 획득! 단, 초동 지연으로 다음 전투 적 폭증!', 'danger');
    } else if (effect === 'clear_puddle') {
      state.bioFlags.puddleCleared = true;
      state.farmHp = Math.min(MAX_FARM_HP, state.farmHp + 1);
      showToast('🧹 물웅덩이 배수 완료! 매개모기 감소 + 농장 방어력 +1!', 'success');
    } else if (effect === 'ignore_puddle') {
      state.bioFlags.extraMosquitoNext = true;
      addTubeToDeck('tube_catalyst');
      showToast('🧪 [농축 촉매제] 획득! 단, 다음 전투 매개모기 떼 출현!', 'danger');
    } else if (effect === 'pre_vaccine') {
      state.bioFlags.fmdVaccineActive = true;
      state.allies.forEach((a) => { if (a.alive) a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.3)); });
      showToast('💉 구제역 선제 백신 접종 완료! 구제역 둔화 면역 + 방어력 +3!', 'success');
    } else if (effect === 'take_colostrum_tube') {
      addTubeToDeck('tube_colostrum_gold');
      showToast('🥛 [초유 정제관]을 로터 덱에 추가했습니다!', 'gold');
    } else if (effect === 'take_frenzy_tube') {
      addTubeToDeck('tube_frenzy_black');
      state.pityGauge = Math.min(100, state.pityGauge + 40);
      showToast('🔥 [광폭 농축관] 추가 + 농축 보정 게이지 +40%!', 'gold');
    } else if (effect === 'train_all_event') {
      state.allies.forEach((a) => {
        if (!a.alive) return;
        a.maxHp = Math.round(a.maxHp * 1.18);
        a.atk = Math.round(a.atk * 1.15);
        a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.45));
      });
      showToast('🛡️ 기존 가축 전원 특식 강화(HP+18%·공+15%) 완료!', 'success');
    } else if (effect === 'lhca_cleanse') {
      removeOneVirusTube();
      state.allies.forEach((a) => { if (a.alive) a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.6)); });
      showToast('🩺 방역사 순회 예찰! 오염 검체 정제 + 전 아군 60% 회복!', 'lhca');
    } else if (effect === 'lhca_bomb') {
      addTubeToDeck('tube_bomb');
      state.farmHp = Math.min(MAX_FARM_HP, state.farmHp + 1);
      showToast('💣 [고압 소독관] 지급 + 농장 방어력 +1 회복!', 'lhca');
    }
  }

  // ==================== 축사 정비소 (캠프파이어) 모달 ====================
  function showCampModal() {
    const hasVirus = state.deck.some((t) => CQ.DATA.TUBES[t.tubeId]?.kind === 'virus');
    openModal(`
      <div class="text-center">
        <div class="text-4xl mb-1">🛠️</div>
        <div class="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black">${state.floor}층 축사 정비소</div>
        <h2 class="font-display text-xl text-slate-900 mt-1">정비 행동 1가지를 선택하세요</h2>
      </div>
      <div class="mt-3.5 flex flex-col gap-2">
        <button id="camp-heal" type="button" class="btn-chunky w-full text-left rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-3">
          <div class="font-display text-sm text-emerald-950">🥩 전 아군 특식 급여 &amp; 휴식</div>
          <div class="text-[10.5px] font-bold text-emerald-800 mt-0.5">전원 체력 70% 회복 + 최대체력 +14% · 공격력 +12% 영구 강화!</div>
        </button>
        <button id="camp-vaccine" type="button" class="btn-chunky w-full text-left rounded-2xl border-2 border-sky-400 bg-sky-50 p-3">
          <div class="font-display text-sm text-sky-950">💉 구제역 예방백신 선제 접종</div>
          <div class="text-[10.5px] font-bold text-sky-800 mt-0.5">다음 전투부터 구제역 둔화 완전 면역 + 방어력 +3 &amp; 농장 방어력 +1!</div>
        </button>
        <button id="camp-purge" type="button" class="btn-chunky w-full text-left rounded-2xl border-2 border-amber-400 bg-amber-50 p-3">
          <div class="font-display text-sm text-amber-950">${hasVirus ? '🧹 오염 검체 영구 제거 + 보정 +35%' : '🧪 로터 정밀 튜닝 (보정 게이지 +50%)'}</div>
          <div class="text-[10.5px] font-bold text-amber-800 mt-0.5">${hasVirus ? '로터 덱의 오염 검체 1개를 깨끗이 제거하고 농축 보정 +35%!' : '다음 원심분리 특급·변이 확정 보정 게이지 +50%!'}</div>
        </button>
      </div>
    `);

    $('camp-heal').addEventListener('click', () => {
      CQ.Audio.playTrainBoost();
      state.allies.forEach((a) => {
        if (!a.alive) return;
        a.maxHp = Math.round(a.maxHp * 1.14);
        a.atk = Math.round(a.atk * 1.12);
        a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.7));
      });
      showToast('🥩 특식 급여 완료! 전 아군 회복 & 영구 강화!', 'success');
      closeModal(); state.floor += 1; openMapScreen();
    });

    $('camp-vaccine').addEventListener('click', () => {
      CQ.Audio.playVaccine();
      state.bioFlags.fmdVaccineActive = true;
      state.farmHp = Math.min(MAX_FARM_HP, state.farmHp + 1);
      showToast('💉 구제역 선제 백신 접종 완료! (다음 전투부터 둔화 면역!)', 'sky');
      closeModal(); state.floor += 1; openMapScreen();
    });

    $('camp-purge').addEventListener('click', () => {
      CQ.Audio.playPlace();
      const removed = removeOneVirusTube();
      state.pityGauge = Math.min(100, state.pityGauge + (removed ? 35 : 50));
      showToast(removed ? '🧹 오염 검체 제거 + 농축 보정 +35%!' : '🧪 로터 튜닝! 농축 보정 +50%!', 'gold');
      closeModal(); state.floor += 1; openMapScreen();
    });
  }

  // ==================== 로터 덱 열람 모달 ====================
  function showDeckModal() {
    CQ.Audio.playClick();
    const cards = state.deck.map((item) => {
      const t = CQ.DATA.TUBES[item.tubeId];
      return `
        <div class="rounded-xl border border-slate-300 bg-white p-2 flex items-center gap-2">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center text-lg shrink-0 text-white" style="background:${t.color}">${t.icon}</div>
          <div class="min-w-0">
            <div class="text-xs font-black text-slate-900">${t.name} <span class="text-[9px] px-1 rounded bg-slate-100 text-slate-700">${t.tag}</span></div>
            <div class="text-[10px] text-slate-500 leading-tight">${t.desc}</div>
          </div>
        </div>
      `;
    }).join('');

    openModal(`
      <div class="flex items-center justify-between mb-2">
        <h3 class="font-display text-xl text-slate-900">🧪 내 원심분리 시험관 덱 (${state.deck.length}개)</h3>
        <button id="deck-close-x" type="button" class="w-7 h-7 rounded-full bg-slate-200 font-black text-xs">✕</button>
      </div>
      <div class="flex flex-col gap-1.5 max-h-72 overflow-y-auto thin-scroll">${cards}</div>
      <button id="deck-close-btn" type="button" class="btn-chunky mt-3 w-full py-2 rounded-xl bg-slate-900 text-white font-display text-base">닫기</button>
    `);
    $('deck-close-x').addEventListener('click', closeModal);
    $('deck-close-btn').addEventListener('click', closeModal);
  }

  // ==================== 새 런 시작 & 준비/전투 페이즈 ====================
  function startNewRun() {
    CQ.Audio.init();
    CQ.Audio.playClick();
    closeModal();

    state.floor = 1;
    state.operationMap = CQ.DATA.generateOperationMap();
    state.clearedFloors = new Set();
    state.usedEvents = new Set();
    state.farmHp = MAX_FARM_HP;
    state.deck = CQ.DATA.createStarterDeck();
    state.relics = new Set();
    state.pityGauge = 0;
    state.usedTags = new Set();
    state.allies = [];
    state.runVeteranSnapshots = [];
    state.officer = { active: false };
    state.officerAppearedInRun = false;
    state.autoSupportTriggered = false;
    state.totalKills = 0;
    state.battleSpeed = 1;
    state.lastIntervention = null;
    state.bioFlags = { earlyReportNext: false, delayedReportNext: false, puddleCleared: false, extraMosquitoNext: false, fmdVaccinePending: false, fmdVaccineActive: false };
    state.bioReport = { fmdHits: 0, lumpyHits: 0, mosquitoHits: 0, lastBreachEnemy: null };

    // 선발 누렁이 한우 1마리 (명예의 전당 현역이 있으면 100% 후손으로 출격!)
    const starter = CQ.DATA.createAllyInstance('cow_hanwoo', 3, state.usedTags, { isStarter: true, rarity: 'common' });
    state.allies.push(starter);

    // 1층은 바로 입구 전투로 진입하거나 지도에서 선택 -> 지도를 먼저 보여줘서 스파이어 등반 감각 부여!
    openMapScreen();
    if (starter.isDescendant) {
      showToast(`🧬 명예의 전당 후손 ${starter.tagCode} ${starter.nickname} (${starter.lineageText}) 합류!`, 'mutant');
    } else {
      showToast(`🐮 ${starter.tagCode} ${starter.nickname}와 7층 방역 작전을 시작합니다!`, 'gold');
    }
  }

  function enterPrepPhase() {
    switchScreen('game');
    state.phase = 'prep';
    state.selectedSlot = null;
    state.armedIntervention = null;
    state.interventionUsed = false;
    state.officer = { active: false };
    state.spinsLeft = state.relics.has('golden_motor') ? 2 : 1;

    // 이전 전투 복제 송아지 제거
    state.allies = state.allies.filter((a) => a.alive && !a.isClone);
    state.enemies = CQ.DATA.buildFloorEnemies(state.floor, state.currentNodeType, state.bioFlags);
    state.projectiles = [];
    state.activeEffects = [];
    state.lightningArcs = [];

    hideUnitTooltip();
    dom.gameScreen.classList.remove('phase-battle');
    dom.prepPanel.classList.remove('hidden');
    dom.battlePanel.classList.add('hidden');
    dom.targetingBanner.classList.add('hidden');
    dom.holdMeterWrap.classList.add('hidden');
    dom.midStatusPill.textContent = '🐾 6칸 자유 배치 · 시험관을 꽂고 꾹 눌러 가속!';

    centrifuge.resetForPrep(state.relics, state.pityGauge);
    // 편리하게 시작 시 기본 대칭 4개 자동 추천 장전 (플레이어가 즉시 빼고 비대칭으로 바꿔도 됨!)
    centrifuge.autoLoadSymmetric(state.deck);
    renderTubeTray();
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

  function renderTubeTray() {
    dom.tubeTray.innerHTML = '';
    state.deck.forEach((item) => {
      const tpl = CQ.DATA.TUBES[item.tubeId];
      if (!tpl) return;
      const loaded = centrifuge.isTubeLoaded(item.uid);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px-1 py-1 rounded-lg border text-left transition flex items-center gap-1 text-[9px] font-black leading-none ${
        loaded
          ? 'bg-sky-900/90 border-sky-400 text-sky-100 ring-1 ring-sky-300'
          : (tpl.kind === 'virus' ? 'bg-rose-950/80 border-rose-500/60 text-rose-200' : 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700')
      }`;
      btn.innerHTML = `<span class="text-xs shrink-0">${tpl.icon}</span><span class="truncate">${tpl.tag}</span>`;
      btn.title = `${tpl.name}: ${tpl.desc}`;
      btn.disabled = centrifuge.state !== 'load' || state.spinsLeft <= 0;
      btn.addEventListener('click', () => {
        if (centrifuge.state !== 'load' || state.spinsLeft <= 0) return;
        if (centrifuge.isTubeLoaded(item.uid)) {
          centrifuge.unloadByUid(item.uid);
        } else {
          const ok = centrifuge.loadTube(item);
          if (ok === -1) showToast('로터 6칸이 가득 찼습니다! 슬롯을 눌러 빼주세요.', 'dark');
        }
        renderTubeTray();
        updateHUD();
      });
      dom.tubeTray.appendChild(btn);
    });
  }

  // ==================== 층 분리 공개 연출 (⬜ → 🟦 → 🟨 → 🟣 + 승급 반전 + 마지막 슬로우!) ====================
  function showLayerRevealModal(result) {
    clearRevealTimers();
    state.pityGauge = result.nextPity;
    state.spinsLeft = Math.max(0, state.spinsLeft - 1);

    const cardsData = result.items;
    const total = cardsData.length;
    let applied = false;

    const tubesHtml = cardsData.map((item, idx) => `
      <div class="flex flex-col items-center gap-1 w-[74px]">
        <div id="rev-shell-${idx}" class="reveal-tube-shell flex items-center justify-center">
          <div id="rev-liq-${idx}" class="reveal-tube-liquid"></div>
          <div id="rev-icon-${idx}" class="relative z-10 text-2xl opacity-30 transition-all duration-300">${item.tube ? item.tube.icon : '🧪'}</div>
        </div>
        <div id="rev-badge-${idx}" class="text-[9px] font-black text-slate-400 text-center leading-tight h-7 flex items-center justify-center">대기 중…</div>
      </div>
    `).join('');

    const zoneText = result.shattered
      ? '💥 과부하 파손! (꽝 보정 적용)'
      : (result.zone === 'red' ? `🔴 과가속 ${result.peakRpm} RPM! 변이 해금!` : (result.zone === 'yellow' ? `🟡 고농축 ${result.peakRpm} RPM` : `🟢 안정 ${result.peakRpm} RPM`));

    openModal(`
      <div class="text-center">
        <div class="inline-block px-2.5 py-0.5 rounded-full ${result.shattered ? 'bg-rose-100 text-rose-800 border-rose-400' : 'bg-sky-100 text-sky-900 border-sky-400'} border text-[10px] font-black">${zoneText}</div>
        <h2 class="font-display text-2xl text-slate-900 mt-1">🧪 원심 층 분리 공개!</h2>
        <p class="text-[10.5px] text-slate-500 font-bold">
          ${result.bonusPct > 0 ? `🔥 비대칭 보너스 +${result.bonusPct}% 적용!` : '⚖️ 대칭 안정 분리'} ${result.usedPity ? '· ✨ 100% 보정 발동!' : `· 보정 게이지 ${result.nextPity}%`}
        </p>
      </div>

      <div class="mt-3 flex items-start justify-center gap-2 flex-wrap py-2 bg-slate-900 rounded-2xl border-2 border-slate-700 px-2">
        ${tubesHtml}
      </div>

      <div id="reveal-summary-list" class="mt-2.5 flex flex-col gap-1 max-h-32 overflow-y-auto thin-scroll"></div>

      <button id="btn-reveal-done" type="button" class="btn-chunky mt-3 w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 border-2 border-amber-600 font-display text-base">
        결과 즉시 모두 확인 ▶
      </button>
    `);

    const applyItemOutcome = (item, idx) => {
      const shell = $('rev-shell-' + idx);
      const liq = $('rev-liq-' + idx);
      const iconEl = $('rev-icon-' + idx);
      const badgeEl = $('rev-badge-' + idx);
      const sumBox = $('reveal-summary-list');
      if (!shell || !liq) return;

      if (item.kind === 'cracked') {
        liq.style.height = '20%';
        liq.style.backgroundColor = '#ef4444';
        iconEl.textContent = '💥';
        iconEl.style.opacity = '1';
        badgeEl.innerHTML = '<span class="text-rose-600">파손됨!</span>';
        sumBox.innerHTML += `<div class="text-[10.5px] font-bold text-rose-700 bg-rose-50 rounded-lg px-2 py-1">💥 과부하로 [${item.tube.name}] 파손! (보정 게이지 대폭 충전)</div>`;
        return;
      }

      const rar = CQ.DATA.RARITIES[item.rarity || 'common'];
      liq.style.height = item.rarity === 'mutant' ? '92%' : (item.rarity === 'legend' ? '85%' : (item.rarity === 'rare' ? '65%' : '45%'));
      liq.style.backgroundColor = rar.liquidColor;
      shell.style.borderColor = rar.borderColor;
      iconEl.style.opacity = '1';

      if (item.kind === 'unit') {
        const summoned = summonOrUpgradeUnit(item.unitId, item.rarity, item.synergy);
        CQ.Audio.playRevealLayer(item.rarity);
        CQ.Audio.playCowMoo(1 + idx * 0.08);

        if (item.tube.id === 'tube_colostrum_gold') {
          state.allies.forEach((a) => { if (a.alive) a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.25)); });
        }

        const synObj = CQ.DATA.SYNERGIES[summoned.synergy];
        badgeEl.innerHTML = `<span class="${item.rarity === 'mutant' ? 'text-purple-700' : (item.rarity === 'legend' ? 'text-amber-700' : 'text-sky-700')}">${rar.badge}<br/>${synObj.icon}${synObj.name}</span>`;
        sumBox.innerHTML += `
          <div class="text-[10.5px] font-bold ${item.rarity === 'mutant' ? 'bg-purple-50 text-purple-950 border-purple-300' : (item.rarity === 'legend' ? 'bg-amber-50 text-amber-950 border-amber-300' : 'bg-white text-slate-800 border-slate-200')} border rounded-lg px-2 py-1 flex items-center justify-between gap-1">
            <span class="truncate">${rar.badge} <strong>${summoned.mutantName || summoned.nickname}</strong> (${synObj.icon}${synObj.name})</span>
            ${summoned.isNewDiscovery ? '<span class="text-[8.5px] px-1.5 py-0.5 rounded-full bg-fuchsia-600 text-white shrink-0">NEW 도감!</span>' : ''}
          </div>
        `;
      } else if (item.kind === 'bomb') {
        battle.applyPrepAoeDamage(state, item.damage, '💣소독관', '#f97316');
        badgeEl.innerHTML = `<span class="text-orange-600">💣 -${item.damage}</span>`;
        sumBox.innerHTML += `<div class="text-[10.5px] font-bold text-orange-900 bg-orange-50 border border-orange-200 rounded-lg px-2 py-1">💣 고압 소독관 폭발! 다가올 적 전체 -${item.damage} 광역 피해!</div>`;
      } else if (item.kind === 'catalyst') {
        CQ.Audio.playUpgradeTwist();
        badgeEl.innerHTML = '<span class="text-purple-600">🧪 승급+1!</span>';
        sumBox.innerHTML += `<div class="text-[10.5px] font-bold text-purple-900 bg-purple-50 border border-purple-200 rounded-lg px-2 py-1">🧪 농축 촉매제 작동! 함께 돌린 가축 등급 +1 승급 완료!</div>`;
      } else if (item.kind === 'virus') {
        CQ.Audio.playVirusPop();
        const extra = CQ.DATA.buildFloorEnemies(state.floor, 'battle', { puddleCleared: true })[0];
        if (extra) { extra.shortName += '+'; state.enemies.push(extra); battle.layoutPrepEntities(state); }
        badgeEl.innerHTML = '<span class="text-rose-600">🦠 적 증원!</span>';
        sumBox.innerHTML += `<div class="text-[10.5px] font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">🦠 오염 검체 유출! 적이 1마리 증원되었습니다!</div>`;
      }
    };

    // 순차 층 분리 공개 스케줄링 (마지막 시험관은 슬로우 모션 서스펜스!)
    let accDelay = 250;
    const revealedFlags = new Array(total).fill(false);

    cardsData.forEach((item, idx) => {
      const isLast = idx === total - 1 && total > 1;
      const stepWait = isLast ? 850 : 620;

      if (item.willTwist) {
        // 1단계: 파랑에서 잠시 멈춤!
        revealTimers.push(setTimeout(() => {
          const liq = $('rev-liq-' + idx);
          const badgeEl = $('rev-badge-' + idx);
          if (liq) { liq.style.height = '62%'; liq.style.backgroundColor = '#38bdf8'; }
          if (badgeEl) badgeEl.innerHTML = '<span class="text-sky-600">🟦 우수…?</span>';
          CQ.Audio.playRevealLayer('rare');
        }, accDelay));

        // 2단계: 0.45초 뒤 ⚡승급 반전!!
        revealTimers.push(setTimeout(() => {
          const shell = $('rev-shell-' + idx);
          if (shell) shell.classList.add('reveal-twist-pop');
          CQ.Audio.playUpgradeTwist();
          revealedFlags[idx] = true;
          applyItemOutcome(item, idx);
        }, accDelay + 480));
        accDelay += stepWait + 500;
      } else {
        revealTimers.push(setTimeout(() => {
          revealedFlags[idx] = true;
          applyItemOutcome(item, idx);
        }, accDelay));
        accDelay += stepWait;
      }
    });

    revealTimers.push(setTimeout(() => {
      applied = true;
      const btn = $('btn-reveal-done');
      if (btn) btn.textContent = '배치 화면으로 돌아가기 ▶';
    }, accDelay + 120));

    $('btn-reveal-done').addEventListener('click', () => {
      if (!applied) {
        // 스킵: 아직 안 열린 시험관 즉시 전부 공개!
        clearRevealTimers();
        cardsData.forEach((item, idx) => {
          if (!revealedFlags[idx]) {
            revealedFlags[idx] = true;
            applyItemOutcome(item, idx);
          }
        });
        applied = true;
        $('btn-reveal-done').textContent = '배치 화면으로 돌아가기 ▶';
        return;
      }
      CQ.Audio.playClick();
      closeModal();
      centrifuge.resetForPrep(state.relics, state.pityGauge);
      if (state.spinsLeft > 0) centrifuge.autoLoadSymmetric(state.deck);
      renderTubeTray();
      updateHUD();
    });
  }

  function findPreferredEmptySlot(unitId) {
    const occupied = new Set(state.allies.filter((a) => a.alive && !a.isClone).map((a) => a.slotIndex));
    const tpl = CQ.DATA.UNITS[unitId];
    const order = tpl.attackType === 'melee' ? [3, 1, 5, 2, 0, 4] : [2, 0, 4, 3, 1, 5];
    for (let i = 0; i < order.length; i++) if (!occupied.has(order[i])) return order[i];
    return -1;
  }

  function summonOrUpgradeUnit(unitId, rarity, synergy) {
    const emptySlot = findPreferredEmptySlot(unitId);
    if (emptySlot !== -1) {
      const ally = CQ.DATA.createAllyInstance(unitId, emptySlot, state.usedTags, { rarity, synergy });
      const pos = renderer.getSlotCenter(emptySlot);
      ally.x = pos.x;
      ally.y = pos.y;
      state.allies.push(ally);
      battle.spawnParticles(state, ally.x, ally.y, rarity === 'mutant' ? '#c084fc' : '#facc15', 16, 85, 3.6);
      battle.say(ally, rarity === 'mutant' ? 'mutantStart' : 'battleStart', undefined, 2.8);
      return ally;
    }

    // 6칸 만석 시 기존 가축 강력 강화 (+ 변이/특급 승격!)
    const living = state.allies.filter((a) => a.alive && !a.isClone);
    const target = living.find((a) => a.unitId === unitId) || living[0];
    const scale = rarity === 'mutant' ? 0.35 : (rarity === 'legend' ? 0.28 : 0.18);
    target.maxHp = Math.round(target.maxHp * (1 + scale));
    target.hp = Math.min(target.maxHp, target.hp + Math.round(target.maxHp * 0.4));
    target.atk = Math.round(target.atk * (1 + scale));
    target.tier += 1;
    target.squash = 0.85;
    battle.say(target, 'upgrade', undefined, 2.6);
    return target;
  }

  // ==================== 전투 개시 & 클리어(덱빌딩 시험관 보상!) ====================
  function enterBattlePhase() {
    const living = state.allies.filter((a) => a.alive && !a.isClone);
    if (living.length === 0) {
      CQ.Audio.playAlert();
      showToast('⚠️ 가축이 없습니다! 원심분리기를 먼저 돌려주세요.', 'danger');
      return;
    }
    if (centrifuge.state === 'holding' || centrifuge.state === 'coasting') return;

    CQ.Audio.playClick();
    state.runVeteranSnapshots = living.map((a) => ({ ...a, genes: [...(a.genes || [])], iv: { ...(a.iv || {}) } }));

    state.phase = 'battle';
    state.selectedSlot = null;
    state.armedIntervention = null;
    state.interventionUsed = false;
    state.assignedIntervention = CQ.DATA.pickRandomIntervention(state.lastIntervention);
    state.lastIntervention = state.assignedIntervention;

    hideUnitTooltip();
    dom.gameScreen.classList.add('phase-battle');
    dom.prepPanel.classList.add('hidden');
    dom.battlePanel.classList.remove('hidden');
    dom.midStatusPill.textContent = `⚔️ ${state.floor}층 ${state.currentNodeTitle} 진행 중!`;

    battle.beginBattle(state);
    updateHUD();
    updateInterventionUI();

    const ivInfo = CQ.DATA.INTERVENTIONS[state.assignedIntervention];
    showToast(`🚨 방역본부 지원 배정: ${ivInfo.icon} ${ivInfo.name}`, 'lhca');

    setTimeout(() => {
      const pw = renderer.width; const ph = renderer.height;
      renderer.resize();
      battle.rescaleOnResize(state, pw, ph, renderer.width, renderer.height);
    }, 120);
    setTimeout(() => {
      const pw = renderer.width; const ph = renderer.height;
      renderer.resize();
      battle.rescaleOnResize(state, pw, ph, renderer.width, renderer.height);
    }, 520);
  }

  function handleWaveCleared() {
    // 복제 송아지 정리 + 본체 생존 가축 일차 성장
    const survivors = state.allies.filter((a) => a.alive && !a.isClone);
    const growthLogs = survivors.map((a) => {
      const g = CQ.DATA.applySurvivalDayGrowth(a);
      a.shield = 0; a.slowTimer = 0; a.armorBreakTimer = 0; a.vaccineTimer = 0;
      if (a.daysSurvived === 5) battle.say(a, 'awaken5', undefined, 3.0);
      else if (a.daysSurvived === 3) battle.say(a, 'awaken3', undefined, 3.0);
      else battle.say(a, 'survive', undefined, 2.6);
      return { ally: a, ...g };
    });
    state.allies = survivors;
    state.runVeteranSnapshots = survivors.map((a) => ({ ...a, genes: [...(a.genes || [])], iv: { ...(a.iv || {}) } }));

    if (state.currentNodeType === 'boss' || state.floor >= CQ.DATA.MAX_FLOORS) {
      CQ.Audio.playVictory();
      showToast('🏆 최종 대유행 보스 격파! 소 농가 완벽 방역 성공!', 'gold');
      setTimeout(() => showResultModal(true), 1850);
      return;
    }

    CQ.Audio.playWaveClear();
    showToast(`🎉 ${state.floor}층 방어 성공! 생존 가축 성장 완료!`, 'success');
    setTimeout(() => {
      if (state.currentNodeType === 'elite') {
        showEliteRelicModal(growthLogs);
      } else {
        showTubeRewardModal(growthLogs);
      }
    }, 1850);
  }

  // 엘리트 보스 처치 유물 보상 (3택 1) -> 이후 시험관 보상 또는 맵 복귀!
  function showEliteRelicModal(growthLogs) {
    const pool = CQ.DATA.RELICS.filter((r) => !state.relics.has(r.id)).sort(() => Math.random() - 0.5).slice(0, 3);
    const cards = pool.map((r) => `
      <button type="button" data-relic="${r.id}" class="relic-pick-btn btn-chunky w-full text-left rounded-2xl p-3 bg-gradient-to-r ${r.color} text-white border-2 border-white/30">
        <div class="flex items-start gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-black/25 flex items-center justify-center text-2xl shrink-0">${r.icon}</div>
          <div class="min-w-0">
            <div class="font-display text-base">${r.name} <span class="text-[9px] px-1.5 py-0.5 rounded bg-white/20">${r.tag}</span></div>
            <p class="text-[10.5px] text-white/90 mt-0.5">${r.desc}</p>
          </div>
        </div>
      </button>
    `).join('');

    openModal(`
      <div class="text-center">
        <div class="inline-block px-3 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-400 text-[10.5px] font-black">💀 4층 엘리트 보스 처치 보상!</div>
        <h2 class="font-display text-2xl text-slate-900 mt-1">코어 유물 선택 (3택 1)</h2>
      </div>
      <div class="mt-3 flex flex-col gap-2">${cards}</div>
    `);

    dom.modalBox.querySelectorAll('.relic-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.relic;
        state.relics.add(rid);
        CQ.Audio.playVictory();
        const r = CQ.DATA.RELICS.find((x) => x.id === rid);
        showToast(`👑 유물 [${r.icon} ${r.name}] 장착 완료!`, 'gold');
        showTubeRewardModal(growthLogs);
      });
    });
  }

  // ★ 로터 덱빌딩 보상 모달 (새 시험관 3택 1 추가 OR 오염 검체 제거!)
  function showTubeRewardModal(growthLogs) {
    const picks = [...CQ.DATA.REWARD_TUBE_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
    const hasVirus = state.deck.some((t) => CQ.DATA.TUBES[t.tubeId]?.kind === 'virus');

    const growthHtml = growthLogs.length > 0
      ? growthLogs.map(({ ally, hpGain, atkGain, milestone }) => `
          <div class="text-[10px] flex flex-col bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
            <div class="flex justify-between">
              <span class="font-black text-amber-950">${ally.tagCode} ${ally.nickname} (${ally.daysSurvived}일차)</span>
              <span class="font-extrabold text-emerald-700">HP+${hpGain} 공+${atkGain} 방+1</span>
            </div>
            ${milestone ? `<span class="text-[9.5px] font-black text-amber-700">${milestone}</span>` : ''}
          </div>
        `).join('')
      : '';

    const cardsHtml = picks.map((tid) => {
      const t = CQ.DATA.TUBES[tid];
      return `
        <button type="button" data-add-tube="${tid}" class="tube-pick-btn btn-chunky w-full text-left rounded-2xl border-2 border-slate-300 bg-white hover:bg-sky-50 p-2.5 flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center text-2xl shrink-0 text-white" style="background:${t.color}">${t.icon}</div>
          <div class="min-w-0">
            <div class="font-display text-sm text-slate-900">${t.name} <span class="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">${t.tag}</span></div>
            <div class="text-[10px] text-slate-600 font-semibold mt-0.5 leading-snug">${t.desc}</div>
          </div>
        </button>
      `;
    }).join('');

    openModal(`
      <div class="text-center">
        <div class="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black">✅ ${state.floor}층 돌파 · 로터 덱빌딩!</div>
        <h2 class="font-display text-xl text-slate-900 mt-1">원심분리기에 시험관 추가 (3택 1)</h2>
      </div>
      ${growthHtml ? `<div class="mt-2 flex flex-col gap-1 max-h-24 overflow-y-auto thin-scroll">${growthHtml}</div>` : ''}
      <div class="mt-2.5 flex flex-col gap-1.5">${cardsHtml}</div>
      <div class="mt-2.5 grid grid-cols-2 gap-1.5">
        ${hasVirus ? `<button id="btn-reward-purge" type="button" class="btn-chunky py-2 rounded-xl bg-rose-100 text-rose-900 border-2 border-rose-400 text-xs font-black">🧹 대신 오염 검체 제거</button>` : '<div></div>'}
        <button id="btn-reward-skip" type="button" class="btn-chunky py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-black">건너뛰고 지도로 ▶</button>
      </div>
    `);

    const finish = () => { closeModal(); state.floor += 1; openMapScreen(); };
    dom.modalBox.querySelectorAll('.tube-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.addTube;
        addTubeToDeck(tid);
        CQ.Audio.playPlace();
        showToast(`🧪 [${CQ.DATA.TUBES[tid].name}] 로터 덱에 추가!`, 'sky');
        finish();
      });
    });
    const purgeBtn = $('btn-reward-purge');
    if (purgeBtn) {
      purgeBtn.addEventListener('click', () => {
        removeOneVirusTube();
        CQ.Audio.playPlace();
        showToast('🧹 오염 검체 1개를 덱에서 영구 제거했습니다!', 'success');
        finish();
      });
    }
    $('btn-reward-skip').addEventListener('click', () => { CQ.Audio.playClick(); finish(); });
  }

  // ==================== 결과 화면 ("이번에 뚫린 이유" 방역 리포트 1줄 + 전당 등재) ====================
  function buildBioDiagnosisLine(isVictory) {
    if (isVictory) {
      if (state.bioFlags.fmdVaccineActive && state.bioFlags.puddleCleared) {
        return '구제역 선제 백신 접종과 물웅덩이 배수 방제까지 완벽하게 실천해 대유행을 차단했습니다!';
      }
      if (state.bioFlags.fmdVaccineActive) {
        return '미리 맞혀 둔 구제역 예방백신 덕분에 둔화를 막아내고 끝까지 지켜냈습니다!';
      }
      return '초동 방역과 우량종축 시너지로 7층 대유행 보스를 막아냈습니다! 의심축 신고는 1588-4060!';
    }
    const r = state.bioReport;
    if (r.lastBreachEnemy === 'mosquito' || (!state.bioFlags.puddleCleared && r.mosquitoHits >= 3)) {
      return '이번에 뚫린 이유: 물웅덩이를 방치해 럼피스킨 매개모기가 급증했습니다. 이벤트에서 배수 방제를 선택해 보세요!';
    }
    if (!state.bioFlags.fmdVaccineActive && (r.lastBreachEnemy === 'fmd' || r.lastBreachEnemy === 'final_boss' || r.fmdHits >= 4)) {
      return '이번에 뚫린 이유: 구제역 둔화에 발이 묶였습니다. 정비소·이벤트에서 구제역 예방백신을 미리 접종해 두세요!';
    }
    return '이번에 뚫린 이유: 전열 방어력이 밀렸습니다. 2·3중첩 유전자 시너지와 조기 신고(1588-4060)를 활용해 보세요!';
  }

  function showResultModal(isVictory) {
    const living = state.allies.filter((a) => a.alive && !a.isClone);
    const candidates = living.length > 0 ? living : state.runVeteranSnapshots;
    const sorted = [...candidates].sort((a, b) => (b.daysSurvived - a.daysSurvived) || (b.maxHp - a.maxHp));
    let selectedUid = sorted[0] ? sorted[0].uid : null;
    const recordsMap = {};

    const diagLine = buildBioDiagnosisLine(isVictory);
    const candHtml = sorted.map((a, idx) => {
      const rec = CQ.Storage.toHallRecord(a, { floor: state.floor, isVictory });
      recordsMap[a.uid] = rec;
      const rInfo = CQ.DATA.RARITIES[a.rarity || 'common'];
      const synInfo = CQ.DATA.SYNERGIES[a.synergy];
      const activeCls = idx === 0 ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400' : 'border-slate-200 bg-white';
      return `
        <button type="button" data-cand-uid="${a.uid}" class="hof-cand-btn w-full text-left rounded-xl border-2 p-2 flex items-center gap-2 transition ${activeCls}">
          <canvas data-portrait-id="${a.uid}" data-size="48" class="shrink-0"></canvas>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1 flex-wrap">
              <span class="ear-tag-badge px-1.5 py-0.5 text-[9.5px] font-black">${a.tagCode} ${a.nickname}</span>
              <span class="text-[8.5px] font-black px-1.5 py-0.5 rounded-full border ${rInfo.pillClass}">${rInfo.badge}</span>
              <span class="text-[9px] font-black text-emerald-700">${a.daysSurvived}일차</span>
            </div>
            <div class="text-[9.5px] font-bold text-slate-700 truncate mt-0.5">${a.mutantName || a.name} · ${synInfo.icon}${synInfo.name} · ${a.accessoryLabel}</div>
            <div class="text-[9px] text-slate-500 font-semibold">HP ${Math.round(a.maxHp)} · 공 ${Math.round(a.atk)} · 방 ${a.def}</div>
          </div>
        </button>
      `;
    }).join('');

    openModal(`
      <div class="text-center">
        <div class="text-3xl">${isVictory ? '🏆' : '🚨'}</div>
        <h2 class="font-display text-2xl ${isVictory ? 'text-emerald-700' : 'text-rose-700'}">
          ${isVictory ? '7층 대유행 완벽 방역!' : `${state.floor}층 방어선 돌파…`}
        </h2>
      </div>

      <!-- 클로드 추천: 방역 9:1 핵심 한 줄 리포트 -->
      <div class="mt-2.5 p-2.5 rounded-xl bg-blue-50 border-2 border-blue-300 text-[10.5px] font-bold text-blue-950 leading-snug">
        🩺 <strong>방역 리포트:</strong> ${diagLine}
      </div>

      ${sorted.length > 0 ? `
        <div class="mt-2.5 p-2.5 rounded-2xl bg-amber-50 border-2 border-amber-400">
          <div class="text-[11px] font-black text-amber-950 mb-1.5">🧬 우량종축 명예의 전당 등재 (1마리 선택)</div>
          <div class="flex flex-col gap-1.5 max-h-36 overflow-y-auto thin-scroll">${candHtml}</div>
          <button id="btn-nominate-hof" type="button" class="btn-chunky mt-2 w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 border-2 border-amber-700 font-display text-base">🏆 우량종축 명예의 전당 등재!</button>
        </div>
      ` : ''}

      <div class="mt-3 grid grid-cols-2 gap-2">
        <button id="modal-retry-btn" type="button" class="btn-chunky py-2.5 rounded-xl bg-amber-400 text-slate-950 font-display text-base border-2 border-amber-600">새 작전 출동</button>
        <button id="modal-home-btn" type="button" class="btn-chunky py-2.5 rounded-xl bg-slate-800 text-white font-display text-base border-2 border-slate-600">메인으로</button>
      </div>
    `);

    hydratePortraits(recordsMap);

    dom.modalBox.querySelectorAll('.hof-cand-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        CQ.Audio.playClick();
        selectedUid = btn.dataset.candUid;
        dom.modalBox.querySelectorAll('.hof-cand-btn').forEach((b) => {
          const on = b.dataset.candUid === selectedUid;
          b.className = `hof-cand-btn w-full text-left rounded-xl border-2 p-2 flex items-center gap-2 transition ${on ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400' : 'border-slate-200 bg-white'}`;
        });
      });
    });

    const nomBtn = $('btn-nominate-hof');
    if (nomBtn) {
      nomBtn.addEventListener('click', () => {
        const chosen = sorted.find((a) => a.uid === selectedUid);
        if (!chosen) return;
        const newRec = CQ.Storage.toHallRecord(chosen, { floor: state.floor, isVictory });
        const hall = CQ.Storage.loadHall();
        if (hall.active.length < CQ.Storage.MAX_ACTIVE) {
          CQ.Storage.registerChampion(newRec);
          CQ.Audio.playVictory();
          refreshStartScreen();
          showHallAndCodexModal('hof', true);
        } else {
          showRetireSwapModal(newRec, hall.active);
        }
      });
    }

    $('modal-retry-btn').addEventListener('click', startNewRun);
    $('modal-home-btn').addEventListener('click', goHome);
  }

  function showRetireSwapModal(newRec, currentActive) {
    const map = { newRec };
    currentActive.forEach((r, i) => { map['old_' + i] = r; });
    const oldHtml = currentActive.map((r, i) => `
      <button type="button" data-retire-idx="${i}" class="retire-pick-btn btn-chunky w-full text-left rounded-2xl border-2 border-amber-400 bg-white p-2.5 flex items-center gap-2.5">
        <canvas data-portrait-id="old_${i}" data-size="50" class="shrink-0"></canvas>
        <div class="min-w-0">
          <div class="text-xs font-black text-slate-900">${r.tagCode} ${r.nickname} (${r.daysSurvived}일차)</div>
          <div class="text-[9.5px] text-slate-600 font-bold">${r.breedName} · ${r.accessoryLabel}</div>
          <div class="text-[9.5px] font-black text-rose-600 mt-0.5">📜 '과거의 영광'으로 은퇴시키고 교체 ▶</div>
        </div>
      </button>
    `).join('');

    openModal(`
      <div class="text-center">
        <h3 class="font-display text-xl text-slate-900">📜 현역 우량종축 교체 (최대 2마리)</h3>
        <p class="text-[11px] text-slate-600 mt-0.5">은퇴한 종축은 외형과 함께 '과거의 영광'에 영구 보관됩니다.</p>
      </div>
      <div class="mt-2.5 flex flex-col gap-2">${oldHtml}</div>
      <button id="retire-cancel" type="button" class="btn-chunky mt-3 w-full py-2 rounded-xl bg-slate-200 text-slate-800 font-display text-sm">취소</button>
    `);
    hydratePortraits(map);

    dom.modalBox.querySelectorAll('.retire-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        CQ.Storage.registerChampion(newRec, parseInt(btn.dataset.retireIdx, 10));
        CQ.Audio.playVictory();
        refreshStartScreen();
        showHallAndCodexModal('hof', true);
      });
    });
    $('retire-cancel').addEventListener('click', goHome);
  }

  // ==================== 🏆 우량종축 명예의 전당 & 📖 혈통·변이 도감 통합 모달 ====================
  function showHallAndCodexModal(tab = 'hof', goHomeOnClose = false) {
    CQ.Audio.playClick();
    const hall = CQ.Storage.loadHall();
    const codex = CQ.Storage.loadCodex();
    const portraitMap = {};
    const silhouettes = new Set();

    let bodyHtml = '';
    if (tab === 'hof') {
      const actHtml = hall.active.length > 0
        ? hall.active.map((r, i) => {
            const pid = 'act_' + i;
            portraitMap[pid] = r;
            const rInfo = CQ.DATA.RARITIES[r.rarity || 'common'];
            const synInfo = CQ.DATA.SYNERGIES[r.synergy] || CQ.DATA.SYNERGIES.fortress;
            return `
              <div class="rounded-2xl border-2 border-amber-400 bg-amber-50/70 p-2.5 flex items-center gap-2.5">
                <canvas data-portrait-id="${pid}" data-size="56" class="shrink-0"></canvas>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1 flex-wrap">
                    <span class="ear-tag-badge px-1.5 py-0.5 text-[9.5px] font-black">${r.tagCode} ${r.nickname}</span>
                    <span class="text-[8.5px] font-black px-1.5 py-0.5 rounded-full border ${rInfo.pillClass}">${rInfo.badge}</span>
                    <span class="text-[9px] font-black text-emerald-700">${r.daysSurvived}일</span>
                  </div>
                  <div class="text-[9.5px] font-bold text-indigo-700 mt-0.5">${r.breedName} · ${synInfo.icon}${synInfo.name} · ${r.accessoryLabel}</div>
                  <div class="text-[9px] text-slate-600 font-bold">HP ${r.finalMaxHp} · 공 ${r.finalAtk} · 방 ${r.finalDef} | ${r.lineageText}</div>
                </div>
              </div>
            `;
          }).join('')
        : `<div class="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/40 p-4 text-center text-xs text-slate-500 font-semibold">현역 우량종축이 비어 있습니다. 작전 후 등재해 보세요!</div>`;

      const retHtml = hall.retired.length > 0
        ? hall.retired.map((r, i) => {
            const pid = 'ret_' + i;
            portraitMap[pid] = r;
            return `
              <div class="rounded-xl border border-slate-300 bg-slate-100 p-2 flex items-center gap-2">
                <canvas data-portrait-id="${pid}" data-size="46" class="shrink-0"></canvas>
                <div class="flex-1 min-w-0">
                  <div class="flex justify-between text-[10px] font-black text-slate-800">
                    <span>${r.tagCode} ${r.nickname} (${r.daysSurvived}일)</span>
                    <span class="text-[8.5px] text-slate-500">${r.retiredAt || r.recordedAt}</span>
                  </div>
                  <div class="text-[9px] font-bold text-indigo-700 truncate">${r.breedName} · ${r.accessoryLabel} · HP ${r.finalMaxHp}</div>
                </div>
              </div>
            `;
          }).join('')
        : `<div class="text-[10.5px] text-slate-400 text-center py-2.5 bg-slate-50 rounded-xl border border-slate-200">은퇴한 과거의 영광이 아직 없습니다.</div>`;

      bodyHtml = `
        <div class="text-[11px] font-black text-amber-900 mb-1.5">👑 현역 우량종축 (${hall.active.length}/2 · 후손 계승 활성)</div>
        <div class="flex flex-col gap-2">${actHtml}</div>
        <div class="mt-3 pt-2.5 border-t border-slate-200">
          <div class="text-[11px] font-black text-slate-700 mb-1.5">📜 은퇴한 역대 종축 · 과거의 영광 (${hall.retired.length})</div>
          <div class="flex flex-col gap-1.5 max-h-36 overflow-y-auto thin-scroll">${retHtml}</div>
        </div>
      `;
    } else {
      // 📖 혈통·변이 도감 (10종 수집!)
      const found = Object.keys(codex).length;
      const cards = CQ.DATA.CODEX_ENTRIES.map((entry) => {
        const saved = codex[entry.key];
        const unlocked = !!saved;
        portraitMap[entry.key] = unlocked ? saved : { unitId: entry.unitId, mutantId: entry.mutantId, rarity: entry.rarity };
        if (!unlocked) silhouettes.add(entry.key);
        return `
          <div class="rounded-xl border-2 ${unlocked ? (entry.rarity === 'mutant' ? 'border-purple-400 bg-purple-50/70' : 'border-amber-300 bg-white') : 'border-slate-200 bg-slate-100/80'} p-2 flex items-center gap-2">
            <canvas data-portrait-id="${entry.key}" data-size="46" class="shrink-0"></canvas>
            <div class="min-w-0 flex-1">
              <div class="text-[10.5px] font-black ${unlocked ? 'text-slate-900' : 'text-slate-500'} truncate">
                ${unlocked ? entry.name : '??? (미발견)'} <span class="text-[8.5px] px-1 py-0.5 rounded bg-slate-200 text-slate-700">${entry.badge}</span>
              </div>
              <div class="text-[9px] ${unlocked ? 'text-slate-600' : 'text-slate-400'} font-semibold leading-snug mt-0.5">
                ${unlocked ? `발견 ${saved.count}회 · 최고 HP ${saved.bestHp} · 공 ${saved.bestAtk}` : entry.hint}
              </div>
            </div>
          </div>
        `;
      }).join('');

      bodyHtml = `
        <div class="flex items-center justify-between text-[11px] font-black text-purple-900 mb-1.5">
          <span>📖 소 농가 혈통·변이 도감</span>
          <span>수집률 ${found} / ${CQ.DATA.CODEX_ENTRIES.length}</span>
        </div>
        <div class="flex flex-col gap-1.5 max-h-72 overflow-y-auto thin-scroll">${cards}</div>
      `;
    }

    openModal(`
      <div class="flex items-center justify-between mb-2">
        <div class="flex gap-1.5 flex-1 mr-2">
          <button type="button" id="tab-hof" class="flex-1 py-1.5 rounded-xl text-xs font-black border-2 ${tab === 'hof' ? 'bg-slate-900 text-amber-300 border-amber-400' : 'bg-white text-slate-600 border-slate-300'}">🏆 우량종축 전당</button>
          <button type="button" id="tab-codex" class="flex-1 py-1.5 rounded-xl text-xs font-black border-2 ${tab === 'codex' ? 'bg-slate-900 text-purple-300 border-purple-400' : 'bg-white text-slate-600 border-slate-300'}">📖 혈통·변이 도감</button>
        </div>
        <button id="hof-close-x" type="button" class="w-7 h-7 rounded-full bg-slate-200 font-black text-xs shrink-0">✕</button>
      </div>
      ${bodyHtml}
      <button id="hof-close-btn" type="button" class="btn-chunky mt-3 w-full py-2.5 rounded-xl bg-slate-900 text-white font-display text-base">${goHomeOnClose ? '메인 화면으로' : '닫기'}</button>
    `);

    hydratePortraits(portraitMap, silhouettes);
    $('tab-hof').addEventListener('click', () => showHallAndCodexModal('hof', goHomeOnClose));
    $('tab-codex').addEventListener('click', () => showHallAndCodexModal('codex', goHomeOnClose));
    const done = () => { if (goHomeOnClose) goHome(); else closeModal(); };
    $('hof-close-x').addEventListener('click', done);
    $('hof-close-btn').addEventListener('click', done);
  }

  // ==================== HUD & 툴팁 ====================
  function updateSoundButtons() {
    const icon = CQ.Audio.enabled ? '🔊' : '🔇';
    dom.startSoundBtn.textContent = icon;
    dom.btnSound.textContent = icon;
  }

  function updateSpeedButtons() {
    document.querySelectorAll('.speed-btn').forEach((btn) => {
      const sp = parseFloat(btn.dataset.speed);
      btn.classList.toggle('speed-btn-active', sp === state.battleSpeed);
      btn.classList.toggle('speed-btn-idle', sp !== state.battleSpeed);
    });
  }

  function updateHUD() {
    dom.hudFloor.textContent = `${state.floor}층 · ${state.currentNodeTitle}`;
    dom.hudHp.textContent = `${state.farmHp}/${MAX_FARM_HP}`;

    // 실시간 유전자 2·3중첩 시너지 바!
    const syn = CQ.DATA.computeSynergies(state.allies);
    dom.hudSynergies.innerHTML = Object.keys(CQ.DATA.SYNERGIES).map((k) => {
      const s = CQ.DATA.SYNERGIES[k];
      const c = syn[k] || 0;
      const cls = c >= 3
        ? 'bg-amber-400 text-slate-950 border-yellow-200 shadow-sm'
        : (c >= 2 ? s.bgClass : 'bg-slate-800/80 border-slate-700 text-slate-400');
      return `<button type="button" data-syn-tip="${k}" class="syn-pill flex-1 py-0.5 px-1 rounded-md border text-center truncate ${cls}">${s.icon}${s.name} ${c}/3</button>`;
    }).join('');
    dom.hudSynergies.querySelectorAll('.syn-pill').forEach((b) => {
      b.addEventListener('click', () => {
        const s = CQ.DATA.SYNERGIES[b.dataset.synTip];
        showToast(`${s.icon} ${s.name}: ${s.t2} / ${s.t3}`, 'gold');
      });
    });

    if (state.bioFlags.fmdVaccineActive) {
      dom.midBuffPill.classList.remove('hidden');
      dom.midBuffPill.textContent = '💉 구제역 백신 활성!';
    } else {
      dom.midBuffPill.classList.add('hidden');
    }

    // 원심분리 상태 표시
    const bal = centrifuge.getBalanceInfo();
    dom.balancePill.textContent = bal.label;
    dom.balancePill.className = `font-black truncate max-w-[60%] ${bal.isBalanced ? 'text-emerald-300' : 'text-amber-300'}`;
    dom.pityBadge.textContent = state.pityGauge >= 100 ? '✨보정 100%!' : `보정 ${state.pityGauge}%`;
    dom.spinLeftBadge.textContent = `분리 ${state.spinsLeft}회`;

    const canSpin = state.spinsLeft > 0 && centrifuge.state === 'load' && bal.count > 0;
    dom.btnHoldSpin.disabled = !canSpin && centrifuge.state !== 'holding';
    dom.btnAutoSym.disabled = centrifuge.state !== 'load' || state.spinsLeft <= 0;
    dom.btnAutoAsym.disabled = centrifuge.state !== 'load' || state.spinsLeft <= 0;
    dom.btnStartBattle.disabled = centrifuge.state === 'holding' || centrifuge.state === 'coasting';

    if (state.spinsLeft <= 0) {
      dom.holdBtnTitle.textContent = '✅ 이번 층 분리 완료';
      dom.holdBtnSub.textContent = '배치 후 전투 개시를 누르세요!';
    } else if (centrifuge.state !== 'holding') {
      dom.holdBtnTitle.textContent = '👆 꾹 눌러 가속!';
      dom.holdBtnSub.textContent = bal.isBalanced ? '떼면 분리 · 빨간구간 🟣변이!' : `🔥비대칭 +${bal.bonusPct}% · 떼면 분리!`;
    }

    updateSpeedButtons();
  }

  function updateInterventionUI() {
    const info = CQ.DATA.INTERVENTIONS[state.assignedIntervention];
    if (!info) return;
    if (state.interventionUsed) {
      dom.interventionCardWrap.classList.add('hidden');
      dom.interventionUsedBanner.classList.remove('hidden');
      dom.interventionBadge.textContent = '출동 완료';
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
      dom.targetingBanner.textContent = `🎯 ${info.icon} ${info.hint}`;
      dom.targetingBanner.classList.remove('hidden');
    } else {
      dom.interventionBadge.textContent = '5종 중 랜덤 1종';
      dom.targetingBanner.classList.add('hidden');
    }
  }

  function showUnitTooltip(ally) {
    if (!ally || !ally.alive || state.phase !== 'prep') { hideUnitTooltip(); return; }
    const rInfo = CQ.DATA.RARITIES[ally.rarity || 'common'];
    const synInfo = CQ.DATA.SYNERGIES[ally.synergy];
    dom.ttEarTag.textContent = `${ally.tagCode} ${ally.nickname}`;
    dom.ttRarity.textContent = rInfo.badge;
    dom.ttRarity.className = `text-[8.5px] font-black px-1.5 py-0.5 rounded-full border ${rInfo.pillClass}`;
    dom.ttBreed.textContent = ally.mutantName || (ally.tier > 1 ? `${ally.name} +${ally.tier - 1}` : ally.name);
    dom.ttDays.textContent = `${ally.daysSurvived}일차`;
    dom.ttSynergy.textContent = `${synInfo.icon} ${synInfo.name} 시너지`;
    dom.ttLineage.textContent = ally.isDescendant ? `${ally.lineageText} (${ally.generation}세)` : '🌱 초대 종축';
    if (ally.mutantDesc) {
      dom.ttMutantDesc.textContent = ally.mutantDesc;
      dom.ttMutantDesc.classList.remove('hidden');
    } else {
      dom.ttMutantDesc.classList.add('hidden');
    }
    dom.ttCosmetic.textContent = `${ally.accessoryLabel} · ${ally.patternLabel}`;
    dom.ttGenes.innerHTML = (ally.genes || []).map((gId) => {
      const g = CQ.DATA.GENES[gId];
      return g ? `<span class="text-[8.5px] font-black px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300">${g.icon}${g.name}</span>` : '';
    }).join('');
    dom.ttIvHp.textContent = CQ.DATA.ivGrade(ally.iv?.hp || 0);
    dom.ttIvAtk.textContent = CQ.DATA.ivGrade(ally.iv?.atk || 0);
    dom.ttHp.textContent = `${Math.ceil(ally.hp)}/${ally.maxHp}`;
    dom.ttAtk.textContent = ally.attackType === 'heal' ? `💚${ally.atk}` : `${ally.atk}`;
    dom.unitTooltip.classList.remove('hidden');
  }

  function hideUnitTooltip() { dom.unitTooltip.classList.add('hidden'); }

  function showResetModal() {
    CQ.Audio.playClick();
    openModal(`
      <div class="text-center">
        <div class="text-3xl mb-1">🔄</div>
        <h3 class="font-display text-xl text-slate-900">메인 화면으로 돌아갈까요?</h3>
        <p class="text-xs text-slate-500 mt-1">명예의 전당과 혈통·변이 도감 기록은 안전하게 보존됩니다.</p>
      </div>
      <div class="mt-4 grid grid-cols-2 gap-2">
        <button id="reset-cancel" type="button" class="btn-chunky py-2.5 rounded-xl bg-slate-200 text-slate-800 font-display text-base">계속하기</button>
        <button id="reset-confirm" type="button" class="btn-chunky py-2.5 rounded-xl bg-rose-600 text-white font-display text-base">메인으로</button>
      </div>
    `);
    $('reset-cancel').addEventListener('click', closeModal);
    $('reset-confirm').addEventListener('click', goHome);
  }

  function goHome() {
    CQ.Audio.stopHoldMotor();
    closeModal();
    switchScreen('start');
    refreshStartScreen();
  }

  // ==================== 포인터 & 꾹 눌러 가속 입력 ====================
  function getCanvasCoords(canvas, evt) {
    const rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  function swapOrMoveUnit(fromSlot, toSlot) {
    if (fromSlot === toSlot || toSlot < 0 || toSlot > 5) return;
    const moving = state.allies.find((a) => a.alive && !a.isClone && a.slotIndex === fromSlot);
    if (!moving) return;
    const other = state.allies.find((a) => a.alive && !a.isClone && a.slotIndex === toSlot);
    moving.slotIndex = toSlot;
    const tp = renderer.getSlotCenter(toSlot);
    moving.x = tp.x; moving.y = tp.y; moving.squash = 0.65;
    if (other) {
      other.slotIndex = fromSlot;
      const pp = renderer.getSlotCenter(fromSlot);
      other.x = pp.x; other.y = pp.y; other.squash = 0.55;
      CQ.Audio.playSwap();
    } else CQ.Audio.playPlace();
  }

  function bindInputs() {
    // 1) 전장 6칸 배치 + 긴급 방역 타겟팅
    const bc = dom.battleCanvas;
    bc.addEventListener('pointerdown', (e) => {
      CQ.Audio.init();
      const pt = getCanvasCoords(bc, e);
      state.pointerPos = pt;
      if (state.phase === 'battle') {
        if (!state.interventionUsed && state.armedIntervention) {
          const type = state.armedIntervention;
          if (battle.triggerIntervention(state, type, pt.x, pt.y)) {
            state.interventionUsed = true;
            state.armedIntervention = null;
            const info = CQ.DATA.INTERVENTIONS[type];
            dom.interventionUsedText.textContent = `✅ 방역본부 방역사 [${info.icon} ${info.name}] 출동 완료!`;
            dom.interventionUsedTip.textContent = CQ.DATA.OFFICER_LINES[type];
            updateInterventionUI();
          }
        }
        return;
      }
      const slot = renderer.hitTestSlot(pt.x, pt.y);
      const occupant = slot !== -1 ? state.allies.find((a) => a.alive && !a.isClone && a.slotIndex === slot) : null;
      state.dragState = { pointerId: e.pointerId, downX: pt.x, downY: pt.y, x: pt.x, y: pt.y, startSlot: slot, hoverSlot: slot, unit: occupant || null, active: false };
      if (bc.setPointerCapture) { try { bc.setPointerCapture(e.pointerId); } catch (_) {} }
    });

    bc.addEventListener('pointermove', (e) => {
      const pt = getCanvasCoords(bc, e);
      state.pointerPos = pt;
      const ds = state.dragState;
      if (state.phase !== 'prep' || ds.pointerId !== e.pointerId || !ds.unit) return;
      ds.x = pt.x; ds.y = pt.y;
      if (!ds.active && Math.hypot(pt.x - ds.downX, pt.y - ds.downY) > 8) {
        ds.active = true; hideUnitTooltip(); CQ.Audio.playClick();
      }
      if (ds.active) ds.hoverSlot = renderer.hitTestSlot(pt.x, pt.y);
    });

    const endBattlePtr = (e) => {
      const ds = state.dragState;
      if (state.phase !== 'prep' || ds.pointerId !== e.pointerId) return;
      const pt = getCanvasCoords(bc, e);
      const endSlot = renderer.hitTestSlot(pt.x, pt.y);
      if (ds.active && ds.unit) {
        if (endSlot !== -1 && endSlot !== ds.startSlot) { swapOrMoveUnit(ds.startSlot, endSlot); state.selectedSlot = endSlot; showUnitTooltip(ds.unit); }
        else { const pos = renderer.getSlotCenter(ds.startSlot); ds.unit.x = pos.x; ds.unit.y = pos.y; }
      } else if (endSlot !== -1) {
        if (state.selectedSlot !== null && state.selectedSlot !== endSlot) {
          const sel = state.allies.find((a) => a.alive && !a.isClone && a.slotIndex === state.selectedSlot);
          if (sel) { swapOrMoveUnit(state.selectedSlot, endSlot); state.selectedSlot = null; hideUnitTooltip(); }
        } else {
          const u = state.allies.find((a) => a.alive && !a.isClone && a.slotIndex === endSlot);
          if (u) { CQ.Audio.playClick(); state.selectedSlot = endSlot; u.squash = 0.5; showUnitTooltip(u); }
          else { state.selectedSlot = null; hideUnitTooltip(); }
        }
      } else { state.selectedSlot = null; hideUnitTooltip(); }
      ds.pointerId = null; ds.active = false; ds.unit = null; ds.hoverSlot = -1;
    };
    bc.addEventListener('pointerup', endBattlePtr);
    bc.addEventListener('pointercancel', endBattlePtr);

    // 2) 원심분리기 6슬롯 직접 클릭 (장전 해제 / 빈 슬롯 채우기!)
    dom.centrifugeCanvas.addEventListener('pointerdown', (e) => {
      if (state.phase !== 'prep' || centrifuge.state !== 'load' || state.spinsLeft <= 0) return;
      CQ.Audio.init();
      const pt = getCanvasCoords(dom.centrifugeCanvas, e);
      const slotIdx = centrifuge.hitTestSlot(pt.x, pt.y);
      if (slotIdx === -1) return;
      if (centrifuge.slots[slotIdx]) {
        centrifuge.unloadSlot(slotIdx);
      } else {
        // 덱에서 미장전된 첫 시험관을 해당 슬롯에 직접 꽂기!
        const nextTube = state.deck.find((t) => !centrifuge.isTubeLoaded(t.uid) && CQ.DATA.TUBES[t.tubeId]?.kind !== 'virus')
          || state.deck.find((t) => !centrifuge.isTubeLoaded(t.uid));
        if (nextTube) centrifuge.loadTube(nextTube, slotIdx);
      }
      renderTubeTray();
      updateHUD();
    });

    // 3) ★ 꾹 눌러 가속 버튼 (마우스 홀드 + 모바일 터치 홀드 + 스페이스바 지원!)
    const startHold = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (state.phase !== 'prep' || state.spinsLeft <= 0 || centrifuge.state !== 'load') return;
      CQ.Audio.init();
      hideUnitTooltip();
      if (centrifuge.beginHold()) {
        dom.holdMeterWrap.classList.remove('hidden');
        dom.holdBtnTitle.textContent = '🔥 가속 중… (떼면 분리!)';
        updateHUD();
      }
    };
    const releaseHold = () => {
      if (centrifuge.state === 'holding') {
        centrifuge.endHold();
        dom.holdBtnTitle.textContent = '🌀 감속 분리 중…';
        dom.holdBtnSub.textContent = '잠시 후 층 분리 결과 공개!';
      }
    };

    dom.btnHoldSpin.addEventListener('pointerdown', startHold);
    window.addEventListener('pointerup', releaseHold);
    window.addEventListener('pointercancel', releaseHold);

    // UI 버튼 바인딩
    dom.btnStartRun.addEventListener('click', startNewRun);
    dom.btnStartHof.addEventListener('click', () => showHallAndCodexModal('hof', false));
    dom.btnStartCodex.addEventListener('click', () => showHallAndCodexModal('codex', false));
    dom.btnHudHof.addEventListener('click', () => showHallAndCodexModal('hof', false));
    dom.btnMapDeck.addEventListener('click', showDeckModal);
    dom.btnMapReset.addEventListener('click', showResetModal);
    dom.btnReset.addEventListener('click', showResetModal);

    const onSound = () => { CQ.Audio.toggle(); updateSoundButtons(); showToast(CQ.Audio.enabled ? '🔊 효과음 ON' : '🔇 효과음 OFF'); };
    dom.startSoundBtn.addEventListener('click', onSound);
    dom.btnSound.addEventListener('click', onSound);
    dom.ttClose.addEventListener('click', () => { state.selectedSlot = null; hideUnitTooltip(); });

    dom.btnAutoSym.addEventListener('click', () => { centrifuge.autoLoadSymmetric(state.deck); renderTubeTray(); updateHUD(); });
    dom.btnAutoAsym.addEventListener('click', () => { centrifuge.autoLoadAsymmetric(state.deck); renderTubeTray(); updateHUD(); });
    dom.btnStartBattle.addEventListener('click', enterBattlePhase);

    document.querySelectorAll('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        CQ.Audio.playClick();
        state.battleSpeed = parseFloat(btn.dataset.speed) || 1;
        updateSpeedButtons();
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
      new ResizeObserver(() => {
        if (state.screen !== 'game') return;
        const pw = renderer.width; const ph = renderer.height;
        renderer.resize();
        battle.rescaleOnResize(state, pw, ph, renderer.width, renderer.height);
      }).observe(dom.midSection);

      new ResizeObserver(() => {
        if (state.screen !== 'game') return;
        centrifuge.resize();
      }).observe(dom.centrifugeCanvas.parentElement);
    }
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

    centrifuge.onBalanceChange = () => updateHUD();
    centrifuge.onHoldProgress = ({ rpm, stress, zone }) => {
      dom.holdStressBar.style.width = `${stress}%`;
      const zLabel = zone === 'red' ? '🔴과가속 🟣변이 해금!' : (zone === 'yellow' ? '🟡고농축 특급 상승!' : '🟢안전 회전 중…');
      dom.holdBtnSub.textContent = `${rpm} RPM · 위험 ${stress}% · ${zLabel}`;
    };
    centrifuge.onRevealReady = (result) => {
      dom.holdMeterWrap.classList.add('hidden');
      showLayerRevealModal(result);
    };

    battle.onFarmDamaged = (e, dmg) => { updateHUD(); showToast(`🚨 ${e.shortName} 돌파! (방어력 -${dmg})`, 'danger'); };
    battle.onEnemyKilled = () => { state.totalKills += 1; };
    battle.onAutoOfficerSupport = () => showToast('🩺 가축위생방역지원본부 방역사 긴급 지원 출동!', 'lhca');
    battle.onWaveCleared = handleWaveCleared;
    battle.onBattleDefeat = () => { CQ.Audio.playDefeat(); setTimeout(() => showResultModal(false), 1200); };

    bindInputs();
    updateSoundButtons();
    refreshStartScreen();
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
})(window.CQ);
