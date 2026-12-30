/* 《魔法少女的终结》主游戏控制器
 * 完整编排：
 * - 严格双插入点演出骨架：[局内结束] → ① 结束演出插入点 → 结算简报 → 必经升级界面(科技树)
 *                          → ② 离开升级界面宣言插入点 → 新周目开场演出 → [局内游玩]
 * - 完整落实【演出脚本】全部 16 段台词与括号演出说明（蓄力/传送门/无视刷手机/skip/剪影主角/剪影QB/光炮白屏/无立绘纯文本）
 * - 严格清理局内滤镜，绝不将灰屏/热浪/污染滤镜带入结算与升级界面
 * - 当且仅当被 数学工作台.html 以 iframe(?dev_embed=1) 嵌入时启用隐形 postMessage 联调与逐帧回退桥
 */
(function (root) {
  const DATA = root.MG_DATA;
  const ENG = root.MG_ENGINE;
  const IS_DEV_EMBED = (root.parent !== root) && String(root.location && root.location.search || '').includes('dev_embed=1');
  const MAX_DEV_SNAPS = 720;
  // 全局基础倍速随玩家最高抵达世代渐进提升（最高E1: 0.8× / 最高E2: 0.9× / 最高E3: 1.0× / 最高E4及终幕: 1.2×）
  const BASE_SPEED_BY_FARTHEST_ERA = [0.8, 0.9, 1.0, 1.2];
  const POPUP_BASE_DURATION_SEC = 30.0; // 1.0× 基准下的事件响应窗口 30.0 秒（随全局基础倍速同步缩放：0.8×下约 37.5s，1.2×下约 25.0s）
  const AUTO_SELECT_DELAY_SEC = 3.0;    // E 线托管基建（T0113/T0149）在常规事件弹出 3.0 秒后自动择优执行
  const AUTO_PICK_HIGHLIGHT_SEC = 0.65; // 自动选中后高亮展示时长（秒），期间玩家仍可手动点击覆盖

  function deepClone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function uiCopy(key, fallback) {
    return (DATA && DATA.UI_COPY && DATA.UI_COPY[key]) ? DATA.UI_COPY[key] : fallback;
  }

  class GameController {
    constructor(ui) {
      this.ui = ui;
      this.saveStore = new ENG.SaveStore();
      this.hawkes = new ENG.HawkesEngine(this.saveStore);
      this.director = new ENG.NarrativeDirector(this.saveStore, this.hawkes);
      this.audio = (root.MG_AUDIO && root.MG_AUDIO.AudioEngine) ? new root.MG_AUDIO.AudioEngine() : null;
      this.audioUnlocked = false;
      this.audioSyncAcc = 0;
      this.lastMagicPostSfxTs = 0;
      this.lastPopupTickSec = -1;

      this.running = false;
      this.paused = false;
      this.speedMult = 1.0;
      this.resumeSpeedAfterEvent = null;
      this.rafId = null;
      this.lastTs = 0;

      // 实时累加器
      this.simAcc = 0;
      this.ecoAcc = 0;
      this.tickerAcc = 0;
      this.tickerInterval = 8.0;

      // 突发事件弹窗与自动托管状态
      this.activeEvent = null;
      this.popupRemain = 0;
      this.popupBuzzQueue = [];
      this.popupBuzzAcc = 0;
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null; // { slot, techName, remain }

      // REB-01 灰屏退场回弹推文队列
      this.reboundPosts = [];
      this.reboundIdx = 0;
      this.reboundPostAcc = 0;

      // 完整当前屏幕推文记录（供结算截取到最后事件先导前 3 条 + 联调回退还原）
      this.feedPosts = [];
      this.lastEventLeadIndex = -1;
      this.currentTickerText = '';
      this.currentTickerAlert = false;
      this.pendingAlertTicker = null;

      // 过场播放队列（统一 Galgame 舞台：覆盖在虚化推文界面 / 升级界面前方 + 终幕无立绘气泡）
      this.cutsceneQueue = [];
      this.cutsceneLineIdx = 0;
      this.onCutsceneComplete = null;
      this.activeCutsceneMeta = null;
      this.silentBeatTimer = null;

      // 进入升级界面时待触发的「晶壁之外」结束演出
      this.pendingUpgradeEntryBubble = null;

      // 结算与终幕标记
      this.lastSettlement = null;
      this.closingBlueMode = false;
      this.awakeningMonsterMode = false;
      this.monsterTimers = [];
      this.feedbackTimers = [];
      this.startedWithAllFixedBlue = false;

      // 仅在 dev_embed=1 下启用的联调快照与波形历史
      this.devPeek = false;
      this.devSnapshots = [];
      this.devSnapCursor = -1;
      this.devWaveHistory = [];
      this.devDiffLogs = [];
      this.devBroadcastAcc = 0;
    }

    init() {
      this.ui.bindController(this);
      this.initAudioSystem();
      this.ui.refreshTitleScreen();
      this.ui.switchScreen('title');
      if (IS_DEV_EMBED) {
        this.initDevBridge();
      }
    }

    // ==================== 音频初始化、首次交互解锁与状态同步 ====================
    initAudioSystem() {
      if (!this.audio) return;
      const st = this.saveStore.data.settings || {};
      if (IS_DEV_EMBED) {
        this.audio.setMuted(true);
        return;
      }
      this.audio.setBgmVolume(typeof st.bgmVolume === 'number' ? st.bgmVolume : 0.38);
      this.audio.setSfxVolume(typeof st.sfxVolume === 'number' ? st.sfxVolume : 0.54);
      this.audio.setMuted(!!st.audioMuted);
      this.audio.setGameState({ eraIdx: 0, blueProgress: 0, epilogueMode: false, overrideMorph: 0 });

      const unlockOnce = () => {
        if (this.audioUnlocked) return;
        this.audioUnlocked = true;
        document.removeEventListener('pointerdown', unlockOnce, true);
        document.removeEventListener('keydown', unlockOnce, true);
        if (!this.closingBlueMode) {
          this.audio.startBgm(1.1);
        }
      };
      document.addEventListener('pointerdown', unlockOnce, true);
      document.addEventListener('keydown', unlockOnce, true);
    }

    playSfx(eventKey, opts) {
      if (!this.audio || IS_DEV_EMBED) return;
      this.audio.playEvent(eventKey, opts);
    }

    syncAudioForMenu() {
      if (!this.audio || IS_DEV_EMBED) return;
      this.audio.setGameState({
        eraIdx: 0,
        blueProgress: 0,
        heat: 0,
        pollution: 0,
        popupDucked: false,
        reboundMode: false,
        epilogueMode: false,
        overrideMorph: 0
      });
      if (this.audioUnlocked && !this.audio.isPlaying && !this.closingBlueMode) {
        this.audio.startBgm(1.0);
      }
    }

    syncAudioForRun() {
      if (!this.audio || IS_DEV_EMBED || this.closingBlueMode) return;
      const totalDur = (DATA && DATA.RUN_DURATION_SEC) || 300;
      const runProgress = Math.min(1, Math.max(0, this.hawkes.time / totalDur));
      const bp = this.saveStore.getBlueProgress ? this.saveStore.getBlueProgress() : 0;
      this.audio.setGameState({
        eraIdx: this.hawkes.eraIdx,
        runProgress,
        useRunProgress: true,
        heat: this.hawkes.heat,
        pollution: this.hawkes.pollution,
        blueProgress: bp,
        popupDucked: !!this.activeEvent,
        reboundMode: !!this.hawkes.reboundMode,
        epilogueMode: false,
        speedMult: this.speedMult
      });
    }

    // ==================== 入口按钮 ====================
    onClickContinue() {
      if (!this.saveStore.hasProgress()) {
        this.launchNextRunFromUpgrade(false);
      } else {
        // 已有轮回进度时先进入工具整备界面，再由升级界面出发进入下一周目
        this.openUpgradeScreen(false);
      }
    }

    startNewRunFlow() {
      this.launchNextRunFromUpgrade(false);
    }

    onClickFreshReset() {
      this.saveStore.resetAll();
      this.ui.showToast('已重置全部轮回记忆');
      this.ui.refreshTitleScreen();
      this.launchNextRunFromUpgrade(false);
    }

    onClickOpenTechFromTitle() {
      if (!this.saveStore.hasProgress()) return;
      this.openUpgradeScreen(false, { fromTitle: true });
    }

    openUpgradeScreen(showFirstGuide, opts = {}) {
      this.syncAudioForMenu();
      const s = this.saveStore.data;
      const needGuide = !!showFirstGuide || (s.seenFirstFail && !s.seenFirstUpgradeGuide && s.unlockedTechs.length === 0);
      this.ui.openTechScreen({ showFirstGuide: needGuide, fromTitle: !!opts.fromTitle });

      // 若有待播的「晶壁之外」结束演出（首次失败自语、QB 串门、E3-K1、第四幕首次结束），在虚化的升级界面前方进行 Galgame 演出
      if (this.pendingUpgradeEntryBubble) {
        const b = this.pendingUpgradeEntryBubble;
        this.pendingUpgradeEntryBubble = null;
        this.playCustomLines(
          b.lines,
          {
            presentation: 'gal',
            backdrop: 'tech',
            dateBadge: b.dateBadge || '✦ 晶壁之外',
            choiceText: b.choiceText || '开始整备',
            allowSkip: b.allowSkip !== false
          },
          () => {
            this.ui.renderTechTree();
            this.broadcastDevState();
          }
        );
        return;
      }
      this.broadcastDevState();
    }

    // ==================== 离开升级界面 → 插入点②（晶壁之外悬浮气泡宣言）→ 新周目开场演出 ====================
    launchNextRunFromUpgrade(fromUpgradeScreen = true) {
      if (fromUpgradeScreen && this.ui.techFromTitle) return;
      this.stopLoop();
      const s = this.saveStore.data;

      if (s.seenFirstFail && !s.seenFirstUpgradeGuide && s.unlockedTechs.length > 0) {
        s.seenFirstUpgradeGuide = true;
        this.saveStore.save();
      }

      const leaveBeat = fromUpgradeScreen ? s.pendingLeaveBeat : null;
      s.pendingLeaveBeat = null;
      this.saveStore.save();

      // 插入点②：离开升级界面时发生在「晶壁之外」的宣言，在虚化的升级界面前方以 Galgame 舞台演出
      if (leaveBeat === 'first_fail' || leaveBeat === 'run2_end') {
        const scId = leaveBeat === 'first_fail' ? 'tab_sc_02' : 'tab_sc_05';
        const compiled = this.compileCutscene(scId, { part: 'leave' });
        this.playCustomLines(
          compiled.beats,
          { presentation: 'gal', backdrop: 'tech', dateBadge: compiled.dateBadge, choiceText: compiled.choiceText },
          () => this.runNewLoopIntroAndStart()
        );
        return;
      }

      if (leaveBeat === 'act1_repeat') {
        const compiled = this.compileCutscene('tab_sc_07', { part: 'leave' });
        this.playCustomLines(
          compiled.beats,
          { presentation: 'gal', backdrop: 'tech', dateBadge: compiled.dateBadge, choiceText: compiled.choiceText },
          () => this.runNewLoopIntroAndStart()
        );
        return;
      }

      if (leaveBeat === 'act4_silhouette') {
        // 来自《第四幕的第一个结束》末尾：独立单人主角剪影立绘 + 「再来一次。」
        s.seenAct4LeaveDecl = true;
        this.saveStore.save();
        const compiled = this.compileCutscene('tab_sc_12', { part: 'leave' });
        this.playCustomLines(
          compiled.beats,
          { presentation: 'gal', backdrop: 'tech', dateBadge: compiled.dateBadge, choiceText: compiled.choiceText },
          () => this.runNewLoopIntroAndStart()
        );
        return;
      }

      // 第二幕 / 第三幕 / 第四幕后续离开升级界面：主角不再自言自语
      this.runNewLoopIntroAndStart();
    }

    compileCutscene(scriptId, opts = {}) {
      const sc = DATA.CUTSCENE_SCRIPTS && DATA.CUTSCENE_SCRIPTS[scriptId];
      const src = sc ? (sc.raw || sc.lines) : (opts.source || '');
      return root.MG_CHOREO.compileScript(scriptId, src, opts);
    }

    // 为世界内 Galgame 过场准备好虚化推文界面底图（不启动主循环，仅渲染静谧的初始推文与城市窗）
    prepareMainBackdropForCutscene() {
      if (this.ui.currentScreen !== 'main' || !this.feedPosts.length) {
        this.hawkes.resetRun();
        this.director.resetRun();
        this.feedPosts = [];
        this.ui.resetMainScreen(this.saveStore.data.redFirstCleared);
        this.ui.updateSpeedButton(this.speedMult, !!this.saveStore.data.redFirstCleared);
        this.ui.switchScreen('main');
        this.syncMainHUD();
        for (let k = 0; k < 3; k++) {
          const eco = this.director.emitOneEcoPost(0);
          if (eco && eco.post) this.pushFeedPost(eco.post, false);
        }
        this.setTicker(this.director.rollNewsTicker(), false);
      }
    }

    // ==================== 新周目开场演出路由（严格对齐【演出脚本】） ====================
    runNewLoopIntroAndStart() {
      const s = this.saveStore.data;
      s.runCount += 1;
      this.saveStore.save();

      let compiled = null;
      let chapterBanner = null;

      if (s.runCount === 1 && !s.seenPrologueIntro) {
        s.seenPrologueIntro = true;
        compiled = this.compileCutscene('tab_sc_01', { choiceText: uiCopy('prologue_choice_text', '拒绝契约') });
        chapterBanner = DATA.CHAPTER_NAMES.prologue;
      } else if (s.redFirstCleared && !s.seenAct4FirstStart) {
        s.seenAct4FirstStart = true;
        if (s.highestAct < 4) s.highestAct = 4;
        compiled = this.compileCutscene('tab_sc_13');
        chapterBanner = DATA.CHAPTER_NAMES.act4;
      } else if (s.runCount === 2 && !s.seenRun2Start) {
        s.seenRun2Start = true;
        if (s.highestAct < 1) s.highestAct = 1;
        compiled = this.compileCutscene('tab_sc_04');
        chapterBanner = DATA.CHAPTER_NAMES.act1;
      } else if (s.runCount === 3 && !s.seenRun3Start) {
        s.seenRun3Start = true;
        compiled = this.compileCutscene('tab_sc_06');
        if (s.farthestEraReached >= 1 && !s.seenAct2FirstStart) {
          s.seenAct2FirstStart = true;
          if (s.highestAct < 2) s.highestAct = 2;
          chapterBanner = DATA.CHAPTER_NAMES.act2;
        }
      } else if (s.farthestEraReached >= 2 && !s.seenAct3FirstStart && !s.redFirstCleared) {
        s.seenAct3FirstStart = true;
        if (s.highestAct < 3) s.highestAct = 3;
        compiled = this.compileCutscene('tab_sc_10');
        chapterBanner = DATA.CHAPTER_NAMES.act3;
      } else if (s.seenRun3Start && s.farthestEraReached >= 1 && !s.seenAct2FirstStart && !s.redFirstCleared) {
        s.seenAct2FirstStart = true;
        if (s.highestAct < 2) s.highestAct = 2;
        chapterBanner = DATA.CHAPTER_NAMES.act2;
      } else if (s.runCount >= 4 && s.highestAct < 2 && !s.redFirstCleared) {
        // 《第三周目及之后的第一幕的开始》：QB 沉默浮现、沉默淡出（纯默片无括号）
        compiled = this.compileCutscene('tab_sc_07', { part: 'intro' });
      }
      // 注：第二幕 / 第三幕 / 第四幕后续开场，QB 不再出现，直接进入主屏

      this.saveStore.save();

      if (compiled && compiled.beats && compiled.beats.length) {
        this.playCustomLines(
          compiled.beats,
          {
            presentation: 'gal',
            backdrop: compiled.backdrop || 'main',
            dateBadge: compiled.dateBadge,
            choiceText: compiled.choiceText,
            allowSkip: compiled.allowSkip !== false
          },
          () => {
            this.beginMainRun(chapterBanner);
          }
        );
      } else {
        this.beginMainRun(chapterBanner);
      }
    }

    // ==================== 过场演出播放器（统一 Galgame 舞台 & 终幕无立绘气泡） ====================
    playCustomLines(lines, opts, onDone) {
      clearTimeout(this.silentBeatTimer);
      this.silentBeatTimer = null;
      this.activeCutsceneMeta = {
        presentation: opts.presentation || 'gal', // 'gal' | 'epilogue_bubble'
        backdrop: opts.backdrop || 'main',
        dateBadge: opts.dateBadge || '记忆回溯',
        choiceText: opts.choiceText || '继续',
        allowSkip: opts.allowSkip !== false
      };
      this.cutsceneQueue = (lines || []).filter(l => l && (l.text || l.silentBeat));
      this.cutsceneLineIdx = 0;
      this.onCutsceneComplete = onDone;
      if (!this.cutsceneQueue.length) {
        this.finishCutscene();
        return;
      }

      if (this.activeCutsceneMeta.presentation === 'epilogue_bubble') {
        this.ui.openEpilogueBubble(
          this.activeCutsceneMeta,
          this.cutsceneQueue[0],
          1,
          this.cutsceneQueue.length,
          this.cutsceneQueue.length <= 1
        );
      } else {
        if (this.activeCutsceneMeta.backdrop === 'tech') {
          if (this.ui.currentScreen !== 'tech') {
            this.ui.openTechScreen({ showFirstGuide: false });
          }
        } else {
          this.prepareMainBackdropForCutscene();
        }
        this.ui.openGalStage(
          this.activeCutsceneMeta,
          this.cutsceneQueue[0],
          1,
          this.cutsceneQueue.length,
          this.cutsceneQueue.length <= 1
        );
        this.triggerGalBeatAudio(this.cutsceneQueue[0]);
        this.scheduleSilentBeatIfNeeded(this.cutsceneQueue[0]);
      }
      this.broadcastDevState();
    }

    triggerGalBeatAudio(beat) {
      if (!beat) return;
      if (beat.qbAnim === 'enter' || beat.protagAnim === 'enter') {
        this.playSfx('gal_enter');
      } else if (beat.qbAnim === 'portal_out' || beat.qbAnim === 'drift_out' || beat.protagAnim === 'fade_out') {
        this.playSfx('gal_leave');
      }
    }

    scheduleSilentBeatIfNeeded(beat) {
      clearTimeout(this.silentBeatTimer);
      this.silentBeatTimer = null;
      if (beat && beat.silentBeat && beat.waitMs > 0) {
        this.silentBeatTimer = setTimeout(() => {
          this.advanceCutscene();
        }, beat.waitMs);
      }
    }

    advanceCutscene() {
      clearTimeout(this.silentBeatTimer);
      this.silentBeatTimer = null;
      if (!this.cutsceneQueue.length || this.cutsceneLineIdx + 1 >= this.cutsceneQueue.length) {
        if (this.activeCutsceneMeta && this.activeCutsceneMeta.presentation === 'epilogue_bubble') {
          return;
        }
        this.finishCutscene();
        return;
      }
      this.cutsceneLineIdx += 1;
      const beat = this.cutsceneQueue[this.cutsceneLineIdx];
      const isLast = this.cutsceneLineIdx === this.cutsceneQueue.length - 1;
      if (this.activeCutsceneMeta && this.activeCutsceneMeta.presentation === 'epilogue_bubble') {
        this.playSfx('gal_advance');
        this.ui.renderEpilogueBubbleLine(beat, this.cutsceneLineIdx + 1, this.cutsceneQueue.length, isLast);
      } else {
        this.playSfx('gal_advance');
        this.ui.renderGalBeat(beat, this.cutsceneLineIdx + 1, this.cutsceneQueue.length, isLast);
        this.triggerGalBeatAudio(beat);
        this.scheduleSilentBeatIfNeeded(beat);
      }
    }

    skipCutscene() {
      if (!this.onCutsceneComplete && !this.cutsceneQueue.length && !this.activeCutsceneMeta) return;
      this.finishCutscene();
    }

    finishCutscene() {
      clearTimeout(this.silentBeatTimer);
      this.silentBeatTimer = null;
      this.ui.closeGalStage();
      if (typeof this.ui.closeEpilogueBubble === 'function') this.ui.closeEpilogueBubble();
      const cb = this.onCutsceneComplete;
      this.onCutsceneComplete = null;
      this.cutsceneQueue = [];
      this.activeCutsceneMeta = null;
      if (cb) cb();
    }

    // ==================== 局内主循环启动 ====================
    clearMonsterTimers() {
      if (Array.isArray(this.monsterTimers) && this.monsterTimers.length) {
        this.monsterTimers.forEach(id => clearTimeout(id));
        this.monsterTimers = [];
      }
      this.awakeningMonsterMode = false;
    }

    clearFeedbackTimers() {
      if (Array.isArray(this.feedbackTimers) && this.feedbackTimers.length) {
        this.feedbackTimers.forEach(id => clearTimeout(id));
        this.feedbackTimers = [];
      }
    }

    // 错峰推送操作反馈推文（不阻塞世界时钟，同时留出清晰阅读节奏）
    scheduleStaggeredFeedback(posts) {
      if (!Array.isArray(posts) || !posts.length) return;
      const scale = Math.min(2.4, Math.max(1.0, this.speedMult || 1.0));
      const baseDelays = [240, 1100, 1960];
      posts.forEach((post, idx) => {
        const delayMs = Math.round((baseDelays[idx] ?? (240 + idx * 860)) / scale);
        const tid = setTimeout(() => {
          if (!this.running || this.closingBlueMode || this.awakeningMonsterMode) return;
          this.pushFeedPost(post, true);
          this.ui.scrollFeedToBottom(true);
        }, delayMs);
        this.feedbackTimers.push(tid);
      });
    }

    beginMainRun(chapterBanner) {
      this.clearMonsterTimers();
      this.clearFeedbackTimers();
      this.hawkes.resetRun();
      this.director.resetRun();
      this.activeEvent = null;
      this.popupRemain = 0;
      this.popupBuzzQueue = [];
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.feedPosts = [];
      this.lastEventLeadIndex = -1;
      this.reboundPosts = [];
      this.reboundIdx = 0;
      this.closingBlueMode = false;
      this.startedWithAllFixedBlue = this.saveStore.hasAllFixedBlueTechs();
      const dock = document.getElementById('uiBottomDock');
      if (dock) dock.classList.remove('locked');
      this.pendingAlertTicker = null;
      this.simAcc = 0;
      this.ecoAcc = 0;
      this.tickerAcc = 0;
      this.paused = false;

      this.devSnapshots = [];
      this.devSnapCursor = -1;
      this.devWaveHistory = [];
      this.devDiffLogs = [];

      this.ui.resetMainScreen(this.saveStore.data.redFirstCleared);
      this.restoreSpeedAfterEvent();
      if (!this.saveStore.data.redFirstCleared && this.speedMult >= 4.0) this.speedMult = 1.0;
      this.ui.updateSpeedButton(this.speedMult, !!this.saveStore.data.redFirstCleared);
      this.ui.switchScreen('main');
      this.syncMainHUD();
      this.syncAudioForRun();
      if (this.audio && !IS_DEV_EMBED && this.audioUnlocked && !this.audio.isPlaying) {
        this.audio.startBgm(0.8);
      }

      for (let k = 0; k < 3; k++) {
        const eco = this.director.emitOneEcoPost(0);
        if (eco && eco.post) this.pushFeedPost(eco.post, false);
      }
      this.setTicker(this.director.rollNewsTicker(), false);

      if (chapterBanner) {
        this.ui.showChapterBanner(chapterBanner);
      }

      if (IS_DEV_EMBED) {
        this.recordDevLog(`🎮 开局 | 第 ${this.saveStore.data.runCount} 周目 | 初始资金 ${Math.floor(this.hawkes.gold)} G`);
        this.pushDevWavePoint();
        this.captureDevSnapshot('开局初始帧');
        this.broadcastDevState();
      }

      this.running = true;
      this.lastTs = performance.now();
      this.rafId = root.requestAnimationFrame((ts) => this.tick(ts));
    }

    stopLoop() {
      this.running = false;
      this.clearMonsterTimers();
      this.clearFeedbackTimers();
      if (this.rafId) {
        root.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    formatCurrentDate() {
      if (this.hawkes.reboundMode) {
        const p = Math.min(1, this.hawkes.reboundElapsed / 17.5);
        const startM = 2027 * 12 + 0;
        const endM = 2032 * 12 + 2;
        const curM = Math.floor(startM + (endM - startM) * p);
        const y = Math.floor(curM / 12);
        const m = String((curM % 12) + 1).padStart(2, '0');
        const d = String(Math.floor(((this.hawkes.reboundElapsed * 17) % 27) + 1)).padStart(2, '0');
        return `${y}.${m}.${d}`;
      }
      const tl = DATA.ERA_TIMELINE[this.hawkes.eraIdx];
      const frac = Math.min(1, Math.max(0, (this.hawkes.time - tl.startSec) / Math.max(1, tl.endSec - tl.startSec)));
      const startMs = Date.UTC(tl.startYear, (tl.startMonth || 1) - 1, tl.startDay || 1);
      const endMs = Date.UTC(tl.endYear, (tl.endMonth || 12) - 1, tl.endDay || 31);
      const cur = new Date(startMs + Math.round((endMs - startMs) * frac));
      const y = cur.getUTCFullYear();
      const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
      const d = String(cur.getUTCDate()).padStart(2, '0');
      return `${y}.${m}.${d}`;
    }

    getBaseGameSpeed() {
      const f = Math.max(0, Math.min(3, (this.saveStore && this.saveStore.data && this.saveStore.data.farthestEraReached) || 0));
      return BASE_SPEED_BY_FARTHEST_ERA[f] || 1.0;
    }

    getTickerPlaybackRate() {
      if (!this.running || this.paused) return 0;
      const slow = this.activeEvent ? this.getPopupTimeScale() : 1.0;
      return slow * this.getBaseGameSpeed() * (this.speedMult || 1.0);
    }

    // 弹窗期世界流速随年代递增：E1 20%、E2 22.5%、E3 25%、E4 30%
    getPopupTimeScale() {
      const eraIdx = this.hawkes ? this.hawkes.eraIdx : 0;
      const scales = [0.20, 0.225, 0.25, 0.30];
      return scales[eraIdx] !== undefined ? scales[eraIdx] : 0.20;
    }

    togglePlayerSpeed() {
      if (this.closingBlueMode) return;
      this.resumeSpeedAfterEvent = null;
      const canUltra = !!(this.saveStore && this.saveStore.data && this.saveStore.data.redFirstCleared);
      if (this.speedMult < 1.5) {
        this.speedMult = 2.0;
      } else if (canUltra && this.speedMult < 4.0) {
        this.speedMult = 5.0;
      } else {
        this.speedMult = 1.0;
      }
      if (this.ui && typeof this.ui.updateSpeedButton === 'function') {
        this.ui.updateSpeedButton(this.speedMult, canUltra);
      }
      if (this.ui && typeof this.ui.setTickerPlaybackRate === 'function') {
        this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
      }
      if (IS_DEV_EMBED) {
        this.broadcastDevState();
      }
    }

    dropSpeedForEvent() {
      if (this.speedMult === 2.0 || this.speedMult === 5.0) {
        this.resumeSpeedAfterEvent = this.speedMult;
        this.speedMult = 1.0;
        const canUltra = !!(this.saveStore && this.saveStore.data && this.saveStore.data.redFirstCleared);
        if (this.ui && typeof this.ui.updateSpeedButton === 'function') {
          this.ui.updateSpeedButton(this.speedMult, canUltra);
        }
        if (this.ui && typeof this.ui.setTickerPlaybackRate === 'function') {
          this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
        }
      }
    }

    restoreSpeedAfterEvent() {
      if (this.resumeSpeedAfterEvent !== null) {
        this.speedMult = this.resumeSpeedAfterEvent;
        this.resumeSpeedAfterEvent = null;
        const canUltra = !!(this.saveStore && this.saveStore.data && this.saveStore.data.redFirstCleared);
        if (this.ui && typeof this.ui.updateSpeedButton === 'function') {
          this.ui.updateSpeedButton(this.speedMult, canUltra);
        }
        if (this.ui && typeof this.ui.setTickerPlaybackRate === 'function') {
          this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
        }
      }
    }

    resetSpeedTo1x() {
      this.resumeSpeedAfterEvent = null;
      const changed = this.speedMult !== 1.0;
      this.speedMult = 1.0;
      const canUltra = !!(this.saveStore && this.saveStore.data && this.saveStore.data.redFirstCleared);
      if (this.ui && typeof this.ui.updateSpeedButton === 'function') {
        this.ui.updateSpeedButton(this.speedMult, canUltra);
      }
      if (this.ui && typeof this.ui.setTickerPlaybackRate === 'function') {
        this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
      }
      if (changed && IS_DEV_EMBED) {
        this.broadcastDevState();
      }
    }

    setTicker(text, isAlert = false) {
      this.currentTickerText = text;
      this.currentTickerAlert = !!isAlert;
      if (isAlert) this.playSfx('ticker_alert');
      this.ui.setTicker(text, isAlert, this.getTickerPlaybackRate());
    }

    onTickerScrollFinished() {
      if (!this.running || this.closingBlueMode || this.ui.currentScreen !== 'main') return;
      if (this.hawkes.reboundMode) {
        this.setTicker(uiCopy('act4_rebound_ticker', '快讯刷新异常：多地信号同时涌入，历史旧档正在高频重现……'), true);
        return;
      }
      if (this.pendingAlertTicker) {
        const nextAlert = this.pendingAlertTicker;
        this.pendingAlertTicker = null;
        this.setTicker(nextAlert, true);
        return;
      }
      this.setTicker(this.director.rollNewsTicker(), false);
    }

    pushFeedPost(post, smooth = true) {
      if (!post) return;
      this.feedPosts.push(post);
      if (this.feedPosts.length > 120) {
        this.feedPosts.shift();
        if (this.lastEventLeadIndex >= 0) {
          this.lastEventLeadIndex = Math.max(0, this.lastEventLeadIndex - 1);
        }
      }
      this.ui.appendFeedPost(post, smooth);
      if (smooth && post.magic && !this.closingBlueMode) {
        const nowMs = performance.now();
        if (nowMs - this.lastMagicPostSfxTs >= 900) {
          this.lastMagicPostSfxTs = nowMs;
          this.playSfx('post_magic');
        }
      }
    }

    syncMainHUD() {
      const bp = this.saveStore.getBlueProgress ? this.saveStore.getBlueProgress() : 0;
      const useClearTheme = this.saveStore.isBlueModeActive() && this.hawkes.heat < 42
        && (bp >= 0.65 || (this.hawkes.eraIdx === 3 && bp >= 0.40));
      const eraCode = useClearTheme ? 'Act3' : this.hawkes.getEraCode();
      const wx = this.director.getCurrentWeatherTag();
      this.ui.updateMainHUD({
        eraTheme: eraCode,
        dateStr: this.formatCurrentDate(),
        weather: wx,
        heat: this.hawkes.heat,
        pollution: this.hawkes.pollution,
        gold: Math.floor(this.hawkes.gold),
        reboundMode: this.hawkes.reboundMode,
        reopenQuestion: this.saveStore.data.redFirstCleared
      });
    }

    // ==================== 核心帧循环（支持联调倍速与逐帧） ====================
    tick(ts) {
      if (!this.running) return;
      const rawDt = Math.min(0.08, Math.max(0, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (this.ui && typeof this.ui.setTickerPlaybackRate === 'function') {
        this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
      }

      if (!this.paused && !this.closingBlueMode) {
        const baseSpeed = this.getBaseGameSpeed();
        const scaledRealDt = rawDt * baseSpeed * this.speedMult;

        // 1. 弹窗倒计时、自动托管与混播队列（基准 30.0 秒，随全局基础倍速缩放，不受弹窗世界减速影响）
        if (this.activeEvent) {
          const dispDt = rawDt * this.speedMult;

          if (this.autoSelectPending) {
            // 自动择优高亮展示期（0.65s）：暂缓弹窗倒计时，高亮结束后自动执行
            this.autoSelectPending.remain -= dispDt;
            if (this.autoSelectPending.remain <= 0) {
              const chosenSlot = this.autoSelectPending.slot;
              this.autoSelectPending = null;
              this.handleEventOptionClick(chosenSlot, { isAuto: true });
            }
          } else {
            this.popupRemain = Math.max(0, this.popupRemain - scaledRealDt);
            const dispRemain = this.popupRemain / baseSpeed;
            this.ui.updatePopupTimer(dispRemain, POPUP_BASE_DURATION_SEC / baseSpeed);
            const ceilSec = Math.ceil(dispRemain);
            if (dispRemain > 0 && dispRemain <= 3.0 && ceilSec !== this.lastPopupTickSec) {
              this.lastPopupTickSec = ceilSec;
              this.playSfx('popup_tick');
            }
            this.ui.refreshPopupAffordability(this.activeEvent.options, this.hawkes.gold);

            // E 线时代托管基建（E1→T0113 / E2→T0149）：常规事件满 3s 自动择优高亮执行；高光事件永不自动选
            const autoTech = this.hawkes.getActiveAutoPilotTech();
            if (autoTech && !this.activeEvent.isHighlight) {
              this.autoSelectElapsed += dispDt;
              const autoRemain = Math.max(0, AUTO_SELECT_DELAY_SEC - this.autoSelectElapsed);
              if (autoRemain > 0) {
                this.ui.updatePopupAutoPilot({
                  mode: 'countdown',
                  techName: autoTech.name,
                  remainSec: autoRemain
                });
              } else {
                const bestOpt = this.hawkes.pickBestAffordableOption(this.activeEvent);
                if (bestOpt) {
                  this.autoSelectPending = {
                    slot: bestOpt.slot,
                    techName: autoTech.name,
                    remain: AUTO_PICK_HIGHLIGHT_SEC
                  };
                  const pickedTech = bestOpt.techId ? DATA.TECH_BY_ID[bestOpt.techId] : null;
                  this.playSfx('ui_click');
                  this.ui.highlightAutoPickedOption(bestOpt.slot, autoTech.name, pickedTech ? pickedTech.name : bestOpt.techId);
                } else {
                  this.ui.updatePopupAutoPilot({
                    mode: 'no_funds',
                    techName: autoTech.name
                  });
                }
              }
            }

            this.popupBuzzAcc += scaledRealDt;
            if (this.popupBuzzAcc >= 3.60 && this.popupBuzzQueue.length > 0) {
              this.popupBuzzAcc = 0;
              const item = this.popupBuzzQueue.shift();
              const parsed = ENG.parseLineTweet(item.raw);
              this.pushFeedPost(this.director.makePostObject(parsed.name, parsed.text, item.isMagicHint, null), true);
            }

            if (this.popupRemain <= 0 && !this.autoSelectPending) {
              this.handleEventIgnore(true);
            }
          }
        }

        // 2. REB-01 灰屏退场回弹推文加速播放
        if (this.hawkes.reboundMode) {
          this.reboundPostAcc += scaledRealDt;
          if (this.reboundPostAcc >= 1.35 && this.reboundIdx < this.reboundPosts.length) {
            this.reboundPostAcc = 0;
            const raw = this.reboundPosts[this.reboundIdx++];
            const parsed = ENG.parseLineTweet(raw);
            this.pushFeedPost(this.director.makePostObject(parsed.name, parsed.text, true, null), true);
            this.ui.scrollFeedToBottom(true);
          }
        }

        // 3. 霍克斯引擎步进（弹窗期间按时代流速减缓世界推进）
        const timeScale = this.activeEvent ? this.getPopupTimeScale() : 1.0;
        this.simAcc += scaledRealDt * timeScale;
        while (this.simAcc >= ENG.STEP_DT) {
          this.simAcc -= ENG.STEP_DT;
          if (IS_DEV_EMBED && this.devSnapCursor < this.devSnapshots.length - 1) {
            this.restoreDevSnapshot(this.devSnapCursor + 1);
            continue;
          }
          const stop = this.stepOneHawkesFrame(ENG.STEP_DT);
          if (stop) {
            if (!this.running) return;
            break;
          }
          if (this.activeEvent) {
            this.simAcc = 0;
            break;
          }
        }

        // 4. 正常态日常生态流（快讯由整句完整滚出屏幕后的 onTickerScrollFinished 自动续播）
        if (!this.activeEvent && !this.hawkes.reboundMode) {
          this.ecoAcc += scaledRealDt;
          const ecoCadence = this.hawkes.eraIdx === 0 ? 3.2 : (this.hawkes.eraIdx === 1 ? 2.7 : (this.hawkes.eraIdx === 2 ? 2.3 : 2.1));
          if (this.ecoAcc >= ecoCadence) {
            this.ecoAcc = 0;
            this.emitEcoPostNow();
          }
        }

        this.syncMainHUD();
        this.audioSyncAcc += rawDt;
        if (this.audioSyncAcc >= 0.2) {
          this.audioSyncAcc = 0;
          this.syncAudioForRun();
        }
        if (IS_DEV_EMBED) {
          this.devBroadcastAcc += rawDt;
          if (this.devBroadcastAcc >= 0.12) {
            this.devBroadcastAcc = 0;
            this.broadcastDevState();
          }
        }
      }

      this.rafId = root.requestAnimationFrame((nextTs) => this.tick(nextTs));
    }

    emitEcoPostNow() {
      const eco = this.director.emitOneEcoPost(this.hawkes.time);
      if (eco && eco.post) {
        this.pushFeedPost(eco.post, true);
        if (eco.tickerAlert) {
          // 待当前滚动快讯完整离开屏幕后立刻接播警报快讯，绝不中途截断
          this.pendingAlertTicker = eco.tickerAlert;
          if (IS_DEV_EMBED) this.recordDevLog('🚨 [盲听 L3 快讯劫持] ' + eco.tickerAlert.slice(0, 28));
        }
      }
    }

    stepOneHawkesFrame(dt) {
      this.director.decayMoods(dt);
      const res = this.hawkes.stepDiscrete(dt, !this.activeEvent);

      if (res.eraChanged !== null) {
        this.onEraTransition(res.eraChanged);
      }
      if (IS_DEV_EMBED) {
        this.pushDevWavePoint();
        this.captureDevSnapshot(`Step #${this.hawkes.step}`);
      }
      if (res.awakened) {
        this.onWorldAwakened();
        return true;
      }
      if (res.reachedEnd) {
        this.onReached11Min();
        // 注意：触发 REB-01 灰屏回弹时游戏循环必须继续运行以播放回弹推文并推进至觉醒结算！
        return !this.running || this.closingBlueMode;
      }
      if (res.detectedEvent && !this.activeEvent) {
        this.triggerPopupEvent(res.detectedEvent);
      }
      return false;
    }

    onEraTransition(newEraIdx) {
      const eraInfo = DATA.ERA_TIMELINE[newEraIdx];
      if (newEraIdx === 3) {
        // 进入生成式 AI 时代时自动将 2x/5x 加速退回 1x，避免高速误入高压期
        this.resetSpeedTo1x();
      }
      this.ui.showToast(`进入${eraInfo.name}`);
      if (IS_DEV_EMBED) {
        this.recordDevLog(`📅 [跨时代] 进入 ${eraInfo.name} | G=${Math.floor(this.hawkes.gold)}`);
      }
    }

    getPopupAutoPilotMeta(payload) {
      const autoTech = this.hawkes ? this.hawkes.getActiveAutoPilotTech() : null;
      if (!autoTech || !payload) return null;
      return {
        techId: autoTech.id,
        techName: autoTech.name,
        isHighlight: !!payload.isHighlight,
        delaySec: AUTO_SELECT_DELAY_SEC
      };
    }

    // ==================== 突发事件弹窗 ====================
    triggerPopupEvent(detected) {
      const payload = this.director.resolveEventPayload(detected);
      if (!payload) return;

      if (payload.id === 'E2-K2') {
        this.saveStore.data.seenE2K2 = true;
        this.saveStore.save();
      } else if (payload.id === 'E3-K1') {
        this.saveStore.data.seenE3K1 = true;
        this.saveStore.save();
      }

      this.activeEvent = payload;
      this.popupRemain = POPUP_BASE_DURATION_SEC;
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.lastPopupTickSec = -1;
      this.popupBuzzAcc = 0.6;
      this.popupBuzzQueue = this.director.buildPopupBuzzQueue(payload);
      this.dropSpeedForEvent();
      this.playSfx('popup_appear');
      this.syncAudioForRun();

      if (payload.leadPool && payload.leadPool.length) {
        const leadRaw = payload.leadPool[Math.floor(Math.random() * payload.leadPool.length)];
        const p = ENG.parseLineTweet(leadRaw);
        const leadWeight = payload.isHighlight ? 'surge' : 'high';
        const leadPulse = (payload.isHighlight || this.hawkes.heat >= 55) ? 'both' : 'rt';
        this.pushFeedPost(this.director.makePostObject(p.name, p.text, true, null, { weight: leadWeight, pulse: leadPulse }), true);
        this.lastEventLeadIndex = this.feedPosts.length - 1;
      } else {
        this.lastEventLeadIndex = this.feedPosts.length;
      }

      const baseSpeed = this.getBaseGameSpeed();
      this.ui.openEventPopup(
        payload,
        this.hawkes.gold,
        IS_DEV_EMBED && this.devPeek,
        POPUP_BASE_DURATION_SEC / baseSpeed,
        this.getPopupAutoPilotMeta(payload)
      );
      if (IS_DEV_EMBED) {
        this.recordDevLog(`⚡ [触发 ${payload.id}] ${payload.proto}@N${(payload.targetNode ?? 0) + 1} · ${payload.title.slice(0, 20)}`);
        this.captureDevSnapshot(`触发 ${payload.id}`);
        this.broadcastDevState();
      }
    }

    handleEventOptionClick(slotKey, meta = {}) {
      if (!this.activeEvent) return;
      const opt = this.activeEvent.options.find(o => o.slot === slotKey);
      if (!opt) return;

      if (opt.locked) {
        this.playSfx('action_locked');
        this.ui.showToast(`尚未解锁 ${opt.techId}`);
        return;
      }
      if (!opt.canAfford && opt.techId !== 'MAGIC') {
        this.playSfx('action_locked');
        this.ui.showToast(`资金不足（需要 ${opt.costG} G）`);
        return;
      }

      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.truncateDevFutureIfRewound();
      const ev = this.activeEvent;
      const beforeH = this.hawkes.heat;
      const beforeXM = this.hawkes.xM[ev.targetNode ?? 0];
      const result = this.hawkes.executeAction(opt.techId, ev.targetNode, opt.addTaint, ev.proto);

      // 污染度溢出 > 100%：不让操作生效，立即心智崩毁
      if (result.overflowBreakdown) {
        this.activeEvent = null;
        this.ui.closeEventPopup();
        this.restoreSpeedAfterEvent();
        this.syncMainHUD();
        if (IS_DEV_EMBED) {
          this.recordDevLog('🟣 [污染溢出] 超过 100%，操作未生效并触发心智崩毁');
          this.captureDevSnapshot('污染溢出崩毁');
          this.broadcastDevState();
        }
        this.onMentalBreakdown();
        return;
      }

      if (!result.ok) {
        if (result.insufficientGold) {
          this.playSfx('action_locked');
          this.ui.showToast(`资金不足（需要 ${result.costG} G）`);
        }
        return;
      }

      this.playSfx(opt.techId === 'MAGIC' ? 'action_magic' : 'action_gold');
      this.activeEvent = null;
      this.ui.closeEventPopup();
      this.restoreSpeedAfterEvent();
      this.syncAudioForRun();

      // 弹窗关闭后的呼吸保护窗（仅延后下次弹窗，不拖慢世界时钟），并短暂延后无关日常底噪以免顶走反馈
      this.hawkes.setPostPopupGrace();
      this.ecoAcc = -2.2;

      // 在反馈推文前插入极简分隔条（仅保留技术名，无金额与多余符号）
      const techMeta = opt.techId === 'MAGIC' ? null : DATA.TECH_BY_ID[opt.techId];
      const dividerLabel = opt.techId === 'MAGIC' ? '认知迷雾' : (techMeta ? techMeta.name : opt.techId);
      this.pushFeedPost({ isDivider: true, label: dividerLabel }, true);

      const fbPosts = this.director.onEventResolved(ev, opt, result.method, result.outcome);
      this.scheduleStaggeredFeedback(fbPosts);
      this.ui.scrollFeedToBottom(true);
      this.syncMainHUD();

      if (IS_DEV_EMBED) {
        const afterXM = this.hawkes.xM[ev.targetNode ?? 0];
        const tag = meta.isAuto ? '🤖 [自动托管执行' : '🎯 [执行';
        this.recordDevLog(`${tag} ${opt.techId}] x_M: ${beforeXM.toFixed(2)}→${afterXM.toFixed(2)} | H: ${beforeH.toFixed(1)}%→${this.hawkes.heat.toFixed(1)}%`);
        this.pushDevWavePoint();
        this.captureDevSnapshot(`${meta.isAuto ? '托管' : '操作'} ${opt.techId}`);
        this.broadcastDevState();
      }
    }

    handleEventIgnore(isTimeout = false) {
      if (!this.activeEvent) return;
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.truncateDevFutureIfRewound();
      const ev = this.activeEvent;
      this.activeEvent = null;
      this.ui.closeEventPopup();
      this.restoreSpeedAfterEvent();

      this.playSfx('action_ignore');
      this.hawkes.applyTimeoutPenalty(ev.targetNode);
      this.hawkes.setPostPopupGrace();
      this.ecoAcc = -2.0;
      const posts = this.director.onEventIgnored(ev);
      this.scheduleStaggeredFeedback(posts);
      this.ui.scrollFeedToBottom(true);
      this.syncMainHUD();
      this.syncAudioForRun();

      if (IS_DEV_EMBED) {
        this.recordDevLog(`⏳ [${isTimeout ? '超时' : '不操作'}] ${ev.id} | H=${this.hawkes.heat.toFixed(1)}%`);
        this.pushDevWavePoint();
        this.captureDevSnapshot('不操作/超时');
        this.broadcastDevState();
      }
    }

    onManualRewind() {
      if (this.hawkes.reboundMode || this.closingBlueMode || this.awakeningMonsterMode) return;
      this.playSfx('rewind_crash');
      this.activeEvent = null;
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.ui.closeEventPopup();
      this.restoreSpeedAfterEvent();
      this.concludeRun('manual');
    }

    // ==================== 终局与失败分发 ====================
    onMentalBreakdown() {
      this.stopLoop();
      this.playSfx('rewind_crash');
      const s = this.saveStore.data;
      const isFirstRunBreakdown = (s.runCount === 1 && !s.seenFirstFail);
      this.ui.playCrashOverlay(
        'breakdown',
        uiCopy('breakdown_crash_title', '灵魂宝石彻底浑浊'),
        isFirstRunBreakdown
          ? uiCopy('breakdown_crash_sub_r1', '失控的魔力再也压不住了……')
          : uiCopy('breakdown_crash_sub', '回溯阵启动了，你的意识正被拉出世界……'),
        () => {
          if (isFirstRunBreakdown) {
            const compiled = this.compileCutscene('breakdown_r1', {
              source: uiCopy('breakdown_r1_stage', '一道紫光冲破云层。你所有的魔力都失控溢了出去——这一刻，整座城市都抬头看见了。'),
              dateBadge: `${this.formatCurrentDate().slice(0, 4)}年夜空`,
              choiceText: uiCopy('breakdown_r1_choice', '退回晶壁之外')
            });
            this.playCustomLines(
              compiled.beats,
              {
                presentation: 'gal',
                backdrop: 'main',
                dateBadge: compiled.dateBadge,
                choiceText: compiled.choiceText,
                allowSkip: false
              },
              () => this.concludeRun('breakdown')
            );
          } else {
            this.concludeRun('breakdown');
          }
        }
      );
    }

    // 终局/失败触发时强制清理当前打开的突发事件弹窗，返回此前是否正处于弹窗中
    dismissActiveEventForEnding() {
      const hadPopup = !!this.activeEvent;
      this.activeEvent = null;
      this.popupRemain = 0;
      this.popupBuzzQueue = [];
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.ui.closeEventPopup();
      this.syncAudioForRun();
      return hadPopup;
    }

    onWorldAwakened() {
      this.stopLoop();
      const hadPopup = this.dismissActiveEventForEnding();
      const wasRebound = this.hawkes.reboundMode;
      const s = this.saveStore.data;
      const showMonsterSequence = (!wasRebound && s.runCount >= 2);
      // 若触发瞬间正打开事件窗口，预留 280ms 等弹窗关闭动画（240ms）完整收起后再启动后续演出
      const popupCloseWaitMs = hadPopup ? 280 : 0;

      if (!showMonsterSequence) {
        const launchCrash = () => {
          this.awakeningMonsterMode = false;
          this.playSfx('rewind_crash');
          this.ui.playCrashOverlay(
            wasRebound ? 'rebound' : 'awakened',
            uiCopy('awakened_crash_title', '魔法少女成为了世界常识'),
            wasRebound
              ? uiCopy('rebound_crash_sub', '二十年无人按压的余烬，终于还是烧透了夜空……')
              : uiCopy('awakened_crash_sub', '无数人同时望向夜空，世界把你排斥出去了……'),
            () => {
              this.concludeRun(wasRebound ? 'rebound' : 'awakened');
            }
          );
        };
        if (popupCloseWaitMs > 0) {
          this.awakeningMonsterMode = true;
          this.resetSpeedTo1x();
          const dock = document.getElementById('uiBottomDock');
          if (dock) dock.classList.add('locked');
          this.syncMainHUD();
          this.monsterTimers.push(setTimeout(launchCrash, popupCloseWaitMs));
        } else {
          launchCrash();
        }
        return;
      }

      // 第二周目起热度满 100%：先确保事件弹窗完整收起，再在信息流刷新 2~3 条魔物初现突发推文，最后进入觉醒失败遮罩与结算
      this.awakeningMonsterMode = true;
      this.resetSpeedTo1x();
      const dock = document.getElementById('uiBottomDock');
      if (dock) dock.classList.add('locked');
      this.syncMainHUD();

      const startMonsterSequence = () => {
        this.setTicker('紧急快讯：城区多处上空出现不明裂隙，请市民远离高架与空旷地带。', true);
        const monsterPosts = this.director.buildMonsterEmergencePosts();
        this.lastEventLeadIndex = this.feedPosts.length;
        const stepMs = 1300;
        const firstDelayMs = 220;

        monsterPosts.forEach((post, idx) => {
          const tid = setTimeout(() => {
            this.pushFeedPost(post, true);
            this.ui.scrollFeedToBottom(true);
          }, firstDelayMs + idx * stepMs);
          this.monsterTimers.push(tid);
        });

        const crashDelayMs = firstDelayMs + Math.max(1, monsterPosts.length) * stepMs + 550;
        const endTid = setTimeout(() => {
          this.awakeningMonsterMode = false;
          this.playSfx('rewind_crash');
          this.ui.playCrashOverlay(
            'awakened',
            uiCopy('awakened_crash_title', '魔法少女成为了世界常识'),
            '世界开始出现魔物。\n无数人同时望向夜空，你被排斥出去了……',
            () => {
              this.concludeRun('awakened');
            }
          );
        }, crashDelayMs);
        this.monsterTimers.push(endTid);
      };

      if (popupCloseWaitMs > 0) {
        this.monsterTimers.push(setTimeout(startMonsterSequence, popupCloseWaitMs));
      } else {
        startMonsterSequence();
      }
    }

    onReached11Min() {
      // 抵达 2027 终局时自动将 2x/5x 加速退回 1x，保证终局回弹/真结局演出节奏完整可读
      this.resetSpeedTo1x();
      const s = this.saveStore.data;

      // 彩蛋：第一周目直接胜利 → 《世界外的祈愿》
      if (s.runCount === 1) {
        this.stopLoop();
        this.dismissActiveEventForEnding();
        s.tasWin = true;
        this.saveStore.save();
        this.ui.showChapterBanner(DATA.CHAPTER_NAMES.easter_egg);
        const compiled = this.compileCutscene('tab_sc_03');
        this.playCustomLines(
          compiled.beats,
          {
            presentation: 'gal',
            backdrop: 'main',
            dateBadge: compiled.dateBadge,
            choiceText: compiled.choiceText,
            allowSkip: false
          },
          () => {
            this.ui.refreshTitleScreen();
            this.ui.switchScreen('title');
          }
        );
        return;
      }

      // 真结局：第四幕已解锁蓝线且全程 0 次干预 → 《终幕的最后一个结束》
      if (s.redFirstCleared && this.hawkes.interventionsCount === 0) {
        this.triggerTrueBlueEnding();
        return;
      }

      // 红方撑满 05:00（首次或仍有干预）→ REB-01 灰屏退场回弹
      this.startReboundSequence();
    }

    startReboundSequence() {
      this.activeEvent = null;
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.ui.closeEventPopup();
      this.hawkes.enterReboundMode();
      const reb = DATA.HIGHLIGHT_EVENTS['REB-01'];
      this.reboundPosts = reb
        ? [...(reb.leadPool || []), ...(reb.buzzPool || []), ...(reb.ignorePool || [])]
            .filter(raw => raw && !/^@系统提示|画面骤白|切入《|DISARM/.test(raw))
            .map(raw => raw.replace(/→\s*\*[\s\S]*$/, '').replace(/`/g, '').trim())
            .filter(Boolean)
        : [];
      this.reboundIdx = 0;
      this.reboundPostAcc = 0.2;
      this.lastEventLeadIndex = this.feedPosts.length;
      this.setTicker(uiCopy('act4_rebound_ticker', '快讯刷新异常：多地信号同时涌入，历史旧档正在高频重现……'), true);
      this.syncMainHUD();
      if (IS_DEV_EMBED) {
        this.recordDevLog('🌫️ [05:00 触发 REB-01] 灰屏退场回弹启动');
        this.captureDevSnapshot('触发 REB-01');
        this.broadcastDevState();
      }
    }

    triggerTrueBlueEnding() {
      this.closingBlueMode = true;
      this.activeEvent = null;
      this.autoSelectElapsed = 0;
      this.autoSelectPending = null;
      this.ui.closeEventPopup();

      // 抵达 2026.12.31 后自动弹回 1× 并锁定时间与底部重开栏
      this.speedMult = 1.0;
      this.resumeSpeedAfterEvent = null;
      if (typeof this.ui.updateSpeedButton === 'function') {
        this.ui.updateSpeedButton(1.0, true);
      }
      if (typeof this.ui.setTickerPlaybackRate === 'function') {
        this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
      }
      const dock = document.getElementById('uiBottomDock');
      if (dock) dock.classList.add('locked');

      const s = this.saveStore.data;
      s.blueZeroWin = true;
      s.highestAct = 5;
      this.saveStore.save();

      this.ui.updateMainHUD({
        eraTheme: 'Act3',
        dateStr: '2026.12.31',
        weather: 'sunny',
        heat: Math.min(18, this.hawkes.heat),
        pollution: 0,
        gold: Math.floor(this.hawkes.gold),
        reboundMode: false,
        lockDock: true,
        reopenQuestion: false
      });
      this.setTicker(uiCopy('act4_true_end_ticker', '气象与生活：今明两日晴朗微风，周末旧纺纱厂草地市集与河滨音乐会照常开放'), false);
      this.ui.showChapterBanner(DATA.CHAPTER_NAMES.epilogue);

      // 终幕开启：BGM 丝滑退回纯粹温润的 AERO 电钢琴
      if (this.audio && !IS_DEV_EMBED) {
        this.audio.setGameState({
          eraIdx: 0,
          blueProgress: 1.0,
          popupDucked: false,
          reboundMode: false,
          epilogueMode: true,
          overrideMorph: 0.0
        });
      }

      // 终幕谢幕顺次：阿橘和豆豆 → 暖流推文1 → 城东老陈头 → 夜航慢行 → 暖流推文2 → 老林的城市笔记 → 雨后青叶
      const citizenArcs = Array.isArray(DATA.CITIZEN_ARCS) ? DATA.CITIZEN_ARCS : [];
      const getCitizenLast = (cid) => {
        const arc = citizenArcs.find(a => a.id === cid);
        if (!arc || !Array.isArray(arc.nodes) || !arc.nodes.length) return null;
        const lastNode = arc.nodes[arc.nodes.length - 1];
        const handle = String(lastNode.handle || '@城市路人').replace(/^@/, '').trim();
        const commMatch = String(arc.traj || '').match(/N[1-5]/);
        return { name: handle, text: lastNode.text, commHint: commMatch ? commMatch[0] : null };
      };

      const reb = DATA.HIGHLIGHT_EVENTS['REB-01'];
      const closingRaw = (reb && reb.bluePool && reb.bluePool.length)
        ? reb.bluePool
        : [
            '@早起赶地铁的小周：今天自己做了便当配冰茶，晒着太阳吃饭竟然有点想哭，大家都要好好生活呀。',
            '@旧档案收藏夹：偶然翻到二十年前老火车站暴雨夜那张糊得看不清的粉光图，挺怀念那个吵吵闹闹的夏天的。现在大家各自忙着过日子，挺好的。',
            '@雨后青叶：早上出门天空洗得发亮，楼下煎饼摊大爷多送了我一颗蛋。我们所经历的每个平凡的日常，也许就是连续发生的奇迹。'
          ];
      const warmPosts = closingRaw.map(raw => {
        const clean = raw.replace(/→[\s\S]*$/, '').trim();
        const p = ENG.parseLineTweet(clean);
        return { name: p.name, text: p.text, commHint: null };
      });

      const curtainPosts = [
        getCitizenLast('C1'), // 阿橘和豆豆
        warmPosts[0],         // 暖流推文1
        getCitizenLast('C3'), // 城东老陈头
        getCitizenLast('C2'), // 夜航慢行
        warmPosts[1],         // 暖流推文2
        getCitizenLast('C4'), // 老林的城市笔记
        ...warmPosts.slice(2) // 雨后青叶
      ].filter(Boolean);

      // 1× 舒缓节奏依次刷新四位暗线路人谢幕 + 终幕暖流推文
      const closingStepMs = 1400;
      curtainPosts.forEach((item, idx) => {
        setTimeout(() => {
          this.pushFeedPost(this.director.makePostObject(item.name, item.text, false, item.commHint), true);
          if (typeof this.ui.scrollFeedToBottom === 'function') this.ui.scrollFeedToBottom(true);
        }, (idx + 1) * closingStepMs);
      });

      // 推文即将刷新完毕时，先将 BGM 柔和渐弱/渐慢至完全静默，静默 2 秒后再奏响终幕曙光和弦并升起终幕气泡
      const ritardLeadMs = Math.max(1200, (curtainPosts.length - 1) * closingStepMs);
      setTimeout(() => {
        const launchEpilogueBubble = () => {
          setTimeout(() => {
            this.playSfx('epilogue_dawn');
            const compiled = this.compileCutscene('tab_sc_14');
            this.playCustomLines(
              compiled.beats,
              { presentation: 'epilogue_bubble', dateBadge: compiled.dateBadge, choiceText: compiled.choiceText },
              () => {
                this.closingBlueMode = false;
                this.stopLoop();
                this.ui.refreshTitleScreen();
                this.ui.switchScreen('title');
                setTimeout(() => this.syncAudioForMenu(), 500);
              }
            );
          }, 2000);
        };

        if (this.audio && !IS_DEV_EMBED && this.audio.isPlaying) {
          this.audio.fadeOutAndRitardando(3.2, launchEpilogueBubble);
        } else {
          setTimeout(launchEpilogueBubble, 2600);
        }
      }, ritardLeadMs);
    }

    // ==================== 结算与插入点①（周目结束演出） ====================
    concludeRun(reason) {
      this.stopLoop();
      this.restoreSpeedAfterEvent();
      const s = this.saveStore.data;
      const surviveSec = this.hawkes.time;
      const isFirstRunFail = (s.runCount === 1 && !s.seenFirstFail);
      // 首次通关进入终幕给 2 倍正常通关情报（664），随后解锁终幕蓝线；下周目起切换视角享受终幕递增倍率（满通关 ~1,102）
      const isFirstAct4Clear = (reason === 'rebound' && !s.redFirstCleared);
      const intelAward = this.saveStore.awardRunIntel(surviveSec, isFirstRunFail, { isFirstAct4Clear });
      if (isFirstAct4Clear) {
        this.saveStore.unlockAct4Blue();
      }

      const dateParts = this.formatCurrentDate().split('.');
      const reachText = `你坚持到了 ${dateParts[0]} 年 ${Number(dateParts[1])} 月`;

      const titleMap = {
        breakdown: '灵魂宝石彻底浑浊',
        awakened: s.runCount >= 2 ? '魔法少女变成了常识' : '魔法成为了常识',
        rebound: '当你闭上眼睛的那一天',
        manual: '时间再次回溯'
      };
      const consequenceText = (!isFirstRunFail && s.runCount >= 2)
        ? (reason === 'awakened'
          ? '世界开始出现魔物'
          : (reason === 'breakdown' ? '失控的魔力暴露了一切，世界开始出现魔物' : ''))
        : '';
      const gemMap = {
        breakdown: 'assets/soulgem/gem_100.png',
        awakened: 'assets/soulgem/gem_75.png',
        rebound: 'assets/soulgem/gem_50.png',
        manual: 'assets/soulgem/gem_25.png'
      };

      const snapStart = (this.lastEventLeadIndex >= 0)
        ? Math.max(0, this.lastEventLeadIndex - 3)
        : 0;
      const settlementSnapshots = this.feedPosts.slice(snapStart);

      const showAct4SpeedHint = (!isFirstAct4Clear && s.redFirstCleared && !s.seenAct4SpeedHint);
      if (showAct4SpeedHint) {
        s.seenAct4SpeedHint = true;
      }

      // 点满除「舆论场定向深耕」外的全部 15 项蓝线建制后的下一个周目，若仍有操作通关，追加温柔引导
      const showLetGoHint = (reason === 'rebound' && !isFirstAct4Clear && this.startedWithAllFixedBlue && this.hawkes.interventionsCount > 0);
      let intelFlavorText = intelAward.flavor;
      if (showAct4SpeedHint) intelFlavorText += ' 现可在右上角切换 5× 加速。';
      if (showLetGoHint) intelFlavorText += ' 要不要试试放手？';

      this.lastSettlement = {
        reason,
        gem: gemMap[reason] || 'assets/soulgem/gem_100.png',
        title: titleMap[reason] || '时间再次回溯',
        consequence: consequenceText,
        sub: reason === 'rebound' ? '二十余年过去，无人按压的余烬再次燃起' : reachText,
        intelGained: intelAward.gained,
        intelFlavor: intelFlavorText,
        snapshots: settlementSnapshots,
        reopenQuestion: s.redFirstCleared,
        hintBlue: isFirstAct4Clear,
        showFirstGuide: isFirstRunFail
      };

      // 按【演出脚本】精确拆分「结束演出前半段」与「离开升级界面宣言 pendingLeaveBeat」
      let postCompiled = null;

      if (isFirstAct4Clear) {
        postCompiled = this.compileCutscene('tab_sc_12', { part: 'entry' });
        s.pendingLeaveBeat = s.seenAct4LeaveDecl ? null : 'act4_silhouette';
      } else if (reason === 'rebound') {
        s.pendingLeaveBeat = null;
      } else if (isFirstRunFail) {
        s.seenFirstFail = true;
        postCompiled = this.compileCutscene('tab_sc_02', { part: 'entry', reason });
        s.pendingLeaveBeat = 'first_fail';
      } else if (s.seenE3K1 && !s.seenE3K1Cutscene) {
        s.seenE3K1Cutscene = true;
        postCompiled = this.compileCutscene('tab_sc_16');
        s.pendingLeaveBeat = null;
      } else if (s.seenE2K2 && !s.seenE2K2Cutscene) {
        s.seenE2K2Cutscene = true;
        postCompiled = this.compileCutscene('tab_sc_15');
        s.pendingLeaveBeat = null;
      } else if (this.hawkes.eraIdx >= 1 && !s.seenAct2FirstEnd) {
        s.seenAct2FirstEnd = true;
        postCompiled = this.compileCutscene('tab_sc_08');
        s.pendingLeaveBeat = null;
      } else if (s.runCount === 2 && !s.seenRun2End) {
        s.seenRun2End = true;
        postCompiled = this.compileCutscene('tab_sc_05', { part: 'entry' });
        s.pendingLeaveBeat = 'run2_end';
      } else if (s.farthestEraReached === 0 && !s.redFirstCleared) {
        s.pendingLeaveBeat = 'act1_repeat';
      } else {
        s.pendingLeaveBeat = null;
      }
      this.saveStore.save();

      // 全部周目结束后的「晶壁之外」演出均在进入升级界面后，于虚化升级界面前方以 Galgame 舞台呈现
      if (postCompiled && postCompiled.beats && postCompiled.beats.length) {
        this.pendingUpgradeEntryBubble = {
          lines: postCompiled.beats,
          dateBadge: postCompiled.dateBadge || '✦ 晶壁之外',
          choiceText: postCompiled.choiceText || '整理记忆与工具',
          allowSkip: postCompiled.allowSkip !== false
        };
      } else {
        this.pendingUpgradeEntryBubble = null;
      }
      this.ui.openSettlementScreen(this.lastSettlement);
      this.syncAudioForMenu();
      this.broadcastDevState();
    }

    // =========================================================================
    // 隐形 iframe 设计师联调桥（仅当 ?dev_embed=1 且位于 iframe 内时激活）
    // =========================================================================
    initDevBridge() {
      root.addEventListener('message', (e) => {
        const msg = e.data;
        if (!msg || msg.type !== 'MG_DEV_CMD') return;
        this.handleDevCommand(msg.cmd, msg.payload || {});
      });
      this.broadcastDevState();
    }

    recordDevLog(line) {
      if (!IS_DEV_EMBED) return;
      const m = Math.floor(this.hawkes.time / 60);
      const s = Math.floor(this.hawkes.time % 60);
      const ts = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      this.devDiffLogs.unshift(`[${ts}] ${line}`);
      if (this.devDiffLogs.length > 50) this.devDiffLogs.pop();
    }

    pushDevWavePoint() {
      if (!IS_DEV_EMBED) return;
      this.devWaveHistory.push({ heat: this.hawkes.heat, lambdas: [...this.hawkes.lambda] });
      if (this.devWaveHistory.length > 140) this.devWaveHistory.shift();
    }

    truncateDevFutureIfRewound() {
      if (!IS_DEV_EMBED) return;
      if (this.devSnapCursor >= 0 && this.devSnapCursor < this.devSnapshots.length - 1) {
        this.devSnapshots = this.devSnapshots.slice(0, this.devSnapCursor + 1);
      }
    }

    captureDevSnapshot(tag = '') {
      if (!IS_DEV_EMBED) return;
      this.truncateDevFutureIfRewound();
      const h = this.hawkes;
      const d = this.director;
      const snap = {
        tag,
        hawkes: {
          eraIdx: h.eraIdx, time: h.time, step: h.step, heat: h.heat, prevHeat: h.prevHeat,
          nodeHeat: [...h.nodeHeat], pollution: h.pollution, interventionsCount: h.interventionsCount,
          e1GatekeeperFired: h.e1GatekeeperFired,
          firedHighlights: Array.from(h.firedHighlights),
          reboundMode: h.reboundMode, reboundElapsed: h.reboundElapsed,
          tags: deepClone(h.tags),
          permThetaAdd: [...h.permThetaAdd], permMuMScale: [...h.permMuMScale],
          permAlphaScale: h.permAlphaScale.map(r => [...r]),
          appliedPermOps: Array.from(h.appliedPermOps),
          R: h.R.map(r => [...r]), D: [...h.D],
          edgeDamp: [...h.edgeDamp], edgeDampMult: [...h.edgeDampMult],
          selfDamp: [...h.selfDamp], selfDampMult: [...h.selfDampMult],
          nodeBetaBoost: [...h.nodeBetaBoost], nodeCapScale: [...h.nodeCapScale],
          nodeCapTimer: [...h.nodeCapTimer], satTimer: [...h.satTimer],
          eventCD: deepClone(h.eventCD), globalPopupCD: h.globalPopupCD,
          autoSparkTimer: h.autoSparkTimer, sparkCount: h.sparkCount, lastShockNode: h.lastShockNode,
          gold: h.gold, p: h.p, beta: h.beta,
          muM: [...h.muM], muE: [...h.muE], theta: [...h.theta],
          alpha: h.alpha.map(r => [...r]),
          xM: [...h.xM], xE: [...h.xE], T: [...h.T], lambda: [...h.lambda],
          prevXM: [...h.prevXM], prevT: [...h.prevT], prevLambda: [...h.prevLambda]
        },
        director: {
          moodWeights: deepClone(d.moodWeights),
          moodBaselines: deepClone(d.moodBaselines || {}),
          usedRegularEventIds: Array.from(d.usedRegularEventIds),
          resolvedEvents: deepClone(d.resolvedEvents),
          recentWarnTexts: [...d.recentWarnTexts],
          clusterLock: deepClone(d.clusterLock),
          recentNoise: [...d.recentNoise],
          topicState: {
            active: d.topicState.active.map(a => ({ topicId: a.topic.id, idx: a.idx })),
            completed: Array.from(d.topicState.completed),
            unlocked: Array.from(d.topicState.unlocked),
            cooldowns: deepClone(d.topicState.cooldowns)
          },
          citizenProgress: deepClone(d.citizenProgress),
          citizenLastPostSeq: deepClone(d.citizenLastPostSeq),
          totalAmbientPosts: d.totalAmbientPosts,
          recentTickers: [...d.recentTickers],
          lastPickedByBranch: { ...d.lastPickedByBranch }
        },
        ui: {
          activeEvent: deepClone(this.activeEvent),
          popupRemain: this.popupRemain,
          autoSelectElapsed: this.autoSelectElapsed,
          popupBuzzQueue: deepClone(this.popupBuzzQueue),
          feedPosts: deepClone(this.feedPosts),
          tickerText: this.currentTickerText,
          tickerAlert: this.currentTickerAlert,
          reboundPosts: [...this.reboundPosts],
          reboundIdx: this.reboundIdx,
          waveHistory: deepClone(this.devWaveHistory),
          diffLogs: [...this.devDiffLogs]
        }
      };
      this.devSnapshots.push(snap);
      if (this.devSnapshots.length > MAX_DEV_SNAPS) this.devSnapshots.shift();
      this.devSnapCursor = this.devSnapshots.length - 1;
    }

    restoreDevSnapshot(idx) {
      if (!IS_DEV_EMBED || !this.devSnapshots.length) return;
      const clamped = Math.max(0, Math.min(this.devSnapshots.length - 1, idx));
      this.devSnapCursor = clamped;
      const snap = this.devSnapshots[clamped];

      const h = this.hawkes;
      Object.assign(h, deepClone(snap.hawkes));
      h.firedHighlights = new Set(snap.hawkes.firedHighlights);
      h.appliedPermOps = new Set(snap.hawkes.appliedPermOps || []);

      const d = this.director;
      d.moodWeights = deepClone(snap.director.moodWeights);
      if (snap.director.moodBaselines) d.moodBaselines = deepClone(snap.director.moodBaselines);
      d.usedRegularEventIds = new Set(snap.director.usedRegularEventIds);
      d.resolvedEvents = deepClone(snap.director.resolvedEvents);
      d.recentWarnTexts = [...snap.director.recentWarnTexts];
      d.clusterLock = deepClone(snap.director.clusterLock);
      d.recentNoise = [...snap.director.recentNoise];
      const topicById = Object.fromEntries(DATA.DAILY_TOPICS.map(t => [t.id, t]));
      d.topicState = {
        active: snap.director.topicState.active
          .map(a => ({ topic: topicById[a.topicId], idx: a.idx }))
          .filter(a => a.topic),
        completed: new Set(snap.director.topicState.completed),
        unlocked: new Set(snap.director.topicState.unlocked),
        cooldowns: deepClone(snap.director.topicState.cooldowns)
      };
      d.citizenProgress = deepClone(snap.director.citizenProgress);
      d.citizenLastPostSeq = deepClone(snap.director.citizenLastPostSeq);
      d.totalAmbientPosts = snap.director.totalAmbientPosts;
      d.recentTickers = [...snap.director.recentTickers];
      if (snap.director.lastPickedByBranch) d.lastPickedByBranch = { ...snap.director.lastPickedByBranch };

      this.activeEvent = deepClone(snap.ui.activeEvent);
      this.popupRemain = snap.ui.popupRemain;
      this.autoSelectElapsed = snap.ui.autoSelectElapsed || 0;
      this.autoSelectPending = null;
      this.popupBuzzQueue = deepClone(snap.ui.popupBuzzQueue);
      this.feedPosts = deepClone(snap.ui.feedPosts);
      this.reboundPosts = [...snap.ui.reboundPosts];
      this.reboundIdx = snap.ui.reboundIdx;
      this.devWaveHistory = deepClone(snap.ui.waveHistory);
      this.devDiffLogs = [...snap.ui.diffLogs];

      // 恢复到主屏并重绘推文流与弹窗（即使之前已经结算崩毁，回退后也能直接回到崩溃前！）
      this.closingBlueMode = false;
      this.ui.switchScreen('main');
      this.ui.replaceFeedPosts(this.feedPosts);
      this.setTicker(snap.ui.tickerText, snap.ui.tickerAlert);
      if (this.activeEvent) {
        const baseSpeed = this.getBaseGameSpeed();
        this.ui.openEventPopup(
          this.activeEvent,
          this.hawkes.gold,
          this.devPeek,
          POPUP_BASE_DURATION_SEC / baseSpeed,
          this.getPopupAutoPilotMeta(this.activeEvent)
        );
        this.ui.updatePopupTimer(this.popupRemain / baseSpeed, POPUP_BASE_DURATION_SEC / baseSpeed);
      } else {
        this.ui.closeEventPopup();
      }
      this.syncMainHUD();
      if (!this.running) {
        this.running = true;
        this.lastTs = performance.now();
        this.rafId = root.requestAnimationFrame((ts) => this.tick(ts));
      }
      this.broadcastDevState();
    }

    handleDevCommand(cmd, payload) {
      if (cmd === 'ping') {
        this.broadcastDevState();
        return;
      }
      if (cmd === 'set_paused') {
        this.paused = !!payload.paused;
        if (this.ui && typeof this.ui.setTickerPlaybackRate === 'function') {
          this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
        }
        this.broadcastDevState();
        return;
      }
      if (cmd === 'set_speed') {
        this.resumeSpeedAfterEvent = null;
        this.speedMult = Number(payload.speed) || 1.0;
        if (this.ui && typeof this.ui.updateSpeedButton === 'function') {
          const canUltra = !!(this.saveStore && this.saveStore.data && this.saveStore.data.redFirstCleared);
          this.ui.updateSpeedButton(this.speedMult, canUltra);
        }
        if (this.ui && typeof this.ui.setTickerPlaybackRate === 'function') {
          this.ui.setTickerPlaybackRate(this.getTickerPlaybackRate());
        }
        this.broadcastDevState();
        return;
      }
      if (cmd === 'step_frames') {
        this.paused = true;
        const count = Math.max(1, Number(payload.count) || 1);
        if (this.ui.currentScreen !== 'main') this.beginMainRun(null);
        this.paused = true;
        for (let k = 0; k < count; k++) {
          if (this.devSnapCursor < this.devSnapshots.length - 1) {
            this.restoreDevSnapshot(this.devSnapCursor + 1);
            continue;
          }
          if (!this.running) break;
          // 弹窗期间也按 0.5s 推倒计时并按 0.3x 推数学
          if (this.activeEvent) {
            const baseSpeed = this.getBaseGameSpeed();
            this.popupRemain = Math.max(0, this.popupRemain - ENG.STEP_DT);
            this.ui.updatePopupTimer(this.popupRemain / baseSpeed, POPUP_BASE_DURATION_SEC / baseSpeed);
            const autoTech = this.hawkes.getActiveAutoPilotTech();
            if (autoTech && !this.activeEvent.isHighlight) {
              this.autoSelectElapsed += ENG.STEP_DT / baseSpeed;
              if (this.autoSelectElapsed >= AUTO_SELECT_DELAY_SEC) {
                const bestOpt = this.hawkes.pickBestAffordableOption(this.activeEvent);
                if (bestOpt) {
                  this.handleEventOptionClick(bestOpt.slot, { isAuto: true });
                  continue;
                }
              }
            }
            if (this.popupRemain <= 0) { this.handleEventIgnore(true); continue; }
          }
          const simDt = this.activeEvent ? ENG.STEP_DT * this.getPopupTimeScale() : ENG.STEP_DT;
          if (!this.activeEvent && !this.hawkes.reboundMode) {
            this.ecoAcc += ENG.STEP_DT;
            if (this.ecoAcc >= 2.5) { this.ecoAcc = 0; this.emitEcoPostNow(); }
          }
          const stop = this.stepOneHawkesFrame(simDt);
          if (stop) break;
        }
        this.syncMainHUD();
        this.broadcastDevState();
        return;
      }
      if (cmd === 'rewind_frames') {
        this.paused = true;
        const count = Math.max(1, Number(payload.count) || 1);
        if (this.devSnapCursor > 0) this.restoreDevSnapshot(this.devSnapCursor - count);
        return;
      }
      if (cmd === 'restore_snapshot') {
        this.paused = true;
        this.restoreDevSnapshot(Number(payload.index) || 0);
        return;
      }
      if (cmd === 'apply_preset') {
        const s = this.saveStore.data;
        const key = payload.preset;
        if (key === 'run1') {
          this.saveStore.resetAll();
        } else if (key === 'mid_e2') {
          Object.assign(s, {
            runCount: 4, intelBalance: 140, farthestEraReached: 1,
            initLv: [3, 2, 0, 0], rateLv: [2, 1, 0, 0], blueSphereLv: [0, 0, 0, 0, 0], highestAct: 2,
            seenPrologueIntro: true, seenFirstFail: true, seenFirstUpgradeGuide: true,
            seenRun2Start: true, seenRun2End: true, seenRun3Start: true, seenAct2FirstStart: true,
            redFirstCleared: false, pendingLeaveBeat: null,
            unlockedTechs: ['T0123','T0048','T0124','T0084','T0044','T0023','T0040','T0079','T0016','T0077','T0115','T0045','T0085','T0086','T0091','T0094','T0117','T0095','T0101'],
            disabledTechs: []
          });
        } else if (key === 'full_red') {
          Object.assign(s, {
            runCount: 10, intelBalance: 600, farthestEraReached: 3,
            initLv: [5, 5, 5, 5], rateLv: [5, 5, 5, 5], blueSphereLv: [0, 0, 0, 0, 0], highestAct: 3,
            seenPrologueIntro: true, seenFirstFail: true, seenFirstUpgradeGuide: true,
            seenRun2Start: true, seenRun2End: true, seenRun3Start: true, seenAct2FirstStart: true,
            seenAct2FirstEnd: true, seenAct3FirstStart: true,
            redFirstCleared: false, pendingLeaveBeat: null,
            unlockedTechs: DATA.TECHS.filter(t => !DATA.IS_BLUE(t.branch)).map(t => t.id),
            disabledTechs: ['T0123','T0047','T0084','T0016']
          });
        } else if (key === 'full_blue') {
          Object.assign(s, {
            runCount: 16, intelBalance: 1600, farthestEraReached: 4,
            initLv: [5, 5, 5, 5], rateLv: [5, 5, 5, 5], blueSphereLv: [2, 1, 4, 5, 3], highestAct: 4,
            seenPrologueIntro: true, seenFirstFail: true, seenFirstUpgradeGuide: true,
            seenRun2Start: true, seenRun2End: true, seenRun3Start: true, seenAct2FirstStart: true,
            seenAct2FirstEnd: true, seenAct3FirstStart: true,
            redFirstCleared: true, seenAct4LeaveDecl: true, seenAct4FirstStart: true,
            pendingLeaveBeat: null,
            unlockedTechs: DATA.TECHS.map(t => t.id),
            disabledTechs: ['T0117','T0092','T0118','T0091','T0094','T0120','T0119','T0101','T0093','T0096','T0060','AI-08']
          });
        }
        this.ui.refreshTitleScreen();
        if (this.ui.currentScreen === 'tech') this.ui.renderTechTree();
        else this.beginMainRun(null);
        this.broadcastDevState();
        return;
      }
      if (cmd === 'jump_time') {
        const targetSec = Number(payload.sec) || 0;
        const s = this.saveStore.data;
        if (s.runCount === 0) s.runCount = 1;
        if (this.ui.currentScreen !== 'main') this.beginMainRun(null);
        this.truncateDevFutureIfRewound();
        this.activeEvent = null;
        this.autoSelectElapsed = 0;
        this.autoSelectPending = null;
        this.ui.closeEventPopup();
        this.hawkes.reboundMode = false;
        this.hawkes.reboundElapsed = 0;
        const targetEra = targetSec >= 240 ? 3 : (targetSec >= 160 ? 2 : (targetSec >= 80 ? 1 : 0));
        // 同步推进已抵达时代与资金等级，确保跳转到 E2/E3/E4 时科技树正确解锁对应时代科技
        if (targetEra > s.farthestEraReached) {
          for (let e = s.farthestEraReached + 1; e <= targetEra; e++) {
            this.saveStore.onReachEra(e);
          }
        }
        if (targetEra >= 1 && s.highestAct < 2) s.highestAct = 2;
        if (targetEra >= 2 && s.highestAct < 3) s.highestAct = 3;
        this.saveStore.save();
        if (targetEra !== this.hawkes.eraIdx) {
          this.hawkes.loadEraParameters(targetEra, false);
          this.hawkes.gold = Math.max(this.hawkes.gold, this.saveStore.getEraCashflow(targetEra).initG);
        }
        this.hawkes.time = targetSec;
        this.hawkes.globalPopupCD = 0;
        if (targetSec < 64) this.hawkes.e1GatekeeperFired = false;
        this.setTicker(this.director.rollNewsTicker(), false);
        this.syncMainHUD();
        this.recordDevLog(`⏩ [跳转时间] t=${targetSec}s (${this.hawkes.getEraCode()} · 已解锁至 E${s.farthestEraReached + 1})`);
        this.pushDevWavePoint();
        this.captureDevSnapshot(`跳转 ${targetSec}s`);
        this.broadcastDevState();
        return;
      }
      if (cmd === 'add_gold') {
        this.hawkes.gold += (Number(payload.amount) || 500);
        this.syncMainHUD();
        this.recordDevLog(`💰 [注入资金] +${payload.amount || 500} G`);
        this.captureDevSnapshot('注入资金');
        this.broadcastDevState();
        return;
      }
      if (cmd === 'add_intel') {
        this.saveStore.data.intelBalance += (Number(payload.amount) || 200);
        if (this.ui.currentScreen === 'tech') this.ui.renderTechTree();
        this.recordDevLog(`◈ [注入情报] +${payload.amount || 200} 未来情报`);
        this.broadcastDevState();
        return;
      }
      if (cmd === 'spark_node') {
        if (this.ui.currentScreen !== 'main') return;
        this.truncateDevFutureIfRewound();
        const ni = Number(payload.node) || 0;
        const amp = (Number(payload.amp) || 2.2) * (this.hawkes.tags.liarDividend ? 0.75 : 1.0) * (this.hawkes.tags.bluePrebunk ? 0.70 : 1.0);
        this.hawkes.R[ni][ni] += amp;
        this.hawkes.injectPulseRow(ni, 1.2);
        this.hawkes.computeActivation();
        this.syncMainHUD();
        this.recordDevLog(`✨ [手动点火 N${ni + 1}] R+=${amp.toFixed(2)}`);
        this.pushDevWavePoint();
        this.captureDevSnapshot(`点火 N${ni + 1}`);
        this.broadcastDevState();
        return;
      }
      if (cmd === 'force_highlight') {
        if (this.ui.currentScreen !== 'main') return;
        this.truncateDevFutureIfRewound();
        const era = this.hawkes.getEraCode();
        const map = { E1: 'E1-K2', E2: 'E2-K1', E3: 'E3-K1', E4: 'E4-K1' };
        const hid = map[era] || 'E1-K1';
        this.triggerPopupEvent({ highlightId: hid, proto: hid === 'E1-K2' ? 'M5' : 'M1', targetNode: hid === 'E1-K2' ? 4 : 3, sourceNode: null });
        return;
      }
      if (cmd === 'toggle_peek') {
        this.devPeek = !!payload.on;
        if (this.activeEvent) {
          const baseSpeed = this.getBaseGameSpeed();
          this.ui.openEventPopup(
            this.activeEvent,
            this.hawkes.gold,
            this.devPeek,
            POPUP_BASE_DURATION_SEC / baseSpeed,
            this.getPopupAutoPilotMeta(this.activeEvent)
          );
          this.ui.updatePopupTimer(this.popupRemain / baseSpeed, POPUP_BASE_DURATION_SEC / baseSpeed);
        }
        this.broadcastDevState();
        return;
      }
      if (cmd === 'goto_screen') {
        const scr = payload.screen;
        if (scr === 'tech') { this.stopLoop(); this.openUpgradeScreen(false); }
        else if (scr === 'title') { this.stopLoop(); this.ui.refreshTitleScreen(); this.ui.switchScreen('title'); }
        else if (scr === 'main') { this.beginMainRun(null); }
        this.broadcastDevState();
      }
    }

    broadcastDevState() {
      if (!IS_DEV_EMBED) return;
      const h = this.hawkes;
      const d = this.director;
      const cf = this.saveStore.getEraCashflow(h.eraIdx);
      const effAlpha = [];
      for (let r = 0; r < 5; r++) {
        effAlpha.push([0, 1, 2, 3, 4].map(c => h.getEffAlpha(r, c)));
      }
      try {
        root.parent.postMessage({
          type: 'MG_DEV_STATE',
          data: {
            screen: this.ui.currentScreen,
            running: this.running,
            paused: this.paused,
            speedMult: this.speedMult,
            baseSpeed: this.getBaseGameSpeed(),
            devPeek: this.devPeek,
            snapCursor: this.devSnapCursor,
            snapCount: this.devSnapshots.length,
            meta: {
              runCount: this.saveStore.data.runCount,
              intelBalance: this.saveStore.data.intelBalance,
              farthestEra: this.saveStore.data.farthestEraReached,
              redFirstCleared: this.saveStore.data.redFirstCleared,
              unlockedCount: this.saveStore.data.unlockedTechs.length,
              pendingLeaveBeat: this.saveStore.data.pendingLeaveBeat
            },
            hawkes: {
              eraIdx: h.eraIdx,
              eraCode: h.getEraCode(),
              time: h.time,
              step: h.step,
              heat: h.heat,
              nodeHeat: [...h.nodeHeat],
              pollution: h.pollution,
              gold: h.gold,
              netFlow: cf.net,
              upkeep: cf.upkeep,
              interventions: h.interventionsCount,
              reboundMode: h.reboundMode,
              xM: [...h.xM],
              xE: [...h.xE],
              T: [...h.T],
              rTemp: h.getRelativeTemperatures(),
              lambda: [...h.lambda],
              nodeCapScale: [...h.nodeCapScale],
              edgeDamp: [...h.edgeDamp],
              edgeDampMult: [...h.edgeDampMult],
              nodeBetaBoost: [...h.nodeBetaBoost],
              R: h.R.map(r => [...r]),
              effAlpha,
              tags: { ...h.tags },
              activeInfra: cf.activeList.map(t => ({ id: t.id, name: t.name, upkeep: t.upkeep })),
              blueList: this.saveStore.getBlueUnlockedList().map(t => ({ id: t.id, name: t.name })),
              blueSphereLv: [...(this.saveStore.data.blueSphereLv || [0, 0, 0, 0, 0])],
              blueProgress: this.saveStore.getBlueProgress ? this.saveStore.getBlueProgress() : 0
            },
            narrative: {
              activeEventId: this.activeEvent ? this.activeEvent.id : null,
              popupRemain: this.popupRemain,
              moodWeights: { ...d.moodWeights },
              moodBaselines: { ...(d.moodBaselines || {}) },
              activeTopics: d.topicState.active.map(a => `${a.topic.name}(${a.idx}/${a.topic.tweets.length})`),
              resolvedEvents: d.resolvedEvents.slice(0, 6),
              clusterLock: (d.clusterLock.comm && h.time < d.clusterLock.untilSec)
                ? `${d.clusterLock.comm}·${d.clusterLock.tier} (余${(d.clusterLock.untilSec - h.time).toFixed(0)}s)`
                : '无',
              citizenProgress: DATA.CITIZEN_ARCS.map(a => `${a.id}:${d.citizenProgress[a.id] || 0}/${(a.nodes || []).length}`)
            },
            waveHistory: this.devWaveHistory,
            diffLogs: this.devDiffLogs
          }
        }, '*');
      } catch (e) {
        // 忽略跨域静默异常
      }
    }
  }

  root.MG_ENGINE = root.MG_ENGINE || {};
  root.MG_ENGINE.GameController = GameController;
})(window);
