/* 원심방역단 2.0 — 우량종축 명예의 전당(최대 2자리 + 은퇴 아카이브) & 혈통·변이 도감 localStorage 관리 */
window.CQ = window.CQ || {};

(function (CQ) {
  'use strict';

  const HOF_KEY = 'cq_v2_hall_of_fame';
  const CODEX_KEY = 'cq_v2_codex';
  const MAX_ACTIVE = 2;

  function loadHall() {
    try {
      const raw = window.localStorage.getItem(HOF_KEY);
      if (!raw) return { active: [], retired: [] };
      const parsed = JSON.parse(raw);
      return {
        active: Array.isArray(parsed.active) ? parsed.active.slice(0, MAX_ACTIVE) : [],
        retired: Array.isArray(parsed.retired) ? parsed.retired : []
      };
    } catch (_) {
      return { active: [], retired: [] };
    }
  }

  function saveHall(data) {
    try {
      window.localStorage.setItem(HOF_KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadCodex() {
    try {
      const raw = window.localStorage.getItem(CODEX_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveCodex(map) {
    try {
      window.localStorage.setItem(CODEX_KEY, JSON.stringify(map));
      return true;
    } catch (_) {
      return false;
    }
  }

  // 도감 해금 기록 (개체 외형·최고 등급·발견 횟수 보존)
  function recordDiscovery(ally) {
    if (!ally) return false;
    const codex = loadCodex();
    const key = ally.codexKey || ally.unitId;
    const isNew = !codex[key];
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;

    const prev = codex[key];
    codex[key] = {
      key,
      unitId: ally.unitId,
      mutantId: ally.mutantId || null,
      name: ally.mutantName || ally.name,
      rarity: ally.rarity || 'common',
      accessory: ally.accessory || 'none',
      pattern: ally.pattern || 'classic',
      count: (prev ? prev.count : 0) + 1,
      bestHp: Math.max(prev ? prev.bestHp : 0, Math.round(ally.maxHp || 0)),
      bestAtk: Math.max(prev ? prev.bestAtk : 0, Math.round(ally.atk || 0)),
      firstSeen: prev ? prev.firstSeen : dateStr
    };
    saveCodex(codex);
    return isNew;
  }

  function toHallRecord(ally, meta) {
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
    return {
      id: 'hof_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      unitId: ally.unitId,
      mutantId: ally.mutantId || null,
      mutantName: ally.mutantName || null,
      breedName: ally.mutantName || ally.name,
      tagCode: ally.tagCode,
      nickname: ally.nickname,
      trait: ally.trait,
      rarity: ally.rarity || 'common',
      accessory: ally.accessory || 'none',
      accessoryLabel: ally.accessoryLabel || '기본',
      pattern: ally.pattern || 'classic',
      patternLabel: ally.patternLabel || '기본',
      synergy: ally.synergy || 'fortress',
      genes: Array.isArray(ally.genes) ? [...ally.genes] : [],
      iv: ally.iv ? { ...ally.iv } : { hp: 0, atk: 0, spd: 0 },
      daysSurvived: ally.daysSurvived || 1,
      finalMaxHp: Math.round(ally.maxHp),
      finalAtk: Math.round(ally.atk),
      finalDef: Math.round(ally.def),
      generation: ally.generation || 1,
      lineageText: ally.lineageText || '초대 종축',
      recordedAt: dateStr,
      floorReached: (meta && meta.floor) || 1,
      cleared: !!(meta && meta.isVictory)
    };
  }

  function registerChampion(record, replaceIndex) {
    const hall = loadHall();
    let retiredRecord = null;
    if (hall.active.length < MAX_ACTIVE) {
      hall.active.push(record);
    } else {
      const idx = (typeof replaceIndex === 'number' && replaceIndex >= 0 && replaceIndex < hall.active.length)
        ? replaceIndex
        : 0;
      retiredRecord = hall.active.splice(idx, 1)[0];
      if (retiredRecord) {
        retiredRecord.retiredAt = record.recordedAt;
        hall.retired.unshift(retiredRecord);
      }
      hall.active.push(record);
    }
    saveHall(hall);
    return { active: hall.active, retiredRecord };
  }

  function buildInheritanceBlueprint() {
    const hall = loadHall();
    const parents = hall.active;
    if (!parents || parents.length === 0) return null;

    const p1 = parents[0];
    const p2 = parents[1] || null;
    const nextGen = Math.max(p1.generation || 1, p2 ? (p2.generation || 1) : 1) + 1;

    const genePool = [...(p1.genes || []), ...(p2 ? (p2.genes || []) : [])];
    const uniqueGenes = [...new Set(genePool)];
    const synParent = p2 ? (Math.random() < 0.5 ? p1 : p2) : p1;
    const accParent = p2 ? (Math.random() < 0.5 ? p1 : p2) : p1;
    const patParent = p2 ? (accParent === p1 ? p2 : p1) : p1;
    const nameParent = p2 ? (Math.random() < 0.5 ? p1 : p2) : p1;

    const cleanName = (n) => (n || '누렁이').replace(/\s*\d+세$/, '');
    const descendantName = `${cleanName(nameParent.nickname)} ${nextGen}세`;
    const lineageText = p2
      ? `🧬 ${cleanName(p1.nickname)}×${cleanName(p2.nickname)} 혈통`
      : `🧬 ${cleanName(p1.nickname)} 직계 후손`;

    const hpIv = p2 ? Math.max(p1.iv?.hp || 0, p2.iv?.hp || 0) : (p1.iv?.hp || 0);
    const atkIv = p2 ? Math.max(p1.iv?.atk || 0, p2.iv?.atk || 0) : (p1.iv?.atk || 0);
    const spdIv = p2 ? Math.max(p1.iv?.spd || 0, p2.iv?.spd || 0) : (p1.iv?.spd || 0);

    return {
      parentsCount: parents.length,
      generation: nextGen,
      descendantName,
      lineageText,
      inheritedSynergy: synParent.synergy || 'fortress',
      inheritedGenes: uniqueGenes.slice(0, 2),
      ivFloor: {
        hp: Math.max(5, Math.min(18, Math.round(hpIv * 0.75 + (p2 ? 6 : 3)))),
        atk: Math.max(5, Math.min(18, Math.round(atkIv * 0.75 + (p2 ? 6 : 3)))),
        spd: Math.max(2, Math.min(14, Math.round(spdIv * 0.7 + (p2 ? 4 : 2))))
      },
      accessory: accParent.accessory,
      accessoryLabel: accParent.accessoryLabel,
      pattern: patParent.pattern,
      patternLabel: patParent.patternLabel
    };
  }

  CQ.Storage = {
    MAX_ACTIVE,
    loadHall,
    loadCodex,
    recordDiscovery,
    toHallRecord,
    registerChampion,
    buildInheritanceBlueprint
  };
})(window.CQ);
