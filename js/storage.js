/* 원심방역단 — 우량종축 명예의 전당(농가별 2자리) & 은퇴 아카이브(과거의 영광) localStorage 관리 */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  const STORAGE_KEY = 'cq_hall_of_fame_v1';
  const MAX_ACTIVE_PER_FARM = 2;

  function emptyStore() {
    return {
      cow: { active: [], retired: [] },
      pig: { active: [], retired: [] },
      chicken: { active: [], retired: [] }
    };
  }

  function loadStore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyStore();
      const parsed = JSON.parse(raw);
      const base = emptyStore();
      ['cow', 'pig', 'chicken'].forEach((fid) => {
        if (parsed && parsed[fid]) {
          base[fid].active = Array.isArray(parsed[fid].active) ? parsed[fid].active.slice(0, MAX_ACTIVE_PER_FARM) : [];
          base[fid].retired = Array.isArray(parsed[fid].retired) ? parsed[fid].retired : [];
        }
      });
      return base;
    } catch (_) {
      return emptyStore();
    }
  }

  function saveStore(store) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getFarmHall(farmId) {
    const store = loadStore();
    return store[farmId] || { active: [], retired: [] };
  }

  function getAllHalls() {
    return loadStore();
  }

  function getTotalCount() {
    const store = loadStore();
    let active = 0;
    let retired = 0;
    ['cow', 'pig', 'chicken'].forEach((fid) => {
      active += store[fid].active.length;
      retired += store[fid].retired.length;
    });
    return { active, retired };
  }

  // 가축 인스턴스 -> 영구 보존 종축 레코드 변환 (외형·악세사리·무늬·유전형질 모두 저장!)
  function toHallRecord(ally, meta) {
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
    return {
      id: 'hof_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      farmId: ally.farm || (meta && meta.farmId) || 'cow',
      unitId: ally.unitId,
      breedName: ally.name,
      tagCode: ally.tagCode,
      nickname: ally.nickname,
      trait: ally.trait,
      rarity: ally.rarity || 'common',
      accessory: ally.accessory || 'none',
      accessoryLabel: ally.accessoryLabel || '기본',
      pattern: ally.pattern || 'classic',
      patternLabel: ally.patternLabel || '기본',
      genes: Array.isArray(ally.genes) ? [...ally.genes] : [],
      iv: ally.iv ? { ...ally.iv } : { hp: 0, atk: 0, spd: 0 },
      daysSurvived: ally.daysSurvived || 1,
      tier: ally.tier || 1,
      finalMaxHp: Math.round(ally.maxHp),
      finalAtk: Math.round(ally.atk),
      finalDef: Math.round(ally.def),
      generation: ally.generation || 1,
      lineageText: ally.lineageText || '초대 종축',
      recordedAt: dateStr,
      waveReached: (meta && meta.wave) || 1,
      cleared: !!(meta && meta.isVictory)
    };
  }

  // 명예의 전당 등재 (2마리 초과 시 replaceIndex 위치의 기존 종축을 '은퇴(과거의 영광)' 아카이브로 이동!)
  function registerChampion(farmId, record, replaceIndex) {
    const store = loadStore();
    const bucket = store[farmId] || { active: [], retired: [] };
    let retiredRecord = null;

    if (bucket.active.length < MAX_ACTIVE_PER_FARM) {
      bucket.active.push(record);
    } else {
      const idx = (typeof replaceIndex === 'number' && replaceIndex >= 0 && replaceIndex < bucket.active.length)
        ? replaceIndex
        : 0;
      retiredRecord = bucket.active.splice(idx, 1)[0];
      if (retiredRecord) {
        retiredRecord.retiredAt = record.recordedAt;
        bucket.retired.unshift(retiredRecord);
      }
      bucket.active.push(record);
    }

    store[farmId] = bucket;
    saveStore(store);
    return { active: bucket.active, retiredRecord };
  }

  // 현역 우량종축(1~2마리)을 조합해 후손에게 물려줄 우성인자 패키지 계산!
  function buildInheritanceBlueprint(farmId) {
    const hall = getFarmHall(farmId);
    const parents = hall.active;
    if (!parents || parents.length === 0) return null;

    const p1 = parents[0];
    const p2 = parents[1] || null;
    const nextGen = Math.max(p1.generation || 1, p2 ? (p2.generation || 1) : 1) + 1;

    // 부모 우성 형질 수집 & 조합
    const genePool = [];
    if (Array.isArray(p1.genes)) genePool.push(...p1.genes);
    if (p2 && Array.isArray(p2.genes)) genePool.push(...p2.genes);
    const uniqueGenes = [...new Set(genePool)];

    // 부모들의 높은 개체치 우성 계승 (평균 이상 + 우성 보너스)
    const avgHpIv = p2 ? Math.max(p1.iv?.hp || 0, p2.iv?.hp || 0) : (p1.iv?.hp || 0);
    const avgAtkIv = p2 ? Math.max(p1.iv?.atk || 0, p2.iv?.atk || 0) : (p1.iv?.atk || 0);
    const avgSpdIv = p2 ? Math.max(p1.iv?.spd || 0, p2.iv?.spd || 0) : (p1.iv?.spd || 0);

    // 2마리 조합 시 부모 A의 악세사리 + 부모 B의 무늬를 교차 조합!
    const accParent = p2 ? (Math.random() < 0.5 ? p1 : p2) : p1;
    const patParent = p2 ? (accParent === p1 ? p2 : p1) : p1;
    const nameParent = p2 ? (Math.random() < 0.5 ? p1 : p2) : p1;

    const baseName = nameParent.nickname.replace(/\s*\d+세$/, '').replace(/\s*Jr\.?$/, '');
    const descendantName = `${baseName} ${nextGen}세`;
    const lineageText = p2
      ? `🧬 ${p1.nickname.replace(/\s*\d+세$/, '')}×${p2.nickname.replace(/\s*\d+세$/, '')} 혈통`
      : `🧬 ${baseName} 직계 후손`;

    return {
      parentsCount: parents.length,
      generation: nextGen,
      descendantName,
      lineageText,
      parentNames: p2 ? [p1.nickname, p2.nickname] : [p1.nickname],
      inheritedGenes: uniqueGenes.slice(0, 2),
      ivFloor: {
        hp: Math.max(4, Math.min(18, Math.round(avgHpIv * 0.75 + (p2 ? 6 : 3)))),
        atk: Math.max(4, Math.min(18, Math.round(avgAtkIv * 0.75 + (p2 ? 6 : 3)))),
        spd: Math.max(2, Math.min(14, Math.round(avgSpdIv * 0.7 + (p2 ? 4 : 2))))
      },
      accessory: accParent.accessory,
      accessoryLabel: accParent.accessoryLabel,
      pattern: patParent.pattern,
      patternLabel: patParent.patternLabel
    };
  }

  CQ.Storage = {
    MAX_ACTIVE_PER_FARM,
    getFarmHall,
    getAllHalls,
    getTotalCount,
    toHallRecord,
    registerChampion,
    buildInheritanceBlueprint
  };
})(window.CQ);
