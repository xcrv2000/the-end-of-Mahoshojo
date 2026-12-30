/* 《魔法少女的终结》局外成长存档管理（纯玩家存档，严禁混入设计师状态） */
(function (root) {
  const SAVE_KEY = 'mg_end_player_save_v1';
  const DATA = root.MG_DATA;
  const IS_DEV_EMBED = (root.parent !== root) && String(root.location && root.location.search || '').includes('dev_embed=1');

  function createFreshSave() {
    return {
      version: 1,
      runCount: 0,
      intelBalance: 4, // 适配 #1：与一周目保底合计至少 9 点，可立刻解锁 3~4 项不同起手技术
      totalIntelEarned: 0,
      farthestEraReached: 0, // 0:E1, 1:E2, 2:E3, 3:E4, 4:Act3(DISARM Blue解锁)
      initLv: [0, 0, 0, 0],
      rateLv: [0, 0, 0, 0],
      blueSphereLv: [0, 0, 0, 0, 0], // 终章五大舆论场定向深耕等级（对应 N1~N5）
      unlockedTechs: [],
      disabledTechs: [],
      recentRegularEventIds: [], // 跨周目常规事件防重记忆（滑动窗口，降低多周目前两时代重复感）
      bestSurviveSec: 0,
      // 幕次与一次性过场状态标记
      highestAct: 0, // 0:序幕, 1:第一幕, 2:第二幕, 3:第三幕, 4:第四幕, 5:终幕
      seenPrologueIntro: false,
      seenFirstFail: false,
      seenFirstUpgradeGuide: false,
      seenRun2Start: false,
      seenRun2End: false,
      seenRun3Start: false,
      seenAct2FirstStart: false,
      seenAct2FirstEnd: false,
      seenAct3FirstStart: false,
      seenE2K2: false,
      seenE2K2Cutscene: false,
      seenE3K1: false,
      seenE3K1Cutscene: false,
      redFirstCleared: false,
      seenAct4LeaveDecl: false,
      seenAct4FirstStart: false,
      seenAct4SpeedHint: false,
      blueZeroWin: false,
      tasWin: false,
      // 待在「离开升级界面进入下一周目」时触发的宣言类型
      pendingLeaveBeat: null, // null | 'first_fail' | 'run2_end' | 'act1_repeat' | 'act4_silhouette'
      // 玩家设置
      settings: {
        autoScroll: true,
        compactCards: false,
        audioMuted: false,
        bgmVolume: 0.38,
        sfxVolume: 0.54
      }
    };
  }

  class SaveStore {
    constructor() {
      this.data = this.load();
    }

    load() {
      if (IS_DEV_EMBED) return createFreshSave();
      try {
        const raw = root.localStorage.getItem(SAVE_KEY);
        if (!raw) return createFreshSave();
        const parsed = JSON.parse(raw);
        const merged = Object.assign(createFreshSave(), parsed, {
          settings: Object.assign(createFreshSave().settings, parsed.settings || {})
        });
        if (!Array.isArray(merged.blueSphereLv) || merged.blueSphereLv.length !== 5) {
          merged.blueSphereLv = [0, 0, 0, 0, 0];
        }
        if (!Array.isArray(merged.recentRegularEventIds)) {
          merged.recentRegularEventIds = [];
        }
        return merged;
      } catch (e) {
        return createFreshSave();
      }
    }

    save() {
      if (IS_DEV_EMBED) return;
      try {
        root.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      } catch (e) {
        // 忽略无痕模式写入异常
      }
    }

    resetAll() {
      this.data = createFreshSave();
      this.save();
      return this.data;
    }

    hasProgress() {
      return this.data.runCount > 0 || this.data.unlockedTechs.length > 0;
    }

    getRecentRegularEventIds() {
      return Array.isArray(this.data.recentRegularEventIds) ? this.data.recentRegularEventIds : [];
    }

    recordRegularEventId(eventId, maxKeep = 28) {
      if (!eventId) return;
      if (!Array.isArray(this.data.recentRegularEventIds)) {
        this.data.recentRegularEventIds = [];
      }
      const list = this.data.recentRegularEventIds;
      const oldIdx = list.indexOf(eventId);
      if (oldIdx >= 0) list.splice(oldIdx, 1);
      list.push(eventId);
      while (list.length > maxKeep) list.shift();
      this.save();
    }

    isUnlocked(techId) {
      return this.data.unlockedTechs.includes(techId);
    }

    isEnabled(techId) {
      return this.isUnlocked(techId) && !this.data.disabledTechs.includes(techId);
    }

    getUnlockedSet() {
      return new Set(this.data.unlockedTechs);
    }

    getEnabledSet() {
      const dis = new Set(this.data.disabledTechs);
      return new Set(this.data.unlockedTechs.filter(id => !dis.has(id)));
    }

    canPurchaseTech(techId) {
      const t = DATA.TECH_BY_ID[techId];
      if (!t) return { ok: false, reason: '未知项目' };
      if (this.isUnlocked(techId)) return { ok: false, reason: '已掌握' };
      const reqEra = DATA.ERA_NUM[t.era];
      if (reqEra > this.data.farthestEraReached) {
        return { ok: false, reason: '尚未抵达对应时代' };
      }
      const missingPrev = (t.prev || []).filter(p => !this.isUnlocked(p));
      if (missingPrev.length > 0) {
        return { ok: false, reason: `需先解锁前置：${missingPrev.join('、')}` };
      }
      if (this.data.intelBalance < t.intel) {
        return { ok: false, reason: `未来情报不足（需 ${t.intel}）` };
      }
      return { ok: true, reason: '' };
    }

    purchaseTech(techId) {
      const check = this.canPurchaseTech(techId);
      if (!check.ok) return check;
      const t = DATA.TECH_BY_ID[techId];
      this.data.intelBalance -= t.intel;
      this.data.unlockedTechs.push(techId);
      this.save();
      return { ok: true, tech: t };
    }

    toggleTechEnabled(techId) {
      if (!this.isUnlocked(techId)) return false;
      const idx = this.data.disabledTechs.indexOf(techId);
      if (idx >= 0) {
        this.data.disabledTechs.splice(idx, 1);
      } else {
        this.data.disabledTechs.push(techId);
      }
      this.save();
      return true;
    }

    // 按历史最远抵达时代返回每周目情报倍率（E1:1.0 / E2:1.1 / E3:1.2 / E4及以上:1.5）
    getFarthestEraIntelMult() {
      const table = DATA.FARTHEST_ERA_INTEL_MULTS || [1.0, 1.1, 1.2, 1.5];
      const idx = Math.max(0, Math.min(table.length - 1, this.data.farthestEraReached || 0));
      return table[idx] || 1.0;
    }

    // 时代情报 8 段结算（对齐 80/80/80/60s = 300s 5 分钟；乘以最远时代倍率；进入第四幕后启用同步折算的分段倍率，维持终章节奏）
    calcEraIntel(surviveSec) {
      const segs = DATA.INTEL_SEGMENTS;
      const isAct4 = !!this.data.redFirstCleared;
      const act4Flavors = (isAct4 && Array.isArray(DATA.ACT4_INTEL_SEGMENTS)) ? DATA.ACT4_INTEL_SEGMENTS : null;
      const mults = (isAct4 && DATA.ACT4_INTEL_MULTS) ? DATA.ACT4_INTEL_MULTS : null;
      const eraMult = this.getFarthestEraIntelMult();
      let total = 0;
      let lastFlavor = (act4Flavors && act4Flavors[0]) ? act4Flavors[0].flavor : segs[0].flavor;
      for (let k = 0; k < segs.length; k++) {
        const seg = segs[k];
        const segFlavor = (act4Flavors && act4Flavors[k]) ? act4Flavors[k].flavor : seg.flavor;
        const dur = seg.end - seg.start;
        const m = mults ? (mults[k] || 1) : 1;
        const segGain = Math.round(seg.gain * m * eraMult);
        if (surviveSec >= seg.end) {
          total += segGain;
          lastFlavor = segFlavor;
        } else if (surviveSec > seg.start) {
          total += Math.floor(segGain * ((surviveSec - seg.start) / dur));
          lastFlavor = segFlavor;
          break;
        } else {
          break;
        }
      }
      let clearBonus = 0;
      if (isAct4 && surviveSec >= DATA.RUN_DURATION_SEC) {
        clearBonus = DATA.ACT4_FULL_CLEAR_BONUS || 150;
        total += clearBonus;
        lastFlavor = (DATA.UI_COPY && DATA.UI_COPY.settle_clear_bonus_flavor)
          || '走完一整代人的二十二年，你终于记住了比遮掩更长久的东西。';
      }
      return { total, clearBonus, flavor: lastFlavor };
    }

    // 终章五大舆论场定向深耕：无硬性等级封顶，按钮始终可点击深化
    getBlueSphereLevel(idx) {
      return (this.data.blueSphereLv && this.data.blueSphereLv[idx]) || 0;
    }

    getBlueSphereCost(idx) {
      const lv = this.getBlueSphereLevel(idx);
      const table = DATA.BLUE_SPHERE_COSTS || [160, 230, 320, 440, 580];
      return lv < table.length ? table[lv] : (table[table.length - 1] + (lv - table.length + 1) * 160);
    }

    canUpgradeBlueSphere(idx) {
      if (!this.data.redFirstCleared) return { ok: false, reason: '尚未进入终章' };
      if (idx < 0 || idx > 4) return { ok: false, reason: '无效场域' };
      const cost = this.getBlueSphereCost(idx);
      if (this.data.intelBalance < cost) {
        return { ok: false, reason: `未来情报不足（需 ${cost}）`, cost };
      }
      return { ok: true, reason: '', cost };
    }

    upgradeBlueSphere(idx) {
      const check = this.canUpgradeBlueSphere(idx);
      if (!check.ok) return check;
      this.data.intelBalance -= check.cost;
      if (!Array.isArray(this.data.blueSphereLv) || this.data.blueSphereLv.length !== 5) {
        this.data.blueSphereLv = [0, 0, 0, 0, 0];
      }
      this.data.blueSphereLv[idx] += 1;
      this.save();
      const meta = (DATA.BLUE_SPHERES && DATA.BLUE_SPHERES[idx]) || { name: '舆论场深耕' };
      return { ok: true, level: this.data.blueSphereLv[idx], sphere: meta, cost: check.cost };
    }

    getTotalBlueSphereLevels() {
      if (!Array.isArray(this.data.blueSphereLv)) return 0;
      return this.data.blueSphereLv.reduce((s, v) => s + (v || 0), 0);
    }

    // 连续的终章改善进度（0.0 ~ 1.0）：由固定蓝线建制（60%）与舆论场定向深耕（40%）共同推动天气与信息流转晴
    getBlueProgress() {
      if (!this.data.redFirstCleared) return 0;
      const fixedCnt = this.getBlueUnlockedList().length;
      const fixedFrac = Math.min(1, fixedCnt / 15);
      const spFrac = Math.min(1, this.getTotalBlueSphereLevels() / 15);
      return Math.min(1, fixedFrac * 0.60 + spFrac * 0.40);
    }

    // 自动资金升级：进入 E_k → initLv[k]+1；进入 E_k (k>=1) → rateLv[k-1]+1
    onReachEra(eraIdx) {
      const maxLv = 5;
      if (eraIdx >= 0 && eraIdx <= 3) {
        if (eraIdx > this.data.farthestEraReached) {
          this.data.farthestEraReached = eraIdx;
        }
        if (this.data.initLv[eraIdx] < maxLv) {
          this.data.initLv[eraIdx] += 1;
        }
        if (eraIdx > 0 && this.data.rateLv[eraIdx - 1] < maxLv) {
          this.data.rateLv[eraIdx - 1] += 1;
        }
        this.save();
      }
    }

    // 抵达 660s 终局时：自动升级第四世代 (E4) 被动产率等级 +1（上限 Lv.5）
    onReachEnd() {
      const maxLv = 5;
      if (this.data.rateLv[3] < maxLv) {
        this.data.rateLv[3] += 1;
        this.save();
      }
    }

    getEraCashflow(eraIdx) {
      const e = Math.min(3, Math.max(0, eraIdx));
      const cfg = DATA.ERA_ECON_CONFIG[e];
      const initG = Math.round(cfg.baseInit + cfg.stepInit * this.data.initLv[e]);
      const rawRate = cfg.baseRate + cfg.stepRate * this.data.rateLv[e];
      let upkeep = 0;
      const activeList = [];
      let hasT0095 = false;

      for (const t of DATA.TECHS) {
        if (t.branch !== 'E') continue;
        if (!this.isEnabled(t.id)) continue;
        if (e >= t.activeStart && e <= t.activeEnd) {
          upkeep += t.upkeep;
          activeList.push(t);
          if (t.id === 'T0095') hasT0095 = true;
        }
      }
      const effRate = rawRate * (hasT0095 ? 1.25 : 1.0);
      return { initG, rawRate, effRate, upkeep, net: effRate - upkeep, activeList, hasT0095 };
    }

    getBlueUnlockedList() {
      return DATA.TECHS.filter(t => DATA.IS_BLUE(t.branch) && this.isEnabled(t.id));
    }

    isBlueModeActive() {
      return this.data.redFirstCleared && (this.getBlueUnlockedList().length >= 1 || this.getTotalBlueSphereLevels() >= 1);
    }

    hasBlueTrueEndKey() {
      return this.isEnabled('C00080');
    }

    // 是否已解锁除「舆论场定向深耕」外的全部 15 项蓝线固定建制
    hasAllFixedBlueTechs() {
      const fixedBlue = DATA.TECHS.filter(t => DATA.IS_BLUE(t.branch));
      return fixedBlue.length > 0 && fixedBlue.every(t => this.isUnlocked(t.id));
    }

    awardRunIntel(surviveSec, isFirstRunFail, opts = {}) {
      const res = this.calcEraIntel(surviveSec);
      // 首次通关进入终幕：维持 ~664 点平滑起步（因最远时代 E4 已自带 1.5× 倍率，此处按 4/3 补齐至原 2× 基准）
      let gained = opts.isFirstAct4Clear ? Math.round(res.total * (4 / 3)) : res.total;
      if (isFirstRunFail && this.data.intelBalance + gained < 9) {
        gained = Math.max(gained, 9 - this.data.intelBalance);
      }
      // 哪怕极短时间失败，每次回溯也至少带回 1 点零碎记忆（避免玩家完全卡死）
      gained = Math.max(1, gained);
      this.data.intelBalance += gained;
      this.data.totalIntelEarned += gained;
      if (surviveSec > this.data.bestSurviveSec) {
        this.data.bestSurviveSec = Math.floor(surviveSec);
      }
      this.save();
      return { gained, clearBonus: res.clearBonus || 0, flavor: res.flavor };
    }

    unlockAct4Blue() {
      this.data.redFirstCleared = true;
      this.data.farthestEraReached = 4;
      this.save();
    }
  }

  root.MG_ENGINE = root.MG_ENGINE || {};
  root.MG_ENGINE.SaveStore = SaveStore;
})(window);
