/* 원심방역단 2.0 — 소 농가 집중 리빌드 데이터 코어 (시험관 덱빌딩, 4대 유전자 시너지, 4종 과가속 변이, 7층 스파이어 맵, 방역 9:1 이벤트) */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  const MAX_FLOORS = 7;

  // 레어 & 변이 등급
  const RARITIES = {
    common: {
      id: 'common', label: '일반', badge: '⬜ 일반', statMult: 1.0, geneCount: 0,
      liquidColor: '#e2e8f0', borderColor: '#94a3b8',
      pillClass: 'bg-slate-200 text-slate-700 border-slate-400'
    },
    rare: {
      id: 'rare', label: '우수', badge: '🟦 우수', statMult: 1.16, geneCount: 1,
      liquidColor: '#38bdf8', borderColor: '#0284c7',
      pillClass: 'bg-sky-100 text-sky-900 border-sky-400'
    },
    legend: {
      id: 'legend', label: '특급', badge: '👑 특급', statMult: 1.34, geneCount: 2,
      liquidColor: '#facc15', borderColor: '#d97706',
      pillClass: 'bg-amber-200 text-amber-950 border-amber-500'
    },
    mutant: {
      id: 'mutant', label: '과가속 변이', badge: '🟣 변이', statMult: 1.42, geneCount: 2,
      liquidColor: '#c084fc', borderColor: '#9333ea',
      pillClass: 'bg-purple-200 text-purple-950 border-purple-500'
    }
  };

  // ★ TFT식 2·3중첩 유전자 시너지 4종! (로터 덱빌딩의 핵심 목표)
  const SYNERGIES = {
    frenzy: {
      id: 'frenzy', icon: '💥', name: '광폭',
      color: '#ef4444', bgClass: 'bg-rose-950/80 border-rose-500/70 text-rose-200',
      t2: '2중첩: 전 아군 공격력 +20%',
      t3: '3중첩 [폭주 각성]: 공속 +35%, 체력 낮을수록 최대 피해 +60%!'
    },
    colostrum: {
      id: 'colostrum', icon: '🥛', name: '초유',
      color: '#facc15', bgClass: 'bg-amber-950/80 border-amber-400/70 text-amber-200',
      t2: '2중첩: 전투 시작 보호막 +45',
      t3: '3중첩 [황금 초유]: 매초 전 아군 HP 재생 + 치명타 1회 방어!'
    },
    fortress: {
      id: 'fortress', icon: '🛡️', name: '철벽',
      color: '#38bdf8', bgClass: 'bg-sky-950/80 border-sky-400/70 text-sky-200',
      t2: '2중첩: 전 아군 방어력 +5',
      t3: '3중첩 [강철 우사]: 질병 디버프 60% 저항 + 근접 피격 반사!'
    },
    swarm: {
      id: 'swarm', icon: '⚡', name: '증식',
      color: '#34d399', bgClass: 'bg-emerald-950/80 border-emerald-400/70 text-emerald-200',
      t2: '2중첩: 전 아군 공속 +18%',
      t3: '3중첩 [돌격 송아지]: 전투 시작 시 복제 송아지 1마리 추가 출격!'
    }
  };

  // 개별 유전 형질
  const GENES = {
    iron_hide: { id: 'iron_hide', icon: '🛡️', name: '강철 가죽', desc: '방어 +4 · 체력 +10%' },
    mighty_horn: { id: 'mighty_horn', icon: '💥', name: '우람한 뿔', desc: '공격/회복 +18%' },
    swift_hoof: { id: 'swift_hoof', icon: '⚡', name: '번개 발굽', desc: '공속 +20% · 이속 +15%' },
    antibody_plus: { id: 'antibody_plus', icon: '💉', name: '선천 항체', desc: '질병 디버프 시간 -40%' },
    crit_spirit: { id: 'crit_spirit', icon: '🔥', name: '투지 폭발', desc: '25% 확률 치명타 1.5×' },
    giant_frame: { id: 'giant_frame', icon: '💪', name: '우량 체구', desc: '최대체력 +24%' }
  };
  const GENE_KEYS = Object.keys(GENES);

  // 소 농가 기본 3품종
  const UNITS = {
    cow_hanwoo: {
      id: 'cow_hanwoo', name: '누렁이 한우', role: '전열 탱커', roleIcon: '🛡️',
      defaultSynergy: 'fortress', maxHp: 245, atk: 22, def: 8, atkSpeed: 0.92,
      range: 46, moveSpeed: 38, attackType: 'melee', emoji: '🐂',
      desc: '큰 뿔로 앞을 막는 듬직한 한우 탱커.'
    },
    cow_holstein: {
      id: 'cow_holstein', name: '얼룩이 젖소', role: '후열 힐러', roleIcon: '💚',
      defaultSynergy: 'colostrum', maxHp: 155, atk: 28, def: 3, atkSpeed: 0.8,
      range: 240, moveSpeed: 33, attackType: 'heal', emoji: '🐄',
      desc: '다친 아군에게 우유 회복탄을 쏘는 초유 힐러.'
    },
    cow_black: {
      id: 'cow_black', name: '까만 흑우', role: '근접 딜러', roleIcon: '⚔️',
      defaultSynergy: 'frenzy', maxHp: 175, atk: 38, def: 5, atkSpeed: 1.06,
      range: 50, moveSpeed: 48, attackType: 'melee', emoji: '🐃',
      desc: '묵직한 박치기로 병균을 날리는 근접 딜러.'
    },
    cow_calf: {
      id: 'cow_calf', name: '복제 송아지', role: '증식 지원', roleIcon: '🐮',
      defaultSynergy: 'swarm', maxHp: 120, atk: 24, def: 3, atkSpeed: 1.45,
      range: 44, moveSpeed: 58, attackType: 'melee', emoji: '🐮',
      desc: '⚡증식 3중첩 시 전투마다 함께 뛰어드는 씩씩한 송아지!'
    }
  };

  // ★ 과가속(임계점 RED ZONE) / 비대칭 도박 전용 4종 '불안정·변이 개체'!
  const MUTANTS = {
    spark_black: {
      id: 'spark_black', baseUnit: 'cow_black', synergy: 'frenzy',
      name: '⚡ 과전류 흑우', shortTag: '유리대포·연쇄번개',
      hpMult: 0.68, atkMult: 2.25, defAdd: -2, spdMult: 1.25,
      desc: '체력은 낮지만 공격력 2.25배 + 매 타격마다 주변 적 2마리에게 연쇄 번개!'
    },
    split_holstein: {
      id: 'split_holstein', baseUnit: 'cow_holstein', synergy: 'colostrum',
      name: '🫧 분열 초유젖소', shortTag: '분신소환·광역회복',
      hpMult: 1.15, atkMult: 1.35, defAdd: 2, spdMult: 1.1,
      desc: '체력 55% 이하 시 전 아군 대량 회복 + 복제 송아지 1마리 즉시 소환!'
    },
    bulldozer_hanwoo: {
      id: 'bulldozer_hanwoo', baseUnit: 'cow_hanwoo', synergy: 'fortress',
      name: '🌋 불도저 거대 한우', shortTag: '초거대·광역넉백',
      hpMult: 1.85, atkMult: 1.2, defAdd: 6, spdMult: 0.85,
      desc: '압도적 체력 1.85배! 공격마다 적들을 뒤로 강하게 밀어내는 살아있는 요새!'
    },
    antibody_cow: {
      id: 'antibody_cow', baseUnit: 'cow_hanwoo', synergy: 'swarm',
      name: '☢️ 항체 돌연변이 소', shortTag: '디버프면역·피격폭주',
      hpMult: 1.35, atkMult: 1.25, defAdd: 4, spdMult: 1.15,
      desc: '모든 질병 상태이상 완전 면역 + 피격될 때마다 공격력 영구 +12% 폭증!'
    }
  };
  const MUTANT_KEYS = Object.keys(MUTANTS);

  // 📖 도감 전체 엔트리 목록 (기본 3품종 + 특급 3종 + 변이 4종 = 총 10종 수집!)
  const CODEX_ENTRIES = [
    { key: 'cow_hanwoo', unitId: 'cow_hanwoo', name: '누렁이 한우', badge: '기본', rarity: 'common', hint: '소 농가의 든든한 기본 전열 탱커' },
    { key: 'cow_holstein', unitId: 'cow_holstein', name: '얼룩이 젖소', badge: '기본', rarity: 'common', hint: '우유 회복탄으로 아군을 지키는 힐러' },
    { key: 'cow_black', unitId: 'cow_black', name: '까만 흑우', badge: '기본', rarity: 'common', hint: '강력한 박치기의 근접 딜러' },
    { key: 'legend_cow_hanwoo', unitId: 'cow_hanwoo', name: '👑 특급 황금 한우', badge: '특급', rarity: 'legend', hint: '고농축 원심분리로 탄생하는 특급 한우' },
    { key: 'legend_cow_holstein', unitId: 'cow_holstein', name: '👑 특급 황금 젖소', badge: '특급', rarity: 'legend', hint: '고농축 원심분리로 탄생하는 특급 젖소' },
    { key: 'legend_cow_black', unitId: 'cow_black', name: '👑 특급 황금 흑우', badge: '특급', rarity: 'legend', hint: '고농축 원심분리로 탄생하는 특급 흑우' },
    { key: 'mutant_spark_black', unitId: 'cow_black', mutantId: 'spark_black', name: '⚡ 과전류 흑우', badge: '변이', rarity: 'mutant', hint: '과가속(RED ZONE)에서 흑우 시험관 분리 시 출현!' },
    { key: 'mutant_split_holstein', unitId: 'cow_holstein', mutantId: 'split_holstein', name: '🫧 분열 초유젖소', badge: '변이', rarity: 'mutant', hint: '과가속(RED ZONE)에서 젖소 시험관 분리 시 출현!' },
    { key: 'mutant_bulldozer_hanwoo', unitId: 'cow_hanwoo', mutantId: 'bulldozer_hanwoo', name: '🌋 불도저 거대 한우', badge: '변이', rarity: 'mutant', hint: '과가속(RED ZONE)에서 한우 시험관 분리 시 출현!' },
    { key: 'mutant_antibody_cow', unitId: 'cow_hanwoo', mutantId: 'antibody_cow', name: '☢️ 항체 돌연변이 소', badge: '변이', rarity: 'mutant', hint: '비대칭 과가속 시 극히 드물게 탄생하는 돌연변이!' }
  ];

  // ★ 로터 덱빌딩용 시험관(Tube) 카탈로그!
  const TUBES = {
    tube_hanwoo: {
      id: 'tube_hanwoo', kind: 'unit', unitId: 'cow_hanwoo', synergy: 'fortress',
      name: '한우 시험관', icon: '🐂', color: '#d97706', tag: '🛡️철벽',
      desc: '누렁이 한우 추출 (🛡️철벽 시너지).'
    },
    tube_holstein: {
      id: 'tube_holstein', kind: 'unit', unitId: 'cow_holstein', synergy: 'colostrum',
      name: '젖소 시험관', icon: '🐄', color: '#0284c7', tag: '🥛초유',
      desc: '얼룩이 젖소 추출 (🥛초유 시너지 + 힐).'
    },
    tube_black: {
      id: 'tube_black', kind: 'unit', unitId: 'cow_black', synergy: 'frenzy',
      name: '흑우 시험관', icon: '🐃', color: '#334155', tag: '💥광폭',
      desc: '까만 흑우 추출 (💥광폭 시너지 + 강딜).'
    },
    tube_swarm_hanwoo: {
      id: 'tube_swarm_hanwoo', kind: 'unit', unitId: 'cow_hanwoo', synergy: 'swarm',
      name: '증식 한우관', icon: '🐮', color: '#059669', tag: '⚡증식',
      desc: '⚡증식 시너지를 품은 특수 한우 추출! (3중첩 시 송아지 출격)'
    },
    tube_frenzy_black: {
      id: 'tube_frenzy_black', kind: 'unit', unitId: 'cow_black', synergy: 'frenzy',
      name: '광폭 농축관', icon: '🔥', color: '#dc2626', tag: '💥광폭+',
      bonusRare: 0.2,
      desc: '특급·변이 확률 +20% 보너스가 붙은 고농축 💥광폭 흑우관!'
    },
    tube_colostrum_gold: {
      id: 'tube_colostrum_gold', kind: 'unit', unitId: 'cow_holstein', synergy: 'colostrum',
      name: '초유 정제관', icon: '🥛', color: '#ca8a04', tag: '🥛초유+',
      bonusRare: 0.2,
      desc: '특급·변이 확률 +20% + 추출 시 전 아군 즉시 25% 회복!'
    },
    tube_catalyst: {
      id: 'tube_catalyst', kind: 'catalyst',
      name: '농축 촉매제', icon: '🧪', color: '#7c3aed', tag: '✨승급',
      desc: '함께 회전한 모든 가축 시험관의 등급을 +1단계 승급(일반→우수→특급→변이)!'
    },
    tube_bomb: {
      id: 'tube_bomb', kind: 'bomb',
      name: '고압 소독관', icon: '💣', color: '#ea580c', tag: '💥광역딜',
      desc: '추출 시 다가올 적 전체에 68 광역 소독 피해! (과가속 시 105 피해!)'
    },
    tube_virus: {
      id: 'tube_virus', kind: 'virus',
      name: '오염 검체', icon: '🦠', color: '#991b1b', tag: '⚠️오염',
      desc: '장전 시 덱 자리를 차지하는 위험 검체. 정비소나 이벤트에서 제거하거나 장전하지 마세요!'
    }
  };

  // 초기 로터 덱 (6개 시험관으로 시작 → 웨이브/이벤트로 덱빌딩!)
  function createStarterDeck() {
    return [
      { uid: 't1', tubeId: 'tube_hanwoo' },
      { uid: 't2', tubeId: 'tube_holstein' },
      { uid: 't3', tubeId: 'tube_black' },
      { uid: 't4', tubeId: 'tube_swarm_hanwoo' },
      { uid: 't5', tubeId: 'tube_bomb' },
      { uid: 't6', tubeId: 'tube_virus' }
    ];
  }

  const REWARD_TUBE_POOL = [
    'tube_hanwoo', 'tube_holstein', 'tube_black', 'tube_swarm_hanwoo',
    'tube_frenzy_black', 'tube_colostrum_gold', 'tube_catalyst', 'tube_bomb'
  ];

  // 엘리트 보스 처치 유물 4종
  const RELICS = [
    {
      id: 'gyro_stabilizer', icon: '🧲', name: '자이로 안정기', tag: '과가속 강화',
      desc: '비대칭 장전 시 진동·파손 게이지 증가 속도가 35% 느려집니다! (과가속 버티기 최적화)',
      color: 'from-sky-600 to-indigo-700'
    },
    {
      id: 'mutant_incubator', icon: '🟣', name: '변이 배양 코어', tag: '변이 확률 UP',
      desc: '고농축·과가속 구간의 🟣변이 개체 출현 확률이 +25% 상승합니다!',
      color: 'from-purple-600 to-fuchsia-700'
    },
    {
      id: 'auto_purifier', icon: '🧪', name: '오염 중화 필터', tag: '방역 안정',
      desc: '시험관이 파손되어도 농축 보정 게이지가 +60% 차오르고, 매 전투 시작 시 아군 보호막 +30!',
      color: 'from-emerald-600 to-teal-700'
    },
    {
      id: 'golden_motor', icon: '⚡', name: '황금 원심 모터', tag: '추가 분리',
      desc: '매 전투 준비 페이즈마다 원심분리 횟수가 +1회(총 2회) 증가합니다!',
      color: 'from-amber-500 to-orange-600'
    }
  ];

  // 소 농가 특화 질병 (+ 럼피스킨 매개곤충 모기 몹 + 엘리트/최종 보스)
  const DISEASES = {
    fmd: {
      id: 'fmd', name: '구제역', shortName: '구제역',
      color: '#a855f7', darkColor: '#581c87',
      hp: 118, atk: 17, def: 3, atkSpeed: 0.92, range: 42, moveSpeed: 37,
      effect: 'slow', effectLabel: '피격 시 이속·공속 둔화 (구제역 백신으로 예방!)', radius: 16
    },
    lumpy: {
      id: 'lumpy', name: '럼피스킨', shortName: '럼피스킨',
      color: '#84cc16', darkColor: '#365314',
      hp: 145, atk: 19, def: 5, atkSpeed: 0.84, range: 44, moveSpeed: 31,
      effect: 'armorBreak', effectLabel: '피격 시 방어력 감소', radius: 18
    },
    mosquito: {
      id: 'mosquito', name: '매개 흡혈모기', shortName: '매개모기',
      color: '#65a30d', darkColor: '#1a2e05',
      hp: 74, atk: 14, def: 1, atkSpeed: 1.35, range: 95, moveSpeed: 54,
      effect: 'armorBreak', effectLabel: '럼피스킨 매개곤충 (물웅덩이 제거 시 대폭 감소!)', radius: 12, isMosquito: true
    },
    elite_lumpy: {
      id: 'elite_lumpy', name: '엘리트 · 럼피스킨 변이주', shortName: '럼피 엘리트',
      color: '#65a30d', darkColor: '#1a2e05',
      hp: 390, atk: 27, def: 6, atkSpeed: 0.9, range: 52, moveSpeed: 30,
      effect: 'armorBreak', effectLabel: '강력 방어 파괴 · 코어 유물 드랍!', radius: 25, isBoss: true
    },
    final_boss: {
      id: 'final_boss', name: '최종보스 · 대유행 구제역 대왕', shortName: '구제역 대왕',
      color: '#9333ea', darkColor: '#3b0764',
      hp: 680, atk: 34, def: 7, atkSpeed: 0.96, range: 58, moveSpeed: 28,
      effect: 'slow', effectLabel: '광역 둔화 · 최종 대유행 보스', radius: 30, isBoss: true
    }
  };

  // ★ 슬레이 더 스파이어식 7층 방역 작전 지도 생성기!
  function generateOperationMap() {
    // 1층(입구 전투) -> 2,3층(분기) -> 4층(엘리트 보스) -> 5,6층(분기) -> 7층(최종 보스)
    const randMidType = (exclude) => {
      const pool = ['battle', 'event', 'event', 'camp'].filter((t) => t !== exclude);
      return pool[Math.floor(Math.random() * pool.length)];
    };

    const f2Left = 'battle';
    const f2Right = 'event';
    const f3Left = randMidType('battle');
    const f3Right = f3Left === 'camp' ? 'event' : 'camp';
    const f5Left = 'battle';
    const f5Right = 'event';
    const f6Left = 'camp';
    const f6Right = 'battle';

    return [
      { floor: 1, nodes: [{ id: '1_0', type: 'battle', title: '초동 방역전', desc: '첫 질병 유입 차단' }] },
      {
        floor: 2,
        nodes: [
          { id: '2_0', type: f2Left, title: '구제역 경계전', desc: '시험관 보상 획득' },
          { id: '2_1', type: f2Right, title: '방역 돌발사건', desc: '선택형 방역 이벤트' }
        ]
      },
      {
        floor: 3,
        nodes: [
          { id: '3_0', type: f3Left, title: f3Left === 'camp' ? '축사 정비소' : '방역 돌발사건', desc: f3Left === 'camp' ? '회복·백신·오염제거' : '선택형 방역 이벤트' },
          { id: '3_1', type: f3Right, title: f3Right === 'camp' ? '축사 정비소' : '방역 돌발사건', desc: f3Right === 'camp' ? '회복·백신·오염제거' : '선택형 방역 이벤트' }
        ]
      },
      { floor: 4, nodes: [{ id: '4_0', type: 'elite', title: '💀 엘리트 보스', desc: '럼피스킨 변이주 · 유물 드랍!' }] },
      {
        floor: 5,
        nodes: [
          { id: '5_0', type: f5Left, title: '복합 확산전', desc: '고급 시험관 보상' },
          { id: '5_1', type: f5Right, title: '방역 돌발사건', desc: '중요 방역 판단' }
        ]
      },
      {
        floor: 6,
        nodes: [
          { id: '6_0', type: f6Left, title: '최종 정비소', desc: '결전 전 회복·백신' },
          { id: '6_1', type: f6Right, title: '강행 돌파전', desc: '시험관 추가 확보' }
        ]
      },
      { floor: 7, nodes: [{ id: '7_0', type: 'boss', title: '👑 최종 대유행 보스', desc: '대유행 구제역 대왕 결전!' }] }
    ];
  }

  // ★ 방역 9:1 원칙: 수칙을 지키면 게임에서 이기는 전략형 돌발 이벤트 5종! (신고에 절대 벌칙 없음!)
  const EVENTS = [
    {
      id: 'early_report',
      icon: '📞',
      title: '우사에서 의심 증상(침 흘림) 발견!',
      story: '아침 예찰 중 축사 구석에서 구제역 의심 증상이 포착되었습니다. 어떻게 대응할까요?',
      choices: [
        {
          label: '📞 즉시 1588-4060 조기 신고 & 선제 차단',
          sub: '✅ [방역 모범] 다음 전투 적 수 대폭 감소 + 방역본부 방역사 초반 지원 + 오염 검체 1개 정제!',
          effect: 'early_report_yes'
        },
        {
          label: '👀 하루 더 지켜보고 시험관만 챙긴다',
          sub: '⚠️ 고급 시험관 1개 즉시 획득 / 단, 초동 지연으로 다음 전투에 적 +2마리 폭증!',
          effect: 'early_report_delay'
        }
      ]
    },
    {
      id: 'lumpy_puddle',
      icon: '🦟',
      title: '축사 뒤편 고인 물웅덩이 발견!',
      story: '비 온 뒤 생긴 물웅덩이에 럼피스킨 매개 흡혈모기가 들끓고 있습니다.',
      choices: [
        {
          label: '🧹 물웅덩이 배수 & 해충 방제 실시',
          sub: '✅ 이후 모든 전투에서 럼피스킨 매개모기 대폭 감소 + 농장 방어력 +1 회복!',
          effect: 'clear_puddle'
        },
        {
          label: '🧪 방제는 미루고 농축 촉매제 시험관 제작',
          sub: '⚠️ 로터 덱에 [🧪 농축 촉매제] 추가 / 단, 다음 전투에 매개모기 떼 출현!',
          effect: 'ignore_puddle'
        }
      ]
    },
    {
      id: 'fmd_vaccine_supply',
      icon: '💉',
      title: '방역본부 구제역 예방백신 보급!',
      story: '가축위생방역지원본부에서 구제역 백신이 도착했습니다. 백신은 다음 전투부터 항체가 형성됩니다!',
      choices: [
        {
          label: '💉 지금 전 아군 선제 백신 접종 (다음 전투 발효)',
          sub: '✅ 다음 전투부터 구제역 둔화 완전 면역 + 전 아군 방어력 +3 & 체력 30% 회복!',
          effect: 'pre_vaccine'
        },
        {
          label: '🥛 대신 황금 초유 정제관으로 교환',
          sub: '로터 덱에 [🥛 초유 정제관] 1개 추가!',
          effect: 'take_colostrum_tube'
        }
      ]
    },
    {
      id: 'abandoned_barn',
      icon: '🏚️',
      title: '폐쇄 축사의 전설 종축 시험관',
      story: '오래된 방역 보관함에서 희귀 유전자 시험관 2개를 발견했습니다.',
      choices: [
        {
          label: '🔥 고농축 광폭 흑우관 + 농축 보정 +40%',
          sub: '로터 덱에 [🔥 광폭 농축관] 추가 + 원심분리 보정 게이지 +40%!',
          effect: 'take_frenzy_tube'
        },
        {
          label: '🛡️ 안전하게 기존 가축 전원 특식 육성',
          sub: '현재 생존 가축 전원 최대체력 +18% · 공격력 +15% 영구 강화 + 체력 회복!',
          effect: 'train_all_event'
        }
      ]
    },
    {
      id: 'lhca_patrol',
      icon: '🩺',
      title: '가축위생방역지원본부 순회 예찰!',
      story: '하얀 방역복을 입은 방역사가 농장을 방문했습니다. "미리 점검하면 전염병은 충분히 막을 수 있습니다!"',
      choices: [
        {
          label: '🧹 오염 검체 제거 + 전 아군 체력 60% 회복',
          sub: '✅ 덱의 [🦠 오염 검체] 1개 영구 제거 + 아군 전원 회복!',
          effect: 'lhca_cleanse'
        },
        {
          label: '💣 고압 소독관 지급 + 방어력 +1',
          sub: '✅ 로터 덱에 [💣 고압 소독관] 추가 + 농장 방어력 +1 회복!',
          effect: 'lhca_bomb'
        }
      ]
    }
  ];

  // 층별 적 웨이브 생성 (방역 이벤트 상태가 실제 적 구성에 직접 반영!)
  function buildFloorEnemies(floor, nodeType, bioFlags) {
    const list = [];
    const scale = 1 + (floor - 1) * 0.16;
    const flags = bioFlags || {};

    if (nodeType === 'boss') {
      list.push('final_boss', 'fmd', 'lumpy', 'fmd');
      if (!flags.puddleCleared) list.push('mosquito');
    } else if (nodeType === 'elite') {
      list.push('elite_lumpy', 'fmd', 'lumpy');
      if (!flags.puddleCleared) list.push('mosquito', 'mosquito');
    } else {
      // 일반 전투
      const baseCount = Math.min(5, 2 + Math.floor(floor / 2));
      for (let i = 0; i < baseCount; i++) {
        list.push(i % 2 === 0 ? 'fmd' : 'lumpy');
      }
      if (!flags.puddleCleared && floor >= 2) {
        list.push('mosquito');
      }
      if (flags.extraMosquitoNext) {
        list.push('mosquito', 'mosquito');
      }
    }

    // 조기 신고 모범 보상: 일반/엘리트 전투에서 졸개 1~2마리 사전 차단!
    if (flags.earlyReportNext && list.length > 2) {
      list.pop();
      if (list.length > 2) list.pop();
    }
    // 신고 지연 페널티: 적 +2마리 폭증!
    if (flags.delayedReportNext) {
      list.push('fmd', 'lumpy');
    }

    return list.map((diseaseId, idx) => {
      const tpl = DISEASES[diseaseId];
      const maxHp = Math.round(tpl.hp * scale);
      return {
        uid: 'e_' + floor + '_' + idx + '_' + Math.random().toString(36).slice(2, 6),
        diseaseId,
        name: tpl.name,
        shortName: tpl.shortName,
        isBoss: !!tpl.isBoss,
        isMosquito: !!tpl.isMosquito,
        maxHp,
        hp: maxHp,
        atk: Math.round(tpl.atk * (1 + (floor - 1) * 0.1)),
        def: tpl.def,
        atkSpeed: tpl.atkSpeed,
        range: tpl.range,
        moveSpeed: tpl.moveSpeed,
        effect: tpl.effect,
        radius: tpl.radius,
        color: tpl.color,
        darkColor: tpl.darkColor,
        x: 0,
        y: 0,
        cooldown: 0.35 + (idx % 3) * 0.18,
        hitFlash: 0,
        squash: 0,
        squashDir: 1,
        animPhase: Math.random() * Math.PI * 2,
        slowTimer: 0,
        vulnTimer: 0,
        stunTimer: 0,
        alive: true
      };
    });
  }

  // 긴급 방역 5종 (방역본부 방역사 출동)
  const INTERVENTIONS = {
    lime: {
      id: 'lime', name: '생석회 광역 소독', icon: '🚿',
      shortDesc: '지정 범위 적 둔화 50% + 5.5초 지속 소독 피해',
      radius: 84, duration: 5.5, color: '#f8fafc',
      btnGrad: 'from-slate-100 to-slate-300 text-slate-900 border-white',
      hint: '적들이 모인 전장 위치를 터치하세요!'
    },
    vaccine: {
      id: 'vaccine', name: '긴급 링 백신', icon: '💉',
      shortDesc: '주변 아군 45% 회복 + 5.5초 면역·공격 1.5배',
      radius: 92, duration: 5.5, color: '#34d399',
      btnGrad: 'from-emerald-300 to-teal-500 text-slate-950 border-emerald-100',
      hint: '아군 가축 주변을 터치하세요!'
    },
    barricade: {
      id: 'barricade', name: '이동중지 통제선', icon: '🚧',
      shortDesc: '전장 중앙에 5.5초간 노란 방역 통제선 설치 (적 차단)',
      radius: 36, duration: 5.5, color: '#facc15',
      btnGrad: 'from-yellow-300 to-amber-500 text-slate-950 border-yellow-100',
      hint: '전장 중앙 부근을 터치하세요!'
    },
    diag_kit: {
      id: 'diag_kit', name: '현장 간이진단키트', icon: '🔬',
      shortDesc: '지정 범위 적 2초 경직 + 방어 0 · 받는 피해 1.6배',
      radius: 90, duration: 5.5, color: '#38bdf8',
      btnGrad: 'from-sky-300 to-blue-500 text-slate-950 border-sky-100',
      hint: '적 핵심/보스 위치를 터치하세요!'
    },
    spray_truck: {
      id: 'spray_truck', name: '거점 소독차 고압 분무', icon: '🚚',
      shortDesc: '전장 전체 적 강력 넉백 + 광역 40 피해 + 디버프 해제',
      radius: 120, duration: 1.6, color: '#60a5fa',
      btnGrad: 'from-indigo-300 to-blue-600 text-white border-indigo-100',
      hint: '전장 아무 곳이나 터치해 소독차 출동!'
    }
  };
  const INTERVENTION_KEYS = Object.keys(INTERVENTIONS);

  function pickRandomIntervention(lastId) {
    const candidates = INTERVENTION_KEYS.filter((k) => k !== lastId);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  const OFFICER_LINES = {
    lime: '가축위생방역지원본부 출동! 농장 입구 생석회 도포는 기본!',
    vaccine: '방역본부 긴급 백신! 예방접종으로 구제역을 차단합니다!',
    barricade: '방역본부 초동 통제! 의심 발생 시 즉시 이동중지!',
    diag_kit: '방역본부 현장 예찰! 의심축 발견 시 즉시 1588-4060 신고!',
    spray_truck: '방역본부 거점 소독! 농장 출입 차량 소독을 철저히!',
    early_support: '조기 신고 감사합니다! 방역본부가 선제 방역을 지원합니다!',
    auto_support: '가축위생방역지원본부 긴급 지원! 의심축 신고는 1588-4060!'
  };

  const EAR_TAG_POOL = {
    cow_hanwoo: {
      names: ['누렁이', '황소돌', '뚝심이', '우직이', '여물왕', '덕팔이', '춘식이', '장군소'],
      traits: ['주사기 무서워함', '여물만 보면 돌진', '뿔 관리에 진심', '낮잠 14시간', '소금 핥기 장인', '코뚜레 자부심']
    },
    cow_holstein: {
      names: ['얼룩이', '우유통', '젖순이', '바둑소', '밀크짱', '초유맘', '복순이', '점박이'],
      traits: ['초유 인심 후함', '클래식 음악 좋아함', '파리 쫓기 달인', '우유 온도 깐깐함', '느긋한 평화주의']
    },
    cow_black: {
      names: ['까망이', '흑우짱', '탄소씨', '먹물이', '불도저', '흑기사', '연탄이', '돌쇠'],
      traits: ['성격 급함', '사료 그릇 뺏기면 폭주', '눈빛으로 제압', '운동 중독', '뒷발차기 3단']
    },
    cow_calf: {
      names: ['송아지', '꼬마소', '우유돌', '콩알소'],
      traits: ['형아 껌딱지', '호기심 대마왕']
    }
  };

  const COW_COSMETICS = {
    accessories: [
      { id: 'bell', label: '🔔 목 방울 종' },
      { id: 'straw_hat', label: '👒 밀짚모자' },
      { id: 'bandana', label: '🧣 빨간 스카프' },
      { id: 'flower', label: '🌼 머리 들꽃' }
    ],
    patterns: [
      { id: 'classic', label: '기본 털색' },
      { id: 'dapple', label: '등 얼룩 무늬' },
      { id: 'stripe', label: '호랑이 줄무늬' },
      { id: 'heart', label: '하트 점박이' }
    ]
  };

  const SPEECH_LINES = {
    hit: ['으악 아파!!', '내 밥그릇!!', '감히 나를?!', '아이고 삭신이야!', '어딜 때려!'],
    slow: ['발이 안 떨어져…', '끈적거려!!', '백신 미리 맞을걸…'],
    armorBreak: ['모기 따가워!!', '방어막 깨졌다!', '피부가 간지러워!'],
    vaccine: ['아 따가워!!', '주사 싫어!!', '면역력 풀충전!!', '힘이 불끈!!'],
    lime: ['콜록! 눈 매워!', '하얘졌어!!', '소독 냄새 독해!'],
    barricade: ['든든하구만!', '못 지나오지롱!'],
    diagKit: ['약점 찾았다!', '저기만 때려!!'],
    sprayTruck: ['시원하다!!', '소독차 최고!!'],
    battleStart: ['지켜주마!', '밥값 하자!', '덤벼라 병균!', '우리 축사다!'],
    lineageStart: ['선조님 이름 걸고!!', '우량종축의 피가 끓는다!!', '전당 혈통 나가신다!!'],
    mutantStart: ['찌릿찌릿! 과가속 파워!!', '내가 바로 변이 소다!!', '원심력이 끓어오른다!!'],
    survive: ['오늘도 살았다!', '내일 여물 뭐야?', '더 튼튼해졌어!'],
    awaken3: ['🏅 3일 베테랑 각성!!', '항체 100% 완성!!'],
    awaken5: ['👑 5일 전설 종축 각성!!', '이 농장 에이스는 나!!'],
    synergy3: ['시너지 3중첩 폭발!!', '팀워크 최강이다!!'],
    upgrade: ['특식 최고야!!', '근육이 뙇!!']
  };

  function pickLine(cat) {
    const arr = SPEECH_LINES[cat] || SPEECH_LINES.hit;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function ivGrade(v) {
    if (v >= 12) return 'S';
    if (v >= 6) return 'A';
    if (v >= 0) return 'B';
    return 'C';
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function createEarTag(unitId, usedTags) {
    const pool = EAR_TAG_POOL[unitId] || EAR_TAG_POOL.cow_hanwoo;
    let num;
    let tries = 0;
    do {
      num = Math.floor(Math.random() * 900) + 10;
      tries++;
    } while (usedTags && usedTags.has(num) && tries < 50);
    if (usedTags) usedTags.add(num);
    return {
      tagCode: '#' + String(num).padStart(3, '0'),
      nickname: pool.names[Math.floor(Math.random() * pool.names.length)],
      trait: pool.traits[Math.floor(Math.random() * pool.traits.length)]
    };
  }

  // 가축 인스턴스 생성 (등급 · 변이 · 시너지 · 개체치 IV · 우량종축 혈통 계승 · 도감 자동 기록!)
  function createAllyInstance(unitId, slotIndex, usedTags, options) {
    const opts = options || {};
    const tpl = UNITS[unitId] || UNITS.cow_hanwoo;
    const tag = createEarTag(unitId, usedTags);
    const acc = COW_COSMETICS.accessories[Math.floor(Math.random() * COW_COSMETICS.accessories.length)];
    const pat = COW_COSMETICS.patterns[Math.floor(Math.random() * COW_COSMETICS.patterns.length)];

    const blueprint = CQ.Storage ? CQ.Storage.buildInheritanceBlueprint() : null;
    const inheritChance = opts.isStarter ? 1.0 : (opts.rarity === 'mutant' || opts.rarity === 'legend' ? 0.8 : 0.45);
    const isDescendant = !!(blueprint && Math.random() < inheritChance && !opts.isClone);

    let rarityId = opts.rarity || 'common';
    if (isDescendant && rarityId === 'common' && Math.random() < 0.5) rarityId = 'rare';
    const rarity = RARITIES[rarityId] || RARITIES.common;

    // 변이 개체 적용!
    let mutant = null;
    if (rarityId === 'mutant') {
      const matching = MUTANT_KEYS.filter((k) => MUTANTS[k].baseUnit === unitId);
      const chosenKey = opts.mutantId || (matching.length > 0 && Math.random() < 0.78
        ? matching[Math.floor(Math.random() * matching.length)]
        : MUTANT_KEYS[Math.floor(Math.random() * MUTANT_KEYS.length)]);
      mutant = MUTANTS[chosenKey];
    }

    const iv = {
      hp: isDescendant ? randInt(blueprint.ivFloor.hp, 18) : randInt(-10, 16),
      atk: isDescendant ? randInt(blueprint.ivFloor.atk, 18) : randInt(-10, 16),
      spd: isDescendant ? randInt(blueprint.ivFloor.spd, 14) : randInt(-8, 12)
    };

    const genes = [];
    if (isDescendant && blueprint.inheritedGenes.length > 0) {
      blueprint.inheritedGenes.forEach((g) => { if (GENES[g] && !genes.includes(g)) genes.push(g); });
    }
    const targetGenes = Math.max(genes.length, rarity.geneCount);
    let safe = 0;
    while (genes.length < targetGenes && safe < 25) {
      safe++;
      const g = GENE_KEYS[Math.floor(Math.random() * GENE_KEYS.length)];
      if (!genes.includes(g)) genes.push(g);
    }

    const finalAcc = (isDescendant && Math.random() < 0.72) ? blueprint.accessory : acc.id;
    const finalAccLabel = (finalAcc === blueprint?.accessory) ? blueprint.accessoryLabel : acc.label;
    const finalPat = (isDescendant && Math.random() < 0.72) ? blueprint.pattern : pat.id;
    const finalPatLabel = (finalPat === blueprint?.pattern) ? blueprint.patternLabel : pat.label;

    const synergy = opts.synergy || (mutant ? mutant.synergy : null) || tpl.defaultSynergy;

    let hpMult = rarity.statMult * (1 + iv.hp / 100) * (mutant ? mutant.hpMult : 1);
    let atkMult = rarity.statMult * (1 + iv.atk / 100) * (mutant ? mutant.atkMult : 1);
    let spdMult = (1 + iv.spd / 100) * (mutant ? mutant.spdMult : 1);
    let moveMult = 1.0;
    let defAdd = mutant ? mutant.defAdd : 0;

    if (genes.includes('iron_hide')) { defAdd += 4; hpMult *= 1.1; }
    if (genes.includes('mighty_horn')) { atkMult *= 1.18; }
    if (genes.includes('swift_hoof')) { spdMult *= 1.2; moveMult *= 1.15; }
    if (genes.includes('giant_frame')) { hpMult *= 1.24; }

    const maxHp = Math.round(tpl.maxHp * hpMult);
    const atk = Math.round(tpl.atk * atkMult);
    const def = Math.max(0, tpl.def + defAdd);
    const atkSpeed = +(tpl.atkSpeed * spdMult).toFixed(2);
    const moveSpeed = Math.round(tpl.moveSpeed * moveMult);

    const codexKey = mutant
      ? 'mutant_' + mutant.id
      : (rarityId === 'legend' ? 'legend_' + unitId : unitId);

    const ally = {
      uid: 'a_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      unitId: mutant ? mutant.baseUnit : unitId,
      name: tpl.name,
      role: mutant ? mutant.shortTag : tpl.role,
      roleIcon: tpl.roleIcon,
      synergy,
      mutantId: mutant ? mutant.id : null,
      mutantName: mutant ? mutant.name : null,
      mutantDesc: mutant ? mutant.desc : null,
      codexKey,
      tagCode: tag.tagCode,
      nickname: isDescendant ? blueprint.descendantName : tag.nickname,
      trait: tag.trait,
      rarity: rarity.id,
      rarityBadge: rarity.badge,
      genes,
      iv,
      generation: isDescendant ? blueprint.generation : 1,
      lineageText: isDescendant ? blueprint.lineageText : '초대 종축',
      isDescendant,
      isClone: !!opts.isClone,
      accessory: finalAcc,
      accessoryLabel: finalAccLabel,
      pattern: finalPat,
      patternLabel: finalPatLabel,
      daysSurvived: 1,
      tier: 1,
      slotIndex,
      maxHp,
      hp: maxHp,
      shield: 0,
      atk,
      def,
      atkSpeed,
      range: tpl.range,
      moveSpeed,
      attackType: tpl.attackType,
      x: 0,
      y: 0,
      cooldown: 0.3 + Math.random() * 0.25,
      hitFlash: 0,
      squash: 0.55,
      squashDir: 1,
      animPhase: Math.random() * Math.PI * 2,
      slowTimer: 0,
      armorBreakTimer: 0,
      vaccineTimer: 0,
      colostrumTimer: 0,
      splitUsed: false,
      cheatDeathUsed: false,
      antibodyStacks: 0,
      speech: null,
      speechTimer: 0,
      alive: true
    };

    // 도감 자동 해금!
    if (CQ.Storage && !opts.isClone) {
      ally.isNewDiscovery = CQ.Storage.recordDiscovery(ally);
    }
    return ally;
  }

  function applySurvivalDayGrowth(ally) {
    ally.daysSurvived += 1;
    const hpGain = Math.max(12, Math.round(ally.maxHp * 0.12));
    const atkGain = Math.max(3, Math.round(ally.atk * 0.1));
    ally.maxHp += hpGain;
    ally.atk += atkGain;
    ally.def += 1;
    ally.hp = Math.min(ally.maxHp, ally.hp + hpGain + Math.round(ally.maxHp * 0.5));

    let milestone = null;
    if (ally.daysSurvived === 3) milestone = '🏅 3일 베테랑 각성! (질병저항 50% · 피해 -10%)';
    else if (ally.daysSurvived === 5) milestone = '👑 5일 전설 종축 각성! (치명/회복 +30%)';
    return { hpGain, atkGain, defGain: 1, milestone };
  }

  // 전장 생존 아군 기준 유전자 시너지 카운트 계산
  function computeSynergies(allies) {
    const counts = { frenzy: 0, colostrum: 0, fortress: 0, swarm: 0 };
    allies.forEach((a) => {
      if (a.alive && !a.isClone && a.synergy && counts[a.synergy] !== undefined) {
        counts[a.synergy] += 1;
      }
    });
    return counts;
  }

  CQ.DATA = {
    MAX_FLOORS,
    RARITIES,
    SYNERGIES,
    GENES,
    UNITS,
    MUTANTS,
    CODEX_ENTRIES,
    TUBES,
    REWARD_TUBE_POOL,
    RELICS,
    DISEASES,
    EVENTS,
    INTERVENTIONS,
    OFFICER_LINES,
    createStarterDeck,
    generateOperationMap,
    buildFloorEnemies,
    pickRandomIntervention,
    createAllyInstance,
    applySurvivalDayGrowth,
    computeSynergies,
    ivGrade,
    pickLine
  };
})(window.CQ);
