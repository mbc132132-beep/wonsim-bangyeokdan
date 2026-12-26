/* 원심방역단 — 게임 데이터 테이블 (레어 등급, 개체치 IV, 유전 형질, 생존 각성, 6웨이브, 5종 긴급방역) */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  const MAX_WAVES = 6;

  // 레어 등급 정의 (⬜일반 / 🟦우수 / 🟨특급 레어)
  const RARITIES = {
    common: {
      id: 'common',
      label: '일반',
      badge: '⬜ 일반',
      statMult: 1.0,
      geneCount: 0,
      color: '#64748b',
      ringColor: null,
      pillClass: 'bg-slate-200 text-slate-700 border-slate-400'
    },
    rare: {
      id: 'rare',
      label: '우수',
      badge: '🟦 우수',
      statMult: 1.15,
      geneCount: 1,
      color: '#0284c7',
      ringColor: '#38bdf8',
      pillClass: 'bg-sky-100 text-sky-900 border-sky-400'
    },
    legend: {
      id: 'legend',
      label: '특급 레어',
      badge: '👑 특급',
      statMult: 1.32,
      geneCount: 2,
      color: '#d97706',
      ringColor: '#facc15',
      pillClass: 'bg-amber-200 text-amber-950 border-amber-500'
    }
  };

  // 우성 유전 형질 8종 (전투 및 우량종축 계승에 직접 반영!)
  const GENES = {
    iron_hide: { id: 'iron_hide', icon: '🛡️', name: '강철 가죽', desc: '방어 +4 · 최대체력 +10%' },
    mighty_horn: { id: 'mighty_horn', icon: '💥', name: '우람한 힘', desc: '공격/회복 +18%' },
    swift_hoof: { id: 'swift_hoof', icon: '⚡', name: '번개 발걸음', desc: '공속 +20% · 이속 +15%' },
    colostrum_gene: { id: 'colostrum_gene', icon: '🥛', name: '황금 체질', desc: '전투 보호막 +35 · 초당 재생' },
    antibody_plus: { id: 'antibody_plus', icon: '💉', name: '선천 항체', desc: '질병 디버프 시간 -40%' },
    crit_spirit: { id: 'crit_spirit', icon: '🔥', name: '투지 폭발', desc: '25% 확률 치명타 1.5×' },
    giant_frame: { id: 'giant_frame', icon: '💪', name: '우량 체구', desc: '최대체력 +24%' },
    lucky_aura: { id: 'lucky_aura', icon: '🍀', name: '복덩이 혈통', desc: '웨이브 회복 +15% · 방어 +2' }
  };

  const GENE_KEYS = Object.keys(GENES);

  const EAR_TAG_POOL = {
    cow_hanwoo: {
      names: ['누렁이', '황소돌', '뚝심이', '우직이', '여물왕', '덕팔이', '춘식이', '장군소'],
      traits: ['주사기 무서워함', '여물만 보면 돌진', '뿔 관리에 진심', '낮잠 14시간', '소금 핥기 장인', '코뚜레 자부심']
    },
    cow_holstein: {
      names: ['얼룩이', '우유통', '젖순이', '바둑소', '밀크짱', '초유맘', '복순이', '점박이'],
      traits: ['초유 인심 후함', '클래식 음악 좋아함', '파리 쫓기 달인', '점박이 개수 민감', '우유 온도 깐깐함', '느긋한 평화주의']
    },
    cow_black: {
      names: ['까망이', '흑우짱', '탄소씨', '먹물이', '불도저', '흑기사', '연탄이', '돌쇠'],
      traits: ['성격 급함', '사료 그릇 뺏기면 폭주', '눈빛으로 제압', '운동 중독', '뒷발차기 3단', '밤에 안 보임']
    },
    pig_pink: {
      names: ['뚱순이', '분홍이', '꿀꿀이', '배불뚝', '복돼지', '만두', '호빵이', '돼지꿈'],
      traits: ['밥부터 찾음', '배로 다 막음', '간식 냄새 3km 감지', '진흙목욕 애호가', '코골이 90데시벨', '굴러다니는 게 편함']
    },
    pig_black: {
      names: ['흑돼지', '털북숭', '까칠이', '제주킹', '돌하르방', '숯불이', '삐죽이', '맹수꿀'],
      traits: ['등털에 자부심', '밥그릇 건드리면 큰일', '고집불통', '제주 바람 맞고 큼', '의외로 깔끔쟁이', '한 성질 함']
    },
    pig_mini: {
      names: ['미니미', '콩알이', '쪼꼬미', '점돌이', '호다닥', '꿀쪼꼬', '방울이', '번개꿀'],
      traits: ['가만히 못 있음', '1초에 3번 꿀꿀', '작다고 무시하면 묾', '밥알 줍기 천재', '신발끈 좋아함', '호기심 대마왕']
    },
    chicken_native: {
      names: ['토종이', '장닭킹', '붉은벼슬', '꼬꼬댁', '마당쇠', '새벽벨', '날쌘닭', '구구단'],
      traits: ['새벽 4시 기상', '모자 건드리면 화냄', '동네 서열 1위', '부리 저격수', '지렁이 감별사', '날개짓 허세']
    },
    chicken_broiler: {
      names: ['하양이', '백숙아님', '통통닭', '솜뭉치', '묵직이', '구름닭', '떡대닭', '포동이'],
      traits: ['치킨 얘기 금지', '움직이기 귀찮음', '가슴근육 탄탄', '모이통 옆이 집', '깃털 보송보송', '앉으면 안 일어남']
    },
    chicken_chick: {
      names: ['삐약이', '노랑이', '병아리', '쪼쪼', '계란말이', '단무지', '삐삐', '햇살이'],
      traits: ['형아 껌딱지', '다같이 몰려다님', '작지만 매운맛', '모이 1알로 배부름', '무서운 게 없음', '삐약삐약 시끄러움']
    }
  };

  const COSMETICS = {
    cow: {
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
    },
    pig: {
      accessories: [
        { id: 'overalls', label: '👖 파란 멜빵옷' },
        { id: 'vest', label: '🦺 형광 방역조끼' },
        { id: 'striped_shirt', label: '👕 줄무늬 티셔츠' },
        { id: 'sunglasses', label: '🕶️ 까만 선글라스' },
        { id: 'ribbon', label: '🎀 귀 리본' }
      ],
      patterns: [
        { id: 'classic', label: '기본 피부' },
        { id: 'belly_patch', label: '배 얼룩 무늬' },
        { id: 'spots', label: '점박이 무늬' },
        { id: 'saddle', label: '허리띠 무늬' }
      ]
    },
    chicken: {
      accessories: [
        { id: 'cap', label: '🧢 야구모자' },
        { id: 'straw_hat', label: '👒 밀짚모자' },
        { id: 'helmet', label: '⛑️ 방역 안전모' },
        { id: 'bowtie', label: '🎀 빨간 나비넥타이' },
        { id: 'mini_crown', label: '👑 미니 왕관' }
      ],
      patterns: [
        { id: 'classic', label: '기본 깃털' },
        { id: 'speckled', label: '알록달록 점깃' },
        { id: 'barred', label: '줄무늬 깃털' },
        { id: 'fluffy', label: '복슬 솜털' }
      ]
    }
  };

  const SPEECH_LINES = {
    hit: ['으악 아파!!', '내 밥그릇!!', '감히 나를?!', '아이고 삭신이야!', '털 빠진다!!', '어딜 때려!', '엄마야!!'],
    slow: ['발이 안 떨어져…', '끈적거려!!', '아이고 무거워…', '슬로우 모션…'],
    armorBreak: ['방어막 깨졌다!', '피부가 간지러워!', '윽, 튼튼했는데!'],
    poison: ['배가 꾸르륵…', '속이 안 좋아!!', '화장실 급해!!', '독하다 독해!'],
    confuse: ['여긴 어디…?', '어지러워 빙글~', '내가 닭인가 소인가', '눈이 핑핑!'],
    vaccine: ['아 따가워!!', '주사 싫어!!', '으악 엉덩이!!', '힘이 불끈!!', '면역력 풀충전!'],
    lime: ['콜록! 눈 매워!', '하얘졌어!!', '재채기 나온다 엣취!', '소독 냄새 독해!'],
    barricade: ['든든하구만!', '못 지나오지롱!', '통제선 최고!'],
    diagKit: ['약점 찾았다!', '저기만 때려!!', '방역사님 최고!'],
    sprayTruck: ['시원하다!!', '병균 다 날아갔네!', '소독차 짱!!'],
    colostrum: ['초유 맛있다~', '기운이 펄펄!', '우유 파워!'],
    battleStart: ['지켜주마!', '밥값 하자!', '덤벼라 병균!', '우리 축사다!', '오늘도 무사히!'],
    lineageStart: ['선조님 이름 걸고!!', '우량종축의 피가 끓는다!!', '전당 혈통 나가신다!!', '가문의 영광을 위해!!'],
    survive: ['오늘도 살았다!', '내일 밥 뭐야?', '별거 아니네~', '더 튼튼해졌어!'],
    awaken3: ['질병쯤이야! 베테랑 각성!!', '항체 100% 완성!!'],
    awaken5: ['전설 종축 각성!!', '내가 이 농장 에이스다!!'],
    upgrade: ['특식 맛있다!!', '근육이 뙇!!', '더 튼튼해짐!'],
    forfeitTrain: ['특식 최고야!!', '열심히 먹자!', '힘이 솟아난다!']
  };

  const OFFICER_LINES = {
    lime: '가축위생방역지원본부 출동! 농장 입구 생석회 도포는 기본!',
    vaccine: '방역본부 긴급 백신! 예방접종으로 전염병을 차단합니다!',
    barricade: '방역본부 초동 통제! 의심 발생 시 즉시 이동중지!',
    diag_kit: '방역본부 현장 예찰! 의심축 발견 시 즉시 1588-4060 신고!',
    spray_truck: '방역본부 거점 소독! 농장 출입 차량 소독을 철저히!',
    auto_support: '가축위생방역지원본부 긴급 지원! 의심축 신고는 1588-4060!'
  };

  const FARMS = {
    cow: {
      id: 'cow',
      name: '소 농가',
      subname: '한우·젖소 목장',
      emoji: '🐮',
      soundLabel: '모모모모모',
      gridRows: 3,
      gridCols: 2,
      starterUnits: ['cow_hanwoo'],
      themeColor: '#b45309',
      accentBg: '#fef3c7',
      traitTitle: '소수 정예(6칸) · 초유 회복',
      traitDesc: '소수 정예 6칸 목장! 젖소 추출 시 로터에 회복용 초유(初乳) 발동 + 전투 보호막 부여.',
      units: ['cow_hanwoo', 'cow_holstein', 'cow_black'],
      diseases: ['fmd', 'lumpy'],
      midBossDisease: 'lumpy_midboss',
      bossDisease: 'fmd_boss',
      fieldTint: '#e9e3ce',
      fenceColor: '#92400e',
      enemyScale: 1.0
    },
    pig: {
      id: 'pig',
      name: '돼지 농가',
      subname: '청정 양돈장',
      emoji: '🐷',
      soundLabel: '꿀꿀꿀꿀꿀',
      gridRows: 3,
      gridCols: 3,
      starterUnits: ['pig_pink', 'pig_mini'],
      themeColor: '#be185d',
      accentBg: '#fce7f3',
      traitTitle: '중규모(9칸) · 고속 폐기 소각',
      traitDesc: '9칸 양돈장! 고속 회전 시 바깥 폐기 링으로 튕긴 바이러스당 적 전체 소각 피해 기본 발동.',
      units: ['pig_pink', 'pig_black', 'pig_mini'],
      diseases: ['asf', 'ped'],
      midBossDisease: 'ped_midboss',
      bossDisease: 'asf_boss',
      fieldTint: '#eadfd8',
      fenceColor: '#9d174d',
      enemyScale: 1.15
    },
    chicken: {
      id: 'chicken',
      name: '닭 농가',
      subname: '황금 양계장',
      emoji: '🐔',
      soundLabel: '꼬꼬꼬꼬꼬',
      gridRows: 4,
      gridCols: 3,
      starterUnits: ['chicken_broiler', 'chicken_native', 'chicken_chick'],
      themeColor: '#ca8a04',
      accentBg: '#fef9c3',
      traitTitle: '대규모 물량(12칸) · 안쪽 링 시너지',
      traitDesc: '12칸 양계장! 🪶가벼운 샘플이 많아 안쪽 링 결집 시 위력 +25% & 추가 출격!',
      units: ['chicken_native', 'chicken_broiler', 'chicken_chick'],
      diseases: ['ai', 'newcastle'],
      midBossDisease: 'newcastle_midboss',
      bossDisease: 'ai_boss',
      fieldTint: '#efe9cf',
      fenceColor: '#a16207',
      enemyScale: 1.25
    }
  };

  const UNITS = {
    cow_hanwoo: {
      id: 'cow_hanwoo', farm: 'cow', name: '누렁이 한우', role: '전열 탱커', roleIcon: '🛡️',
      weight: 'heavy', maxHp: 255, atk: 22, def: 8, atkSpeed: 0.9, range: 46, moveSpeed: 38,
      attackType: 'melee', spawnCount: 1,
      desc: '묵직한 🪨대형 한우 탱커! 저속(⚡1)으로 안전 확보, 고속(⚡2) 시 폐기 위험.'
    },
    cow_holstein: {
      id: 'cow_holstein', farm: 'cow', name: '얼룩이 젖소', role: '후열 힐러', roleIcon: '💚',
      weight: 'light', maxHp: 150, atk: 27, def: 3, atkSpeed: 0.78, range: 240, moveSpeed: 32,
      attackType: 'heal', spawnCount: 1,
      desc: '다친 아군에게 우유 회복탄 발사! 추출 시 로터에 초유(初乳) 효과 발동.'
    },
    cow_black: {
      id: 'cow_black', farm: 'cow', name: '까만 흑우', role: '근접 딜러', roleIcon: '⚔️',
      weight: 'medium', maxHp: 178, atk: 38, def: 5, atkSpeed: 1.05, range: 50, moveSpeed: 48,
      attackType: 'melee', spawnCount: 1,
      desc: '강력한 박치기로 병균을 분쇄하는 든든한 근접 딜러.'
    },

    pig_pink: {
      id: 'pig_pink', farm: 'pig', name: '분홍 뚱돼지', role: '전열 탱커', roleIcon: '🛡️',
      weight: 'heavy', maxHp: 235, atk: 20, def: 7, atkSpeed: 0.85, range: 44, moveSpeed: 36,
      attackType: 'melee', spawnCount: 1,
      desc: '🪨무거운 뱃살 방패 탱커! 저속(⚡1)으로 안전하게 뽑아 앞열을 세우세요.'
    },
    pig_black: {
      id: 'pig_black', farm: 'pig', name: '제주 흑돼지', role: '강력 딜러', roleIcon: '💥',
      weight: 'medium', maxHp: 155, atk: 36, def: 4, atkSpeed: 0.98, range: 48, moveSpeed: 50,
      attackType: 'melee', spawnCount: 1,
      desc: '삐죽 선 등털과 강력한 돌진으로 병균을 들이받는 양돈장 에이스.'
    },
    pig_mini: {
      id: 'pig_mini', farm: 'pig', name: '얼룩 미니피그', role: '2마리 연타', roleIcon: '⚡',
      weight: 'light', maxHp: 102, atk: 14, def: 2, atkSpeed: 2.1, range: 44, moveSpeed: 64,
      attackType: 'melee', spawnCount: 2,
      desc: '2마리 동시 출격! 고속(⚡2) 안쪽 링 시너지 + 특급 레어 확률 대폭 상승!'
    },

    chicken_broiler: {
      id: 'chicken_broiler', farm: 'chicken', name: '하얀 육계', role: '전열 탱커', roleIcon: '🛡️',
      weight: 'heavy', maxHp: 215, atk: 17, def: 6, atkSpeed: 0.9, range: 44, moveSpeed: 36,
      attackType: 'melee', spawnCount: 1,
      desc: '🪨묵직한 가슴근육 탱커! 고속(⚡2) 회전 시 바깥 링으로 폐기될 수 있습니다.'
    },
    chicken_native: {
      id: 'chicken_native', farm: 'chicken', name: '갈색 토종닭', role: '원거리 딜러', roleIcon: '🎯',
      weight: 'medium', maxHp: 112, atk: 23, def: 2, atkSpeed: 1.25, range: 195, moveSpeed: 46,
      attackType: 'ranged', spawnCount: 2,
      desc: '2마리씩 출격해 모이탄으로 멀리서 병균을 저격하는 토종닭.'
    },
    chicken_chick: {
      id: 'chicken_chick', farm: 'chicken', name: '노란 병아리', role: '3마리 물량', roleIcon: '🐣',
      weight: 'light', maxHp: 74, atk: 14, def: 1, atkSpeed: 1.6, range: 98, moveSpeed: 58,
      attackType: 'ranged', spawnCount: 3,
      desc: '추출 시 3마리 동시 출격! 고속(⚡2) 안쪽 링 결집 시 수와 레어 등급 대폭 증폭.'
    }
  };

  const DISEASES = {
    fmd: {
      id: 'fmd', name: '구제역', shortName: '구제역',
      color: '#a855f7', darkColor: '#581c87',
      hp: 122, atk: 18, def: 3, atkSpeed: 0.92, range: 42, moveSpeed: 37,
      effect: 'slow', effectLabel: '피격 시 이속·공속 둔화', radius: 16
    },
    lumpy: {
      id: 'lumpy', name: '럼피스킨', shortName: '럼피스킨',
      color: '#84cc16', darkColor: '#365314',
      hp: 152, atk: 20, def: 5, atkSpeed: 0.82, range: 44, moveSpeed: 31,
      effect: 'armorBreak', effectLabel: '피격 시 방어력 감소', radius: 18
    },
    lumpy_midboss: {
      id: 'lumpy_midboss', name: '중간보스 · 럼피스킨 변이체', shortName: '럼피 보스',
      color: '#65a30d', darkColor: '#1a2e05',
      hp: 340, atk: 26, def: 6, atkSpeed: 0.88, range: 50, moveSpeed: 29,
      effect: 'armorBreak', effectLabel: '강력 방어 파괴 · 유물 드랍 보스', radius: 24, isBoss: true
    },
    fmd_boss: {
      id: 'fmd_boss', name: '최종보스 · 대유행 구제역 대왕', shortName: '구제역 대왕',
      color: '#9333ea', darkColor: '#3b0764',
      hp: 620, atk: 35, def: 7, atkSpeed: 0.95, range: 56, moveSpeed: 28,
      effect: 'slow', effectLabel: '광역 둔화 · 최종 보스', radius: 29, isBoss: true
    },

    asf: {
      id: 'asf', name: '아프리카돼지열병', shortName: 'ASF',
      color: '#ef4444', darkColor: '#7f1d1d',
      hp: 112, atk: 27, def: 3, atkSpeed: 1.28, range: 42, moveSpeed: 55,
      effect: 'fastCrit', effectLabel: '초고속 이동 · 고화력 치명타', radius: 16
    },
    ped: {
      id: 'ped', name: '유행성설사', shortName: 'PED',
      color: '#22c55e', darkColor: '#14532d',
      hp: 126, atk: 16, def: 3, atkSpeed: 0.98, range: 95, moveSpeed: 37,
      effect: 'poison', effectLabel: '지속 독 피해(DoT)', radius: 16
    },
    ped_midboss: {
      id: 'ped_midboss', name: '중간보스 · 맹독 PED 군집', shortName: 'PED 보스',
      color: '#16a34a', darkColor: '#052e16',
      hp: 330, atk: 24, def: 5, atkSpeed: 1.0, range: 105, moveSpeed: 31,
      effect: 'poison', effectLabel: '강력 독성 살포 · 유물 드랍 보스', radius: 24, isBoss: true
    },
    asf_boss: {
      id: 'asf_boss', name: '최종보스 · 슈퍼 ASF 군주', shortName: 'ASF 군주',
      color: '#dc2626', darkColor: '#450a0a',
      hp: 600, atk: 40, def: 6, atkSpeed: 1.2, range: 54, moveSpeed: 44,
      effect: 'fastCrit', effectLabel: '초고속 돌진 · 치명 화력 최종 보스', radius: 29, isBoss: true
    },

    ai: {
      id: 'ai', name: '고병원성 AI', shortName: '고병원성 AI',
      color: '#f43f5e', darkColor: '#881337',
      hp: 112, atk: 20, def: 2, atkSpeed: 0.98, range: 115, moveSpeed: 40,
      effect: 'aoe', effectLabel: '광역 폭발 피해', radius: 17
    },
    newcastle: {
      id: 'newcastle', name: '뉴캐슬병', shortName: '뉴캐슬병',
      color: '#eab308', darkColor: '#713f12',
      hp: 120, atk: 17, def: 3, atkSpeed: 1.02, range: 76, moveSpeed: 44,
      effect: 'confuse', effectLabel: '잠시 혼란 유발', radius: 16
    },
    newcastle_midboss: {
      id: 'newcastle_midboss', name: '중간보스 · 뉴캐슬 폭풍체', shortName: '뉴캐슬 보스',
      color: '#ca8a04', darkColor: '#422006',
      hp: 345, atk: 24, def: 5, atkSpeed: 1.05, range: 95, moveSpeed: 35,
      effect: 'confuse', effectLabel: '연쇄 혼란 · 유물 드랍 보스', radius: 24, isBoss: true
    },
    ai_boss: {
      id: 'ai_boss', name: '최종보스 · 고병원성 AI 킹', shortName: 'AI 킹',
      color: '#e11d48', darkColor: '#4c0519',
      hp: 630, atk: 32, def: 6, atkSpeed: 1.0, range: 128, moveSpeed: 32,
      effect: 'aoe', effectLabel: '광역 대폭발 · 최종 보스', radius: 29, isBoss: true
    }
  };

  function isBossWave(waveNum) {
    return waveNum === 2 || waveNum === 4 || waveNum === MAX_WAVES;
  }

  function buildWaveEnemies(farmId, waveNum) {
    const farm = FARMS[farmId];
    const [d1, d2] = farm.diseases;
    const midBoss = farm.midBossDisease;
    const boss = farm.bossDisease;
    const list = [];
    const scale = (1 + (waveNum - 1) * 0.2) * (farm.enemyScale || 1.0);
    const extraSwarm = farmId === 'chicken' ? 2 : (farmId === 'pig' ? 1 : 0);

    if (waveNum === 1) {
      list.push(d1, d1, d2);
      for (let i = 0; i < extraSwarm; i++) list.push(d1);
    } else if (waveNum === 2) {
      list.push(midBoss, d1, d2);
      for (let i = 0; i < extraSwarm; i++) list.push(d2);
    } else if (waveNum === 3) {
      list.push(d1, d1, d2, d2, d1);
      for (let i = 0; i < extraSwarm; i++) list.push(d2);
    } else if (waveNum === 4) {
      list.push(midBoss, d1, d1, d2, d2);
      for (let i = 0; i < extraSwarm; i++) list.push(d1);
    } else if (waveNum === 5) {
      list.push(d1, d2, d1, d2, d1, d2, d1);
      for (let i = 0; i < extraSwarm; i++) list.push(d2);
    } else {
      list.push(boss, d1, d1, d2, d2, d1);
      for (let i = 0; i < extraSwarm; i++) list.push(d2);
    }

    return list.map((diseaseId, idx) => {
      const tpl = DISEASES[diseaseId];
      const maxHp = Math.round(tpl.hp * scale);
      return {
        uid: 'e_' + waveNum + '_' + idx + '_' + Math.random().toString(36).slice(2, 6),
        diseaseId,
        name: tpl.name,
        shortName: tpl.shortName,
        isBoss: !!tpl.isBoss,
        maxHp,
        hp: maxHp,
        atk: Math.round(tpl.atk * (1 + (waveNum - 1) * 0.12)),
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

  const MODULES = [
    {
      id: 'heavy_metal', name: '중금속 응집제', icon: '🧪', tag: '방역 안정',
      desc: '모든 바이러스에 🪨무거움 속성을 부여해 고속 회전 시 100% 바깥 링으로 폐기합니다.',
      color: 'from-slate-700 to-indigo-800'
    },
    {
      id: 'outer_incinerator', name: '외곽 폐기 소각로', icon: '🔥', tag: '광역 소각',
      desc: '바깥 폐기 링으로 튕겨 나간 샘플 1개당 다가올 적 전체에 28 소각 피해를 입힙니다.',
      color: 'from-orange-600 to-red-700'
    },
    {
      id: 'ultralight_bomb', name: '초경량 소독폭탄', icon: '🎈', tag: '딜레마 파괴',
      desc: '🔥고압 소독폭탄을 🪶가벼움으로 개조! 고속 회전 시 안쪽 링으로 결집되어 위력이 대폭 강화됩니다.',
      color: 'from-sky-600 to-blue-700'
    },
    {
      id: 'wide_pipette', name: '광폭 추출 피펫', icon: '🔬', tag: '추출 확장',
      desc: '12시 파란 추출 부채꼴을 90° → 135°로 확장해 한 번의 회전으로 더 많이 추출합니다.',
      color: 'from-cyan-600 to-teal-700'
    },
    {
      id: 'inner_clone', name: '안쪽 링 클론 배양', icon: '🧬', tag: '물량 폭발',
      desc: '안쪽 링에서 추출된 가축을 2배로 복제 소환합니다! (만석 시 아군 강력 강화)',
      color: 'from-emerald-600 to-green-700'
    },
    {
      id: 'turbo_motor', name: '터보 발전기', icon: '⚡', tag: '전력 +1',
      desc: '매 웨이브마다 지급되는 방역 전력(⚡)이 +1 영구 증가합니다.',
      color: 'from-amber-500 to-orange-600'
    }
  ];

  const INTERVENTIONS = {
    lime: {
      id: 'lime', name: '생석회 광역 소독', icon: '🚿',
      shortDesc: '지정 범위 적 둔화 50% + 5.5초 지속 소독 피해',
      radius: 82, duration: 5.5, color: '#f8fafc',
      btnGrad: 'from-slate-100 to-slate-300 text-slate-900 border-white',
      hint: '적들이 모인 전장 위치를 터치해 방역사를 출동시키세요!'
    },
    vaccine: {
      id: 'vaccine', name: '긴급 링 백신', icon: '💉',
      shortDesc: '주변 아군 45% 회복 + 5.5초 질병 면역·공격 1.5배',
      radius: 90, duration: 5.5, color: '#34d399',
      btnGrad: 'from-emerald-300 to-teal-500 text-slate-950 border-emerald-100',
      hint: '아군 가축 주변을 터치해 방역사 백신 접종!'
    },
    barricade: {
      id: 'barricade', name: '이동중지 통제선', icon: '🚧',
      shortDesc: '전장 중앙에 5.5초간 노란 방역 통제선 설치 (적 차단)',
      radius: 36, duration: 5.5, color: '#facc15',
      btnGrad: 'from-yellow-300 to-amber-500 text-slate-950 border-yellow-100',
      hint: '전장 중앙 부근을 터치해 이동중지 통제선 설치!'
    },
    diag_kit: {
      id: 'diag_kit', name: '현장 간이진단키트', icon: '🔬',
      shortDesc: '지정 범위 적 정밀 예찰 → 2초 경직 + 방어 0 · 피해 1.6배',
      radius: 88, duration: 5.5, color: '#38bdf8',
      btnGrad: 'from-sky-300 to-blue-500 text-slate-950 border-sky-100',
      hint: '적 핵심/보스 위치를 터치해 약점을 노출하세요!'
    },
    spray_truck: {
      id: 'spray_truck', name: '거점 소독차 고압 분무', icon: '🚚',
      shortDesc: '전장 전체 적 강력 넉백 + 광역 38 피해 + 아군 디버프 해제',
      radius: 120, duration: 1.6, color: '#60a5fa',
      btnGrad: 'from-indigo-300 to-blue-600 text-white border-indigo-100',
      hint: '전장 아무 곳이나 터치해 거점 소독 고압 분무 출동!'
    }
  };

  const INTERVENTION_KEYS = Object.keys(INTERVENTIONS);

  function pickRandomIntervention(lastId) {
    const candidates = INTERVENTION_KEYS.filter((k) => k !== lastId);
    const pool = candidates.length > 0 ? candidates : INTERVENTION_KEYS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function createEarTag(unitId, usedTags) {
    const pool = EAR_TAG_POOL[unitId] || { names: ['가축이'], traits: ['열심히 싸움'] };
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

  function pickCosmetics(farmId) {
    const pool = COSMETICS[farmId] || COSMETICS.cow;
    const acc = pool.accessories[Math.floor(Math.random() * pool.accessories.length)];
    const pat = pool.patterns[Math.floor(Math.random() * pool.patterns.length)];
    return {
      accessory: acc.id,
      accessoryLabel: acc.label,
      pattern: pat.id,
      patternLabel: pat.label
    };
  }

  function pickLine(category) {
    const arr = SPEECH_LINES[category] || SPEECH_LINES.hit;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // 회전 모드별 레어 등급 추첨!
  // low(⚡1, 저위험·저보상): 일반 72% / 우수 25% / 특급 3%
  // high(⚡2, 고위험·고보상): 특급 55% / 우수 40% / 일반 5%
  function rollRarity(sourceMode) {
    const r = Math.random();
    if (sourceMode === 'high') {
      if (r < 0.55) return 'legend';
      if (r < 0.95) return 'rare';
      return 'common';
    }
    if (sourceMode === 'starter') {
      return r < 0.35 ? 'rare' : 'common';
    }
    // low (⚡1)
    if (r < 0.03) return 'legend';
    if (r < 0.28) return 'rare';
    return 'common';
  }

  function ivGrade(val) {
    if (val >= 12) return 'S';
    if (val >= 6) return 'A';
    if (val >= 0) return 'B';
    return 'C';
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // 가축 인스턴스 생성 (레어 등급 + 개체치 IV + 유전 형질 + 우량종축 혈통 계승!)
  function createAllyInstance(unitId, slotIndex, usedTags, options) {
    const opts = typeof options === 'number' ? { bonusMult: options } : (options || {});
    const tpl = UNITS[unitId];
    const mult = opts.bonusMult || 1;
    const sourceMode = opts.sourceMode || 'low'; // 'starter' | 'low' | 'high'
    const tag = createEarTag(unitId, usedTags);
    const cos = pickCosmetics(tpl.farm);

    // 1) 명예의 전당 혈통 계승 체크!
    const blueprint = CQ.Storage ? CQ.Storage.buildInheritanceBlueprint(tpl.farm) : null;
    const inheritChance = sourceMode === 'starter' ? 1.0 : (sourceMode === 'high' ? 0.85 : 0.45);
    const isDescendant = !!(blueprint && Math.random() < inheritChance);

    // 2) 레어 등급 결정 (후손이거나 고속 과농축이면 더 높은 등급 기대!)
    let rarityId = opts.forceRarity || rollRarity(sourceMode);
    if (isDescendant && rarityId === 'common' && Math.random() < 0.55) {
      rarityId = 'rare';
    }
    const rarity = RARITIES[rarityId] || RARITIES.common;

    // 3) 개체치 IV (체력/공격 ±14%, 공속 -8~+12%, 후손은 우성 하한선 보정!)
    const iv = {
      hp: isDescendant ? randInt(blueprint.ivFloor.hp, 18) : randInt(-12, 16),
      atk: isDescendant ? randInt(blueprint.ivFloor.atk, 18) : randInt(-12, 16),
      spd: isDescendant ? randInt(blueprint.ivFloor.spd, 14) : randInt(-8, 12)
    };

    // 4) 유전 형질 부여 (부모 우성인자 우선 계승 + 등급 수만큼 랜덤 추가)
    const genes = [];
    if (isDescendant && blueprint.inheritedGenes.length > 0) {
      blueprint.inheritedGenes.forEach((g) => {
        if (GENES[g] && !genes.includes(g)) genes.push(g);
      });
    }
    const targetGeneCount = Math.max(genes.length, rarity.geneCount);
    let safety = 0;
    while (genes.length < targetGeneCount && safety < 30) {
      safety++;
      const g = GENE_KEYS[Math.floor(Math.random() * GENE_KEYS.length)];
      if (!genes.includes(g)) genes.push(g);
    }

    // 5) 악세사리·무늬 계승 (후손은 선조의 특징적 외형을 물려받음!)
    const finalAccessory = (isDescendant && Math.random() < 0.72) ? blueprint.accessory : cos.accessory;
    const finalAccessoryLabel = (finalAccessory === blueprint?.accessory) ? blueprint.accessoryLabel : cos.accessoryLabel;
    const finalPattern = (isDescendant && Math.random() < 0.72) ? blueprint.pattern : cos.pattern;
    const finalPatternLabel = (finalPattern === blueprint?.pattern) ? blueprint.patternLabel : cos.patternLabel;

    // 6) 스탯 최종 계산 (기본 * 등급 * 회전보너스 * 개체치 IV * 유전 형질!)
    let hpMult = mult * rarity.statMult * (1 + iv.hp / 100);
    let atkMult = mult * rarity.statMult * (1 + iv.atk / 100);
    let spdMult = 1 + iv.spd / 100;
    let moveMult = 1.0;
    let defAdd = 0;

    if (genes.includes('iron_hide')) { defAdd += 4; hpMult *= 1.1; }
    if (genes.includes('mighty_horn')) { atkMult *= 1.18; }
    if (genes.includes('swift_hoof')) { spdMult *= 1.2; moveMult *= 1.15; }
    if (genes.includes('giant_frame')) { hpMult *= 1.24; }
    if (genes.includes('lucky_aura')) { defAdd += 2; }

    const maxHp = Math.round(tpl.maxHp * hpMult);
    const atk = Math.round(tpl.atk * atkMult);
    const def = tpl.def + defAdd;
    const atkSpeed = +(tpl.atkSpeed * spdMult).toFixed(2);
    const moveSpeed = Math.round(tpl.moveSpeed * moveMult);

    return {
      uid: 'a_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      unitId,
      farm: tpl.farm,
      name: tpl.name,
      role: tpl.role,
      roleIcon: tpl.roleIcon,
      weight: tpl.weight,
      tagCode: tag.tagCode,
      nickname: isDescendant ? blueprint.descendantName : tag.nickname,
      trait: tag.trait,
      rarity: rarity.id,
      rarityLabel: rarity.label,
      rarityBadge: rarity.badge,
      genes,
      iv,
      generation: isDescendant ? blueprint.generation : 1,
      lineageText: isDescendant ? blueprint.lineageText : '초대 종축',
      isDescendant,
      accessory: finalAccessory,
      accessoryLabel: finalAccessoryLabel,
      pattern: finalPattern,
      patternLabel: finalPatternLabel,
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
      poisonTimer: 0,
      poisonTick: 0,
      confuseTimer: 0,
      vaccineTimer: 0,
      colostrumTimer: 0,
      speech: null,
      speechTimer: 0,
      alive: true
    };
  }

  // 생존 1일차 누적 베네핏 & 3일차/5일차 각성 적용!
  function applySurvivalDayGrowth(ally) {
    ally.daysSurvived += 1;
    const hpGain = Math.max(10, Math.round(ally.maxHp * 0.12));
    const atkGain = Math.max(2, Math.round(ally.atk * 0.10));
    ally.maxHp += hpGain;
    ally.atk += atkGain;
    ally.def += 1;

    const healRatio = ally.genes && ally.genes.includes('lucky_aura') ? 0.65 : 0.5;
    ally.hp = Math.min(ally.maxHp, ally.hp + hpGain + Math.round(ally.maxHp * healRatio));

    let milestone = null;
    if (ally.daysSurvived === 3) {
      milestone = '🏅 3일차 베테랑 각성! (질병저항 50% · 피해감소 10%)';
    } else if (ally.daysSurvived === 5) {
      milestone = '👑 5일차 전설 종축 각성! (치명타/회복 +30%)';
    }
    return { hpGain, atkGain, defGain: 1, milestone };
  }

  CQ.DATA = {
    MAX_WAVES,
    RARITIES,
    GENES,
    FARMS,
    UNITS,
    DISEASES,
    MODULES,
    INTERVENTIONS,
    INTERVENTION_KEYS,
    SPEECH_LINES,
    OFFICER_LINES,
    isBossWave,
    buildWaveEnemies,
    pickRandomIntervention,
    createEarTag,
    createAllyInstance,
    applySurvivalDayGrowth,
    ivGrade,
    pickLine
  };
})(window.CQ);
