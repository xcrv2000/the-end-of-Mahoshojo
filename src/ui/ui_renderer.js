/* 《魔法少女的终结》纯玩家界面渲染器
 * 严守极简盲听规范：零数值公式、零节点编号、零情绪条、未解锁严格仅显 🔒 编号
 */
(function (root) {
  const DATA = root.MG_DATA;
  const MAX_FEED_NODES = 65;

  function uiCopy(key, fallback) {
    return (DATA && DATA.UI_COPY && DATA.UI_COPY[key]) ? DATA.UI_COPY[key] : fallback;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const WEATHER_META = {
    sunny:  { icon: '☀', text: '晴朗 22℃' },
    partly: { icon: '⛅', text: '多云 20℃' },
    mist:   { icon: '🌥', text: '雾散 18℃' },
    rain:   { icon: '🌧', text: '小雨 16℃' },
    crisis: { icon: '⛈', text: '阵雨 19℃' },
    haze:   { icon: '🌫', text: '霾 17℃' }
  };

  class UIRenderer {
    constructor() {
      this.ctrl = null;
      this.currentScreen = 'title';
      this.techMode = 'red'; // 'red' | 'blue'
      this.selectedTechId = 'T0123';
      this.showFirstGuide = false;
      this.guideDismissed = false;
      this.techFromTitle = false;
      this.bannerTimer = null;
      this.toastTimer = null;
      this.tickerAnim = null;
      this.tickerAnimId = 0;
      this.tickerPlaybackRate = 1.0;
      this.tickerFallbackTimer = null;
    }

    bindController(ctrl) {
      this.ctrl = ctrl;
      this.bindStaticEvents();
    }

    $(id) {
      return document.getElementById(id);
    }

    bindStaticEvents() {
      const sfx = (k) => { if (this.ctrl && this.ctrl.playSfx) this.ctrl.playSfx(k); };

      this.$('btnTitleContinue').addEventListener('click', () => {
        sfx('ui_click');
        this.ctrl.onClickContinue();
      });
      this.$('btnTitleNew').addEventListener('click', () => {
        sfx('ui_click');
        if (this.ctrl.saveStore.hasProgress()) {
          this.openDrawer('confirmReset');
        } else {
          this.ctrl.startNewRunFlow();
        }
      });
      this.$('btnTitleTech').addEventListener('click', () => {
        sfx('ui_open');
        this.ctrl.onClickOpenTechFromTitle();
      });
      this.$('btnTitleSettings').addEventListener('click', () => this.openDrawer('settings'));

      // Galgame 演出舞台点击推进与跳过
      this.$('galStage').addEventListener('click', () => this.ctrl.advanceCutscene());
      this.$('btnGalSkip').addEventListener('click', (e) => {
        e.stopPropagation();
        sfx('ui_click');
        this.ctrl.skipCutscene();
      });
      this.$('btnGalChoice').addEventListener('click', (e) => {
        e.stopPropagation();
        sfx('ui_click');
        this.ctrl.finishCutscene();
      });

      // 主界面顶部快进/设置与底部三图标
      const btnSpeed = this.$('btnMainSpeed');
      if (btnSpeed) btnSpeed.addEventListener('click', () => {
        sfx('speed_toggle');
        this.ctrl.togglePlayerSpeed();
      });
      this.$('btnMainSettings').addEventListener('click', () => this.openDrawer('settings'));
      this.$('btnDockGem').addEventListener('click', () => {
        sfx('ui_click');
        this.showToast(`灵魂宝石当前污染度：${Math.round(this.ctrl.hawkes.pollution)}%`);
      });
      this.$('btnDockGold').addEventListener('click', () => {
        sfx('ui_click');
        this.showToast(`当前可用资金：${Math.floor(this.ctrl.hawkes.gold).toLocaleString()} G`);
      });
      this.$('btnDockReopen').addEventListener('click', () => this.openDrawer('quickRestart'));

      // 10s 弹窗「什么都不做」
      this.$('btnEvtIgnore').addEventListener('click', () => this.ctrl.handleEventIgnore(false));

      // 结算界面按钮：总是流向周目间升级界面（工具整备）
      this.$('btnSettleTech').addEventListener('click', () => {
        sfx('ui_open');
        const showGuide = !!(this.ctrl.lastSettlement && this.ctrl.lastSettlement.showFirstGuide);
        this.ctrl.openUpgradeScreen(showGuide);
      });

      // 科技树界面按钮：离开升级界面进入下一周目（触发离开升级界面宣言插入点②）
      this.$('btnTechStart').addEventListener('click', () => {
        sfx('ui_click');
        this.ctrl.launchNextRunFromUpgrade(true);
      });
      this.$('btnTechCapital').addEventListener('click', () => this.openDrawer('capital'));
      this.$('btnTechBack').addEventListener('click', () => {
        sfx('ui_close');
        this.closeCrystalBubble();
        this.refreshTitleScreen();
        this.switchScreen('title');
      });
      this.$('btnTechTabRed').addEventListener('click', () => {
        sfx('ui_tab');
        this.techMode = 'red';
        const cur = DATA.TECH_BY_ID[this.selectedTechId];
        if (!cur || DATA.IS_BLUE(cur.branch)) this.selectedTechId = 'T0123';
        this.renderTechTree();
      });
      this.$('btnTechTabBlue').addEventListener('click', () => {
        sfx('ui_tab');
        this.techMode = 'blue';
        const isSphere = (DATA.BLUE_SPHERES || []).some(sp => sp.id === this.selectedTechId);
        const cur = DATA.TECH_BY_ID[this.selectedTechId];
        if (!isSphere && (!cur || !DATA.IS_BLUE(cur.branch))) this.selectedTechId = 'C00062';
        this.renderTechTree();
      });

      // 终幕上方非阻挡悬浮气泡点击推进与 ~Fin~
      const epCard = this.$('epilogueBubbleCard');
      if (epCard) epCard.addEventListener('click', () => this.ctrl.advanceCutscene());
      const epChoice = this.$('btnEpChoice');
      if (epChoice) {
        epChoice.addEventListener('click', (e) => {
          e.stopPropagation();
          sfx('ui_click');
          this.ctrl.finishCutscene();
        });
      }
      const dismissGuideBtn = this.$('btnDismissTechGuide');
      if (dismissGuideBtn) {
        dismissGuideBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          sfx('ui_close');
          this.guideDismissed = true;
          const guideEl = this.$('techGuideBanner');
          if (guideEl) guideEl.classList.remove('open');
        });
      }

      // 抽屉背景点击关闭
      this.$('drawerMask').addEventListener('click', (e) => {
        if (e.target === this.$('drawerMask')) this.closeDrawer();
      });
    }

    // 彻底清理局内视觉滤镜（灰屏/粉光热浪/污染紫晕），绝不泄露到结算、过场与升级界面！
    clearRunVisualFilters() {
      const app = this.$('app');
      app.classList.remove('mode-rebound');
      const fxHeat = this.$('fxHeat');
      if (fxHeat) {
        fxHeat.style.opacity = '0';
        fxHeat.classList.remove('pulsing');
      }
      const fxTaint = this.$('fxTaint');
      if (fxTaint) {
        fxTaint.style.opacity = '0';
      }
      const dock = this.$('uiBottomDock');
      if (dock) dock.classList.remove('locked');
      const cityView = this.$('uiCityView');
      if (cityView) cityView.classList.remove('is-haze', 'is-mist');
    }

    switchScreen(name) {
      if (name === 'title' || name === 'settlement') {
        this.closeGalStage();
      }
      this.currentScreen = name;
      const app = this.$('app');
      if (app) app.setAttribute('data-screen', name);
      if (name !== 'main') {
        this.clearRunVisualFilters();
        this.stopTickerAnimation();
        // 非局内界面切回清透 Frutiger Aero 基调
        const blueDone = this.ctrl && this.ctrl.saveStore && this.ctrl.saveStore.data.blueZeroWin;
        app.setAttribute('data-era', blueDone ? 'Act3' : 'E2');
      }
      document.querySelectorAll('#app .screen').forEach(s => s.classList.remove('active'));
      const el = this.$('screen-' + name);
      if (el) el.classList.add('active');
      this.closeDrawer();
    }

    showToast(msg) {
      const el = this.$('toast');
      el.textContent = msg;
      if (this.currentScreen === 'tech') {
        const bar = this.$('techDetailBar');
        const lift = bar && bar.offsetHeight ? (bar.offsetHeight + 24) : 184;
        el.style.bottom = `${lift}px`;
      } else {
        el.style.bottom = '';
      }
      el.classList.add('show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }

    updateSpeedButton(speedMult = 1.0, blueUnlocked = false) {
      const btn = this.$('btnMainSpeed');
      const txt = this.$('uiSpeedText');
      if (!btn || !txt) return;
      const isUltra = speedMult >= 4.0;
      const isFast = speedMult >= 1.5 && !isUltra;
      btn.classList.toggle('is-fast', isFast);
      btn.classList.toggle('is-ultra', isUltra);
      btn.setAttribute('aria-pressed', (isFast || isUltra) ? 'true' : 'false');
      btn.title = blueUnlocked ? '切换播放倍速（1× / 2× / 5×）' : '切换播放倍速（1× / 2×）';
      const svg = btn.querySelector('.speed-icon');
      if (svg) {
        if (isUltra) {
          svg.setAttribute('width', '14');
          svg.setAttribute('height', '11');
          svg.setAttribute('viewBox', '0 0 28 24');
          svg.innerHTML = '<path d="M1.5 5.5v13l7.5-6.5-7.5-6.5zm8.5 0v13l7.5-6.5L10 5.5zm8.5 0v13l7.5-6.5-7.5-6.5z"/>';
        } else {
          svg.setAttribute('width', '11');
          svg.setAttribute('height', '11');
          svg.setAttribute('viewBox', '0 0 24 24');
          svg.innerHTML = '<path d="M3 5.5v13L12 12 3 5.5zm9.5 0v13L21.5 12l-9-6.5z"/>';
        }
      }
      const label = Number.isInteger(speedMult) ? `${speedMult}×` : `${Number(speedMult).toFixed(1)}×`;
      txt.textContent = label;
    }

    showChapterBanner(title) {
      const el = this.$('chapterFloat');
      el.textContent = title;
      el.classList.add('show');
      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => el.classList.remove('show'), 2600);
    }

    // ==================== SCREEN 1: 标题界面 ====================
    refreshTitleScreen() {
      const store = this.ctrl.saveStore;
      const s = store.data;
      const btnCont = this.$('btnTitleContinue');
      const btnNew = this.$('btnTitleNew');
      const btnTech = this.$('btnTitleTech');
      const titleScreen = this.$('screen-title');
      const hasProg = store.hasProgress();

      if (titleScreen) {
        titleScreen.classList.toggle('is-cleared-night', !!s.blueZeroWin);
      }

      if (hasProg) {
        btnCont.style.display = '';
        btnCont.textContent = s.redFirstCleared ? '继续？' : '继续';
        btnNew.classList.add('secondary');
        btnNew.textContent = '新的开始';
      } else {
        // 首次进入游戏：只保留唯一的蓝色主按钮「新的开始」，不出现重复入口
        btnCont.style.display = 'none';
        btnNew.classList.remove('secondary');
        btnNew.textContent = '新的开始';
      }
      if (btnTech) {
        btnTech.disabled = !hasProg;
        btnTech.classList.toggle('is-disabled', !hasProg);
      }
      this.$('app').classList.toggle('compact-cards', !!s.settings.compactCards);
    }

    // ==================== GALGAME 演出前景层（覆盖在虚化的推文 / 升级界面前方） ====================
    setBackdropBlur(backdrop, on) {
      const mainEl = this.$('screen-main');
      const techEl = this.$('screen-tech');
      if (mainEl) mainEl.classList.toggle('gal-blur-backdrop', !!on && backdrop === 'main');
      if (techEl) techEl.classList.toggle('gal-blur-backdrop', !!on && backdrop === 'tech');
    }

    restartAnimClass(el, cls) {
      if (!el) return;
      el.classList.remove(
        'gal-anim-nod', 'gal-anim-recoil', 'gal-anim-shake',
        'gal-anim-charge-pulse', 'gal-anim-phone-glint',
        'gal-anim-portal-out', 'gal-anim-drift-out',
        'gal-anim-fade-out', 'gal-anim-silent-visit'
      );
      if (!cls) return;
      void el.offsetWidth;
      el.classList.add(cls);
    }

    openGalStage(meta, firstBeat, idx, total, isLast) {
      const stage = this.$('galStage');
      if (!stage) return;
      const backdrop = meta.backdrop || 'main';
      stage.classList.remove('mode-whiteout', 'is-silent', 'fx-charge-glow', 'fx-portal-ring', 'fx-glitch', 'backdrop-main', 'backdrop-tech');
      stage.classList.add(backdrop === 'tech' ? 'backdrop-tech' : 'backdrop-main');

      this.$('galDateBadge').textContent = meta.dateBadge || (backdrop === 'tech' ? '✦ 晶壁之外' : '2004年初夏');
      this.$('btnGalChoice').textContent = meta.choiceText || '继续';
      const skipBtn = this.$('btnGalSkip');
      if (skipBtn) {
        skipBtn.style.visibility = '';
        skipBtn.style.display = meta.allowSkip === false ? 'none' : '';
      }

      const guideEl = this.$('techGuideBanner');
      if (guideEl) guideEl.classList.remove('open');

      this.setBackdropBlur(backdrop, true);
      stage.setAttribute('aria-hidden', 'false');
      stage.classList.add('open');
      this.renderGalBeat(firstBeat, idx, total, isLast);
    }

    renderGalBeat(beat, idx, total, isLast) {
      const stage = this.$('galStage');
      const cgLayer = this.$('galCgLayer');
      const cgImg = this.$('galCgImg');
      const protagWrap = this.$('galProtagWrap');
      const protagImg = this.$('galProtagImg');
      const qbWrap = this.$('galQbWrap');
      const qbImg = this.$('galQbImg');
      const spEl = this.$('galSpeaker');
      const txtEl = this.$('galText');
      const choiceArea = this.$('galChoiceArea');
      const assets = (root.MG_CHOREO && root.MG_CHOREO.ASSETS) || null;

      if (!beat) {
        choiceArea.style.display = 'block';
        return;
      }

      // 1. 重置瞬时特效类
      stage.classList.remove('fx-charge-glow', 'fx-portal-ring', 'fx-glitch', 'mode-whiteout', 'is-silent');
      cgLayer.classList.remove('fx-tear-shake', 'fx-purple-flash');
      if (beat.silentBeat) stage.classList.add('is-silent');

      // 2. 全屏事件 CG
      const cgSrc = (beat.cg && assets && assets.cgs[beat.cg]) ? assets.cgs[beat.cg] : '';
      if (cgSrc) {
        if (cgImg.getAttribute('src') !== cgSrc) cgImg.src = cgSrc;
        cgLayer.classList.add('show');
        if (beat.fx === 'tear_shake') {
          void cgLayer.offsetWidth;
          cgLayer.classList.add('fx-tear-shake');
        } else if (beat.fx === 'purple_flash') {
          void cgLayer.offsetWidth;
          cgLayer.classList.add('fx-purple-flash');
        }
      } else {
        cgLayer.classList.remove('show');
      }

      // 3. 主角立绘（固定右侧）
      const pSrc = (beat.protag && assets && assets.sprites.protag[beat.protag]) ? assets.sprites.protag[beat.protag] : '';
      if (pSrc) {
        if (protagImg.getAttribute('src') !== pSrc) protagImg.src = pSrc;
        protagWrap.classList.add('visible');
      } else {
        protagWrap.classList.remove('visible');
      }

      // 4. QB 立绘（固定右上附近）
      const qSrc = (beat.qb && assets && assets.sprites.qb[beat.qb]) ? assets.sprites.qb[beat.qb] : '';
      if (qSrc) {
        if (qbImg.getAttribute('src') !== qSrc) qbImg.src = qSrc;
        qbWrap.classList.add('visible');
      } else {
        qbWrap.classList.remove('visible');
      }

      // 5. Galgame 说话人高亮 / 对方微暗
      const sp = String(beat.speaker || '');
      const isQbSpeaking = sp.toLowerCase() === 'qb';
      const isProtagSpeaking = sp === '主角';
      protagWrap.classList.toggle('is-dimmed', isQbSpeaking && !!pSrc && !!qSrc);
      qbWrap.classList.toggle('is-dimmed', isProtagSpeaking && !!pSrc && !!qSrc);

      // 6. 克制的动作微动效与舞台特效
      const animMap = {
        nod: 'gal-anim-nod',
        recoil: 'gal-anim-recoil',
        shake: 'gal-anim-shake',
        charge_pulse: 'gal-anim-charge-pulse',
        phone_glint: 'gal-anim-phone-glint',
        portal_out: 'gal-anim-portal-out',
        drift_out: 'gal-anim-drift-out',
        fade_out: 'gal-anim-fade-out',
        silent_visit: 'gal-anim-silent-visit'
      };
      this.restartAnimClass(protagWrap, animMap[beat.protagAnim] || '');
      this.restartAnimClass(qbWrap, animMap[beat.qbAnim] || '');

      if (beat.qbAnim === 'portal_out') {
        void stage.offsetWidth;
        stage.classList.add('fx-portal-ring');
      }
      if (beat.fx === 'charge_glow') stage.classList.add('fx-charge-glow');
      if (beat.fx === 'glitch') {
        void stage.offsetWidth;
        stage.classList.add('fx-glitch');
      }
      if (beat.fx === 'whiteout_beam' || beat.fx === 'whiteout_hold') {
        stage.classList.add('mode-whiteout');
      }

      // 7. 对话框文案（位于主角腰部附近）
      spEl.className = 'story-speaker';
      if (isQbSpeaking) {
        spEl.classList.add('familiar');
        spEl.textContent = '✦ 白色使魔';
      } else if (sp === '旁白' || !sp) {
        spEl.classList.add('narrator');
        spEl.textContent = '';
      } else {
        spEl.textContent = sp;
      }
      txtEl.textContent = beat.text || '';

      this.$('galProgress').textContent = `${idx} / ${total}`;
      choiceArea.style.display = (isLast && !beat.silentBeat) ? 'block' : 'none';
    }

    closeGalStage() {
      const stage = this.$('galStage');
      if (stage) {
        stage.classList.remove('open', 'mode-whiteout', 'is-silent', 'fx-charge-glow', 'fx-portal-ring', 'fx-glitch');
        stage.setAttribute('aria-hidden', 'true');
      }
      const skipBtn = this.$('btnGalSkip');
      if (skipBtn) skipBtn.style.visibility = '';
      const cgLayer = this.$('galCgLayer');
      if (cgLayer) cgLayer.classList.remove('show', 'fx-tear-shake', 'fx-purple-flash');
      const protagWrap = this.$('galProtagWrap');
      const qbWrap = this.$('galQbWrap');
      if (protagWrap) protagWrap.classList.remove('visible', 'is-dimmed');
      if (qbWrap) qbWrap.classList.remove('visible', 'is-dimmed');
      this.restartAnimClass(protagWrap, '');
      this.restartAnimClass(qbWrap, '');
      this.setBackdropBlur('main', false);
      this.setBackdropBlur('tech', false);
    }

    closeCrystalBubble() {
      this.closeGalStage();
    }

    // ==================== 终幕上方非阻挡悬浮气泡（下方推文流仍可滚动） ====================
    openEpilogueBubble(meta, firstLine, idx, total, isLast) {
      const badge = this.$('epBadge');
      if (badge) badge.textContent = meta.dateBadge || '✦ 终幕：风起于青萍之末';
      const btn = this.$('btnEpChoice');
      if (btn) btn.textContent = meta.choiceText || '~Fin~';
      this.renderEpilogueBubbleLine(firstLine, idx, total, isLast);
      const wrap = this.$('epilogueBubbleTop');
      if (wrap) wrap.classList.add('open');
    }

    renderEpilogueBubbleLine(lineObj, idx, total, isLast) {
      const txtEl = this.$('epText');
      const choiceArea = this.$('epChoiceArea');
      const progEl = this.$('epProgress');
      const wrap = this.$('epilogueBubbleTop');
      if (!txtEl) return;
      txtEl.textContent = lineObj ? lineObj.text : '';
      if (wrap) wrap.classList.toggle('is-starlight', !!(lineObj && lineObj.fx === 'starlight_soft'));
      if (progEl) progEl.textContent = `${idx} / ${total}`;
      if (choiceArea) choiceArea.style.display = isLast ? 'flex' : 'none';
    }

    closeEpilogueBubble() {
      const wrap = this.$('epilogueBubbleTop');
      if (wrap) wrap.classList.remove('open', 'is-starlight');
    }

    // ==================== SCREEN 3: 局内主屏 ====================
    resetMainScreen(reopenQuestion) {
      this.$('uiFeedList').innerHTML = '';
      this.$('eventModalTop').classList.remove('open');
      this.closeEpilogueBubble();
      this.$('evtOptList').innerHTML = '';
      this.$('app').classList.remove('mode-rebound');
      this.$('uiBottomDock').classList.remove('locked');
      this.$('uiTicker').classList.remove('slowed', 'alert');
      this.stopTickerAnimation();
      this.$('uiReopenLabel').textContent = reopenQuestion ? '重开？' : '重开';
    }

    updateMainHUD(vm) {
      const app = this.$('app');
      app.setAttribute('data-era', vm.eraTheme);
      app.classList.toggle('mode-rebound', !!vm.reboundMode);
      this.$('uiBottomDock').classList.toggle('locked', !!(vm.reboundMode || vm.lockDock));

      this.$('uiDate').textContent = vm.dateStr;

      // 城市风景窗与渐进天气（霾 → 雾散 → 多云 → 晴朗，滤镜严格只加在 #uiCityView 上）
      const cityView = this.$('uiCityView');
      cityView.classList.toggle('is-haze', vm.weather === 'haze');
      cityView.classList.toggle('is-mist', vm.weather === 'mist');
      const sunnyOp = vm.weather === 'sunny' ? '1' : (vm.weather === 'partly' ? '0.82' : (vm.weather === 'mist' ? '0.45' : '0'));
      const rainOp = (vm.weather === 'rain' || vm.weather === 'haze') ? '1' : (vm.weather === 'mist' ? '0.55' : (vm.weather === 'partly' ? '0.18' : '0'));
      this.$('cityImgSunny').style.opacity = sunnyOp;
      this.$('cityImgRain').style.opacity = rainOp;
      this.$('cityImgCrisis').style.opacity = vm.weather === 'crisis' ? '1' : '0';

      const wx = WEATHER_META[vm.weather] || WEATHER_META.rain;
      this.$('uiWeatherIcon').textContent = wx.icon;
      this.$('uiWeatherText').textContent = wx.text;

      // 顶部无字全局热度条 & 边缘氛围
      const heatPct = Math.min(100, Math.max(0, vm.heat));
      this.$('uiHeatFill').style.width = heatPct.toFixed(1) + '%';
      const fxHeat = this.$('fxHeat');
      if (heatPct >= 75) {
        fxHeat.style.opacity = ((heatPct - 68) / 32).toFixed(2);
        fxHeat.classList.add('pulsing');
      } else {
        fxHeat.style.opacity = '0';
        fxHeat.classList.remove('pulsing');
      }

      // 灵魂宝石 6 档状态与污染度
      const poll = Math.min(100, Math.max(0, Math.round(vm.pollution)));
      const tv = this.$('uiTaintVal');
      tv.textContent = poll + '%';
      tv.classList.toggle('warn', poll >= 70);
      let stage = 0;
      if (poll >= 100) stage = 100;
      else if (poll >= 88) stage = 95;
      else if (poll >= 68) stage = 75;
      else if (poll >= 45) stage = 50;
      else if (poll >= 18) stage = 25;
      this.$('uiSoulGem').src = `assets/soulgem/gem_${stage}.png`;
      this.$('fxTaint').style.opacity = poll > 35 ? ((poll - 35) / 85).toFixed(2) : '0';

      // 金钱与重开问号
      this.$('uiGoldVal').textContent = vm.gold.toLocaleString() + ' G';
      this.$('uiReopenLabel').textContent = vm.reopenQuestion ? '重开？' : '重开';
    }

    stopTickerAnimation() {
      this.tickerAnimId += 1;
      if (this.tickerFallbackTimer) {
        clearTimeout(this.tickerFallbackTimer);
        this.tickerFallbackTimer = null;
      }
      if (this.tickerAnim) {
        try {
          this.tickerAnim.onfinish = null;
          this.tickerAnim.cancel();
        } catch (e) {}
        this.tickerAnim = null;
      }
    }

    setTickerPlaybackRate(rate) {
      const clamped = Math.max(0, Number(rate) || 0);
      if (Math.abs(clamped - this.tickerPlaybackRate) < 0.01) return;
      this.tickerPlaybackRate = clamped;
      if (this.tickerAnim) {
        try {
          if (clamped === 0) {
            if (this.tickerAnim.playState === 'running') this.tickerAnim.pause();
          } else {
            this.tickerAnim.playbackRate = clamped;
            if (this.tickerAnim.playState === 'paused') this.tickerAnim.play();
          }
        } catch (e) {}
      }
    }

    setTicker(text, isAlert = false, playbackRate = null) {
      const wrap = this.$('uiTicker');
      const txtEl = this.$('uiTickerText');
      const trackEl = wrap ? wrap.querySelector('.ticker-track') : null;
      if (!wrap || !txtEl) return;

      this.stopTickerAnimation();
      const myId = this.tickerAnimId;
      if (playbackRate !== null && playbackRate !== undefined) {
        this.tickerPlaybackRate = Math.max(0, Number(playbackRate) || 0);
      }

      wrap.classList.toggle('alert', !!isAlert);
      txtEl.textContent = text || '';
      if (!text) return;

      const launch = () => {
        if (myId !== this.tickerAnimId) return;
        const trackW = (trackEl && trackEl.clientWidth > 20) ? trackEl.clientWidth : 300;
        const measuredW = txtEl.scrollWidth || txtEl.offsetWidth || 0;
        const textW = measuredW > 10 ? measuredW : Math.max(120, String(text).length * 12);
        const totalDist = trackW + textW + 24;
        // 恒定舒适阅读速度（约 56px/s），从右边缘完全进入并完整滚出左边缘
        const durationMs = Math.max(5500, Math.round((totalDist / 56) * 1000));

        if (typeof txtEl.animate === 'function') {
          const anim = txtEl.animate(
            [
              { transform: `translateX(${trackW + 8}px)` },
              { transform: `translateX(${-(textW + 16)}px)` }
            ],
            { duration: durationMs, easing: 'linear', fill: 'forwards' }
          );
          this.tickerAnim = anim;
          if (this.tickerPlaybackRate === 0) {
            anim.pause();
          } else {
            anim.playbackRate = this.tickerPlaybackRate;
          }
          anim.onfinish = () => {
            if (myId !== this.tickerAnimId) return;
            this.tickerAnim = null;
            if (this.ctrl && typeof this.ctrl.onTickerScrollFinished === 'function') {
              this.ctrl.onTickerScrollFinished();
            }
          };
        } else {
          txtEl.style.transform = 'translateX(0)';
          this.tickerFallbackTimer = setTimeout(() => {
            if (myId !== this.tickerAnimId) return;
            if (this.ctrl && typeof this.ctrl.onTickerScrollFinished === 'function') {
              this.ctrl.onTickerScrollFinished();
            }
          }, durationMs);
        }
      };

      // 下一帧测量真实宽度，避免切屏瞬间 clientWidth 为 0
      root.requestAnimationFrame(launch);
    }

    appendFeedPost(post, smooth = true) {
      const list = this.$('uiFeedList');
      const area = this.$('uiFeed');
      const nearBottom = (area.scrollHeight - area.scrollTop - area.clientHeight) < 130;

      if (post && post.isDivider) {
        const divHtml = `<div class="feed-action-divider"><span>${esc(post.label || '')}</span></div>`;
        list.insertAdjacentHTML('beforeend', divHtml);
        while (list.children.length > MAX_FEED_NODES) {
          list.removeChild(list.firstElementChild);
        }
        const autoScroll = this.ctrl.saveStore.data.settings.autoScroll !== false;
        if (autoScroll && (nearBottom || !smooth)) {
          requestAnimationFrame(() => {
            area.scrollTo({ top: area.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
          });
        }
        return;
      }

      const verifyHtml = post.verifyType === 'gold'
        ? '<span class="avatar-verify is-gold-v">V</span>'
        : (post.verify || post.verifyType === 'blue' ? '<span class="avatar-verify">✓</span>' : '');
      const badgeHtml = post.ai
        ? '<span class="post-ai-chip">✦ AI</span>'
        : (post.badge
          ? `<span class="era-badge ${esc(post.badge.cls)}">${post.badge.dot ? '<span class="sig-dot"></span>' : ''}${esc(post.badge.text)}</span>`
          : '');
      const timeStr = (post.time || '刚刚') + (post.locTag ? ` · ${post.locTag}` : '');
      const tailHtml = post.tail
        ? `<span class="meta-tail${post.tail.isAiNote ? ' is-e4-ai-note' : ''}">${esc(post.tail.text)}</span>`
        : '';

      const html = `
        <article class="post-card aero-glass ${post.magic ? 'is-magic-hint' : ''}">
          <div class="post-avatar-box">
            <img class="post-avatar" src="${esc(post.av)}" alt="" />
            ${verifyHtml}
          </div>
          <div class="post-body">
            <div class="post-head">
              <div class="post-author-row">
                <span class="post-name">${esc(post.name)}</span>
                ${badgeHtml}
              </div>
              <span class="post-time">${esc(timeStr)}</span>
            </div>
            <p class="post-text">${esc(post.text)}</p>
            <div class="post-meta-row">
              <span class="meta-item meta-comment">💬 <span class="meta-num">${esc(post.c)}</span></span>
              <span class="meta-item meta-rt">↻ <span class="meta-num">${esc(post.r)}</span></span>
              <span class="meta-item meta-like">♡ <span class="meta-num">${esc(post.l)}</span></span>
              ${tailHtml}
            </div>
          </div>
        </article>`;

      list.insertAdjacentHTML('beforeend', html);
      const cardEl = list.lastElementChild;

      // 克制的权重脉冲动画：仅在后台事态激烈变化（pulse 标记存在）且实时插入时触发单次轻脉冲
      if (smooth && cardEl && post.pulse) {
        const triggerPulse = (selector, cls, nextVal, delayMs) => {
          setTimeout(() => {
            if (!cardEl.isConnected) return;
            const el = cardEl.querySelector(selector);
            if (!el) return;
            const numEl = el.querySelector('.meta-num');
            if (numEl && nextVal !== undefined && nextVal !== null) {
              numEl.textContent = String(nextVal);
            }
            el.classList.remove(cls);
            void el.offsetWidth;
            el.classList.add(cls);
          }, delayMs);
        };
        if (post.pulse === 'rt' || post.pulse === 'both') {
          triggerPulse('.meta-rt', 'is-pulse-blue', post.r2, 420);
        }
        if (post.pulse === 'like' || post.pulse === 'both') {
          triggerPulse('.meta-like', 'is-pulse-red', post.l2, post.pulse === 'both' ? 620 : 420);
        }
      }

      while (list.children.length > MAX_FEED_NODES) {
        list.removeChild(list.firstElementChild);
      }

      const autoScroll = this.ctrl.saveStore.data.settings.autoScroll !== false;
      if (autoScroll && (nearBottom || !smooth)) {
        requestAnimationFrame(() => {
          area.scrollTo({ top: area.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
        });
      }
    }

    scrollFeedToBottom(smooth = true) {
      const area = this.$('uiFeed');
      if (!area) return;
      requestAnimationFrame(() => {
        area.scrollTo({ top: area.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
      });
    }

    replaceFeedPosts(posts) {
      const list = this.$('uiFeedList');
      list.innerHTML = '';
      (posts || []).forEach(p => this.appendFeedPost(p, false));
    }

    // ==================== 上方非阻挡突发事件弹窗 ====================
    openEventPopup(payload, currentGold, showDevPeek = false, maxDisplaySec = 30.0, autoPilotMeta = null) {
      this.$('evtThumb').src = payload.thumb || 'assets/thumbs/thumb_dashcam.jpg';
      this.$('evtTitle').textContent = payload.title;
      this.$('evtDesc').textContent = payload.desc;
      this.updatePopupTimer(maxDisplaySec, maxDisplaySec);

      const needManualPrompt = !!(autoPilotMeta && autoPilotMeta.isHighlight);
      const list = this.$('evtOptList');
      list.innerHTML = '';

      for (const opt of payload.options) {
        const btn = document.createElement('button');
        const isMagic = opt.slot === 'M';
        const techMeta = (!isMagic && opt.techId) ? DATA.TECH_BY_ID[opt.techId] : null;
        const branchCode = isMagic ? '' : (techMeta ? techMeta.branch : opt.slot);
        const branchCls = branchCode ? ` br-${branchCode}` : '';
        btn.className = 'opt-btn'
          + branchCls
          + (isMagic ? ' magic-opt' : '')
          + (opt.locked ? ' is-locked' : '')
          + (needManualPrompt ? ' is-manual-prompt' : '');
        btn.dataset.slot = opt.slot;
        btn.disabled = !!opt.locked;

        let costHTML = '';
        if (opt.locked) {
          costHTML = `<span class="opt-cost locked-tag">未解锁</span>`;
        } else if (isMagic) {
          costHTML = `<span class="opt-cost taint">+${opt.addTaint}%</span>`;
        } else {
          const afford = currentGold >= opt.costG;
          if (!afford) btn.classList.add('cant-afford');
          costHTML = `<span class="opt-cost">-${opt.costG} G</span>`;
        }

        // 已解锁操作开头加粗显示 [技术名称] 作为视觉锚点；未解锁仅显示 🔒 编号
        const prefixHTML = (!opt.locked && !isMagic && techMeta)
          ? `<strong class="opt-tech-tag">[${esc(techMeta.name)}]</strong>`
          : '';
        btn.innerHTML = `<span class="opt-title">${prefixHTML}${esc(opt.label)}</span>${costHTML}`;
        btn.addEventListener('click', () => this.ctrl.handleEventOptionClick(opt.slot));
        list.appendChild(btn);
      }

      if (autoPilotMeta) {
        if (autoPilotMeta.isHighlight) {
          this.updatePopupAutoPilot({ mode: 'highlight', techName: autoPilotMeta.techName });
        } else {
          this.updatePopupAutoPilot({
            mode: 'countdown',
            techName: autoPilotMeta.techName,
            remainSec: autoPilotMeta.delaySec || 3.0
          });
        }
      } else {
        this.updatePopupAutoPilot(null);
      }

      this.$('uiTicker').classList.add('slowed');
      this.$('eventModalTop').classList.add('open');
    }

    updatePopupAutoPilot(info) {
      const el = this.$('evtAutoHint');
      if (!el) return;
      if (!info) {
        el.style.display = 'none';
        el.className = 'event-auto-hint';
        el.textContent = '';
        return;
      }
      el.style.display = 'flex';
      if (info.mode === 'highlight') {
        el.className = 'event-auto-hint mode-highlight';
        el.textContent = `✦ 重要节点 · 「${info.techName}」已暂停托管，请亲自做出选择`;
      } else if (info.mode === 'picked') {
        el.className = 'event-auto-hint mode-picked';
        el.textContent = `✦ 「${info.techName}」已择优执行：[${info.pickedName || '最优方案'}]`;
      } else if (info.mode === 'no_funds') {
        el.className = 'event-auto-hint mode-nofunds';
        el.textContent = `✦ 「${info.techName}」待命中 · 当前资金不足，暂无法自动出手`;
      } else {
        el.className = 'event-auto-hint mode-countdown';
        el.textContent = `✦ 「${info.techName}」值守中 · ${Math.max(0, info.remainSec).toFixed(1)}s 后自动择优处置`;
      }
    }

    highlightAutoPickedOption(slotKey, autoTechName, pickedName) {
      const list = this.$('evtOptList');
      if (list) {
        list.querySelectorAll('.opt-btn').forEach(btn => {
          btn.classList.toggle('is-auto-picked', btn.dataset.slot === slotKey);
        });
      }
      this.updatePopupAutoPilot({ mode: 'picked', techName: autoTechName, pickedName });
    }

    refreshPopupAffordability(options, currentGold) {
      const list = this.$('evtOptList');
      for (const opt of options) {
        if (opt.locked || opt.slot === 'M') continue;
        opt.canAfford = currentGold >= opt.costG;
        const btn = list.querySelector(`[data-slot="${opt.slot}"]`);
        if (btn) btn.classList.toggle('cant-afford', !opt.canAfford);
      }
    }

    updatePopupTimer(remainSec, maxSec = 30.0) {
      const denom = Math.max(0.1, Number(maxSec) || 30.0);
      const pct = Math.max(0, Math.min(100, (remainSec / denom) * 100));
      this.$('evtTimerFill').style.width = pct.toFixed(1) + '%';
      this.$('evtTimerText').textContent = Math.max(0, remainSec).toFixed(1) + 's';
    }

    closeEventPopup() {
      this.$('eventModalTop').classList.remove('open');
      this.$('evtOptList').innerHTML = '';
      this.updatePopupAutoPilot(null);
      this.$('uiTicker').classList.remove('slowed');
    }

    // 崩毁 / 觉醒遮罩动画
    playCrashOverlay(mode, title, sub, onDone) {
      const el = this.$('crashOverlay');
      el.className = `crash-overlay mode-${mode} open`;
      this.$('crashTitle').textContent = title;
      this.$('crashSub').textContent = sub;
      setTimeout(() => {
        el.classList.remove('open');
        if (onDone) onDone();
      }, 1700);
    }

    // ==================== SCREEN 4: 周目结算 ====================
    openSettlementScreen(vm) {
      this.clearRunVisualFilters();
      this.$('settleGemImg').src = vm.gem;
      this.$('settleTitle').textContent = vm.title;
      const consEl = this.$('settleConsequence');
      if (consEl) {
        if (vm.consequence) {
          consEl.textContent = vm.consequence;
          consEl.style.display = '';
        } else {
          consEl.textContent = '';
          consEl.style.display = 'none';
        }
      }
      this.$('settleSub').textContent = vm.sub;
      this.$('settleIntelVal').textContent = `+${vm.intelGained}`;
      this.$('settleMemoryQuote').textContent = vm.hintBlue
        ? uiCopy('settle_blue_hint', '再严密的遮掩，也撑不过你闭眼的那一天。')
        : vm.intelFlavor;

      const snapBox = this.$('settleSnapshots');
      if (vm.snapshots && vm.snapshots.length) {
        snapBox.innerHTML = vm.snapshots.map(p => {
          if (p && p.isDivider) {
            return `<div class="snap-divider"><span>${esc(p.label || '')}</span></div>`;
          }
          return `
            <div class="snap-mini">
              <img src="${esc(p.av)}" alt="" />
              <div><strong>${esc(p.name)}</strong>：${esc(p.text)}</div>
            </div>
          `;
        }).join('');
      } else {
        snapBox.innerHTML = `<p class="memory-quote">${esc(uiCopy('settle_empty_snap', '屏幕熄灭前，夜风安静地拂过整座城市。'))}</p>`;
      }

      this.$('btnSettleTech').textContent = '前往整备与升级 ▸';
      this.switchScreen('settlement');
      requestAnimationFrame(() => {
        snapBox.scrollTop = snapBox.scrollHeight;
      });
    }

    // ==================== SCREEN 5: 竖屏 73 项红蓝科技树 ====================
    openTechScreen(opts = {}) {
      this.clearRunVisualFilters();
      this.showFirstGuide = !!opts.showFirstGuide;
      this.guideDismissed = false;
      this.techFromTitle = !!opts.fromTitle;
      const s = this.ctrl.saveStore.data;
      if (s.redFirstCleared && this.techMode === 'red' && !DATA.TECH_BY_ID[this.selectedTechId]) {
        this.selectedTechId = 'T0123';
      }
      this.renderTechTree();
      this.switchScreen('tech');
    }

    renderTechTree() {
      const store = this.ctrl.saveStore;
      const s = store.data;
      this.$('techIntelBal').textContent = s.intelBalance;

      // 升级界面顶部【未来情报】右侧显示自动资金成长等级
      const capEl = this.$('techCapitalLvl');
      if (capEl) {
        const totalCapLv = s.initLv.reduce((a, b) => a + b, 0) + s.rateLv.reduce((a, b) => a + b, 0);
        capEl.textContent = `资金 Lv.${totalCapLv}`;
      }

      const startBtn = this.$('btnTechStart');
      if (this.techFromTitle) {
        // 从首页「工具整备」进入：仅允许查看与调整整备，不可直接进入下一周目
        startBtn.style.display = 'none';
      } else {
        startBtn.style.display = '';
        startBtn.textContent = s.redFirstCleared ? '再来一次？ ▸' : (s.pendingLeaveBeat ? '再来一次 ▸' : '开始新轮回 ▸');
      }

      // 首次失败后的轮回整备悬浮窗（不占文档流高度，绝不引起科技树上下跳变）
      const guideEl = this.$('techGuideBanner');
      if (guideEl) {
        const guideTxt = this.$('techGuideText');
        if (guideTxt) {
          guideTxt.textContent = uiCopy('tech_guide_banner', '你还记得一些未来的情报。点击第一排任意 🔒 ，解锁第一项手段。');
        }
        const bubbleOpen = this.$('galStage') && this.$('galStage').classList.contains('open');
        const showGuide = this.showFirstGuide && !this.guideDismissed && !bubbleOpen && s.unlockedTechs.length === 0;
        guideEl.classList.toggle('open', showGuide);
      }

      // 蓝线入口仅在第四幕解锁后显现
      const modeTabs = this.$('techModeTabs');
      modeTabs.style.display = s.redFirstCleared ? 'flex' : 'none';
      if (!s.redFirstCleared) this.techMode = 'red';

      this.$('btnTechTabRed').classList.toggle('active', this.techMode === 'red');
      this.$('btnTechTabBlue').classList.toggle('active', this.techMode === 'blue');

      const colHeaders = this.$('techColHeaders');
      const scrollBox = this.$('techScrollV');

      if (this.techMode === 'red') {
        colHeaders.className = 'tech-col-headers cols-5';
        colHeaders.innerHTML = `
          <div class="col-hd"><span class="col-dot" style="background:#ef4444;"></span><span>删控</span></div>
          <div class="col-hd"><span class="col-dot" style="background:#f59e0b;"></span><span>公关</span></div>
          <div class="col-hd"><span class="col-dot" style="background:#0ea5e9;"></span><span>引流</span></div>
          <div class="col-hd"><span class="col-dot" style="background:#ec4899;"></span><span>布局</span></div>
          <div class="col-hd"><span class="col-dot" style="background:#8b5cf6;"></span><span>渠道</span></div>
        `;
        scrollBox.innerHTML = this.buildRedTreeHTML(store);
      } else {
        colHeaders.className = 'tech-col-headers cols-3';
        colHeaders.innerHTML = `
          <div class="col-hd"><span class="col-dot" style="background:#10b981;"></span><span>教育免疫</span></div>
          <div class="col-hd"><span class="col-dot" style="background:#06b6d4;"></span><span>平台治理</span></div>
          <div class="col-hd"><span class="col-dot" style="background:#84cc16;"></span><span>日常社区</span></div>
        `;
        scrollBox.innerHTML = this.buildBlueTreeHTML(store);
        root.requestAnimationFrame(() => this.drawBlueDagLines(store));
      }

      scrollBox.querySelectorAll('.t-node').forEach(el => {
        el.addEventListener('click', () => {
          if (this.ctrl && this.ctrl.playSfx) this.ctrl.playSfx('ui_click');
          this.selectedTechId = el.dataset.tid;
          this.renderTechTree();
        });
      });

      this.renderTechDetailBar(store);
    }

    buildTechNodeHTML(t, store) {
      const unlocked = store.isUnlocked(t.id);
      const enabled = store.isEnabled(t.id);
      const canBuy = !unlocked && store.canPurchaseTech(t.id).ok;
      const isSel = this.selectedTechId === t.id;
      const selTech = DATA.TECH_BY_ID[this.selectedTechId];
      const isRelPrev = !!(selTech && (selTech.prev || []).includes(t.id));
      const isRelNext = !!(selTech && (t.prev || []).includes(selTech.id));

      const cls = [
        't-node',
        `br-${t.branch}`,
        isSel ? 'is-selected' : '',
        !unlocked ? 'is-locked' : '',
        canBuy ? 'is-canbuy' : '',
        (unlocked && !enabled) ? 'is-disabled' : '',
        isRelPrev ? 'is-rel-prev' : '',
        isRelNext ? 'is-rel-next' : ''
      ].join(' ');

      // 未解锁时锁图标统一放在底部解锁价格左侧；顶部满足条件可购买时显示名称，否则仅显示编号
      const label = unlocked ? t.name : (canBuy ? t.name : t.id);
      const sub = unlocked
        ? (enabled ? '已启用' : '已停用')
        : `🔒 ◈ ${t.intel}`;

      return `
        <button class="${cls}" data-tid="${esc(t.id)}">
          <span class="t-node-name">${esc(label)}</span>
          <span class="t-node-sub">${esc(sub)}</span>
        </button>`;
    }

    buildBlueSphereNodeHTML(sp, store) {
      const lv = store.getBlueSphereLevel(sp.nodeIdx);
      const check = store.canUpgradeBlueSphere(sp.nodeIdx);
      const isSel = this.selectedTechId === sp.id;
      const cls = [
        't-node',
        't-sphere',
        isSel ? 'is-selected' : '',
        check.ok ? 'is-canbuy' : ''
      ].join(' ');
      return `
        <button class="${cls}" data-tid="${esc(sp.id)}">
          <span class="t-node-name">${esc(sp.name)}</span>
          <span class="t-sphere-lv">Lv.${lv} ◈${check.cost}</span>
        </button>`;
    }

    buildRedTreeHTML(store) {
      const eras = [
        { code: 'E1', idx: 0, label: '第一世代：门户与论坛' },
        { code: 'E2', idx: 1, label: '第二世代：移动社交' },
        { code: 'E3', idx: 2, label: '第三世代：短视频与算法' },
        { code: 'E4', idx: 3, label: '第四世代：生成式 AI' }
      ];
      const branches = ['A', 'B', 'C', 'D', 'E'];

      return eras.map(e => {
        const isFuture = e.idx > store.data.farthestEraReached;
        const colsHTML = branches.map(br => {
          const items = DATA.TECHS.filter(t => t.branch === br && t.era === e.code);
          return `<div class="tech-col-stack">${items.map(t => this.buildTechNodeHTML(t, store)).join('')}</div>`;
        }).join('');

        return `
          <div class="tech-era-section ${isFuture ? 'is-future' : ''}">
            <div class="tech-era-label">
              <span>${e.label}</span>
              <span>${isFuture ? '🔒 未抵达' : '已抵达'}</span>
            </div>
            <div class="tech-cols-grid cols-5">${colsHTML}</div>
          </div>`;
      }).join('');
    }

    buildBlueTreeHTML(store) {
      // 按 5 层跨列交织排列，便于绘制清晰的交叉依赖连线
      const rows = [
        ['C00062', 'C00008', 'C00017'],
        ['C00073', 'C00142', 'C00021'],
        ['C00125', 'C00101', 'C00024'],
        ['C00109', 'C00147', 'C00212'],
        ['C00022', 'C00174', null]
      ];
      const gridHTML = rows.flat().map(id => {
        if (!id) return `<div class="blue-dag-spacer"></div>`;
        const t = DATA.TECH_BY_ID[id];
        return t ? this.buildTechNodeHTML(t, store) : `<div class="blue-dag-spacer"></div>`;
      }).join('');

      const capstone = DATA.TECH_BY_ID['C00080'];
      const capHTML = capstone ? `<div class="blue-dag-cap">${this.buildTechNodeHTML(capstone, store)}</div>` : '';

      const spheres = DATA.BLUE_SPHERES || [];
      const sphereHTML = spheres.length ? `
        <div class="tech-era-section blue-spheres-sec">
          <div class="tech-era-label">
            <span>舆论场定向深耕</span>
          </div>
          <div class="blue-spheres-grid">
            ${spheres.map(sp => this.buildBlueSphereNodeHTML(sp, store)).join('')}
          </div>
        </div>` : '';

      return `
        <div class="tech-era-section is-blue-sec">
          <div class="tech-era-label">
            <span>长远建制</span>
          </div>
          <div id="blueDagWrap" class="blue-dag-wrap">
            <svg id="blueDagSvg" class="blue-dag-svg"></svg>
            <div class="blue-dag-grid">${gridHTML}</div>
            ${capHTML}
          </div>
        </div>
        ${sphereHTML}`;
    }

    drawBlueDagLines(store) {
      const wrap = this.$('blueDagWrap');
      const svg = this.$('blueDagSvg');
      if (!wrap || !svg) return;
      const wrapRect = wrap.getBoundingClientRect();
      if (wrapRect.width <= 0 || wrapRect.height <= 0) return;

      const nodePos = {};
      wrap.querySelectorAll('.t-node[data-tid]').forEach(el => {
        const r = el.getBoundingClientRect();
        nodePos[el.dataset.tid] = {
          cx: r.left - wrapRect.left + r.width / 2,
          top: r.top - wrapRect.top,
          bottom: r.bottom - wrapRect.top
        };
      });

      const blueTechs = DATA.TECHS.filter(t => DATA.IS_BLUE(t.branch));
      const paths = [];
      for (const t of blueTechs) {
        const dst = nodePos[t.id];
        if (!dst || !t.prev) continue;
        for (const pid of t.prev) {
          const src = nodePos[pid];
          if (!src) continue;
          const x1 = src.cx, y1 = src.bottom;
          const x2 = dst.cx, y2 = dst.top;
          const dy = Math.max(12, (y2 - y1) * 0.55);
          const isRel = (this.selectedTechId === t.id || this.selectedTechId === pid);
          const bothUnlocked = store.isUnlocked(pid) && store.isUnlocked(t.id);
          const srcUnlocked = store.isUnlocked(pid);
          const stroke = isRel
            ? '#059669'
            : (bothUnlocked ? '#10b981' : (srcUnlocked ? '#0ea5e9' : '#94a3b8'));
          const width = isRel ? 2.2 : (bothUnlocked ? 1.6 : 1.2);
          const opacity = isRel ? 0.92 : (bothUnlocked ? 0.58 : 0.36);
          const dash = (!srcUnlocked && !isRel) ? ' stroke-dasharray="3 3"' : '';
          paths.push(
            `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity}"${dash} stroke-linecap="round" />`
          );
        }
      }
      svg.setAttribute('viewBox', `0 0 ${wrapRect.width.toFixed(0)} ${wrapRect.height.toFixed(0)}`);
      svg.innerHTML = paths.join('');
    }

    renderTechDetailBar(store) {
      const bar = this.$('techDetailBar');
      // 终章五大舆论场定向深耕详情卡（按钮始终保持可点击/可深化样式）
      const sphere = (DATA.BLUE_SPHERES || []).find(sp => sp.id === this.selectedTechId);
      if (sphere) {
        const lv = store.getBlueSphereLevel(sphere.nodeIdx);
        const check = store.canUpgradeBlueSphere(sphere.nodeIdx);
        bar.innerHTML = `
          <div class="td-head">
            <span class="td-title">${esc(sphere.name)} <span style="font-size:11px; color:#0f766e; font-weight:700;">Lv.${lv}</span></span>
            <span class="td-pill">${esc(sphere.shortField)}</span>
          </div>
          <p class="td-desc">${esc(sphere.playerDesc)}</p>
          <div class="td-actions">
            <span class="td-hint">${esc(check.ok ? '' : check.reason)}</span>
            <button id="btnUpgradeSphere" class="aero-btn btn-sm mint" ${check.ok ? '' : 'disabled'}>
              深化治理 (◈ ${check.cost})
            </button>
          </div>`;

        const upBtn = this.$('btnUpgradeSphere');
        if (upBtn && check.ok) {
          upBtn.addEventListener('click', () => {
            const r = store.upgradeBlueSphere(sphere.nodeIdx);
            if (r.ok) {
              if (this.ctrl && this.ctrl.playSfx) this.ctrl.playSfx('blue_upgrade');
              this.renderTechTree();
              this.showToast(`${r.sphere.name} 升至 Lv.${r.level}`);
              if (this.ctrl && this.ctrl.broadcastDevState) this.ctrl.broadcastDevState();
            }
          });
        }
        return;
      }

      const t = DATA.TECH_BY_ID[this.selectedTechId] || DATA.TECHS[0];
      const unlocked = store.isUnlocked(t.id);
      const enabled = store.isEnabled(t.id);
      const buyCheck = store.canPurchaseTech(t.id);

      if (!unlocked) {
        // 严苛锁态隐匿：详情卡同样绝不泄露名称或效果文案！
        const eraLocked = DATA.ERA_NUM[t.era] > store.data.farthestEraReached;
        const prevTxt = (t.prev && t.prev.length)
          ? `前置编号：${t.prev.join('、')}`
          : '起始节点';
        const desc = eraLocked
          ? uiCopy('era_locked_desc', '你尚未亲眼走到那个时代，记忆里还无法回溯出这一阶段的手段。')
          : uiCopy('tech_locked_desc', '该手段尚未在你的记忆中成形。消耗未来情报解锁后即可查看详尽用途，并在轮回中启用。');

        bar.innerHTML = `
          <div class="td-head">
            <span class="td-title">🔒 ${buyCheck.ok ? `${esc(t.name)} <span style="font-size:11px; color:var(--text-muted); font-weight:600;">${esc(t.id)}</span>` : esc(t.id)}</span>
            <span class="td-pill">${eraLocked ? '未抵达时代' : '未解锁'}</span>
          </div>
          <p class="td-desc">${esc(desc)}</p>
          <div class="td-actions">
            <span class="td-hint">${esc(buyCheck.ok ? prevTxt : buyCheck.reason)}</span>
            <button id="btnBuyTech" class="aero-btn btn-sm ${DATA.IS_BLUE(t.branch) ? 'mint' : ''}" ${buyCheck.ok ? '' : 'disabled'}>
              解锁 (◈ ${t.intel})
            </button>
          </div>`;

        const buyBtn = this.$('btnBuyTech');
        if (buyBtn && buyCheck.ok) {
          buyBtn.addEventListener('click', () => {
            const r = store.purchaseTech(t.id);
            if (r.ok) {
              if (this.ctrl && this.ctrl.playSfx) {
                this.ctrl.playSfx(DATA.IS_BLUE(t.branch) ? 'blue_upgrade' : 'tech_unlock');
              }
              this.renderTechTree();
              this.showToast(`已解锁：${r.tech.name}`);
              if (this.ctrl && this.ctrl.broadcastDevState) this.ctrl.broadcastDevState();
            }
          });
        }
        return;
      }

      // 已解锁状态：展示瘟疫公司风纯玩家描述 + 启用/停用修剪开关
      const isBlue = DATA.IS_BLUE(t.branch);
      const costTag = t.branch === 'E'
        ? (t.eraSpan || '自动渠道')
        : (isBlue ? '永久建制' : `局内开销 -${t.costG} G`);

      bar.innerHTML = `
        <div class="td-head">
          <span class="td-title">${esc(t.name)} <span style="font-size:11px; color:var(--text-muted); font-weight:600;">${esc(t.id)}</span></span>
          <span class="td-pill">${esc(costTag)}</span>
        </div>
        <p class="td-desc">${esc(t.playerDesc)}</p>
        <div class="td-actions">
          <span class="td-hint"></span>
          <button id="btnToggleTech" class="aero-btn btn-sm ${enabled ? 'secondary' : (isBlue ? 'mint' : '')}">
            ${enabled ? '停用此项' : '重新启用'}
          </button>
        </div>`;

      this.$('btnToggleTech').addEventListener('click', () => {
        store.toggleTechEnabled(t.id);
        if (this.ctrl && this.ctrl.playSfx) this.ctrl.playSfx('tech_toggle');
        this.renderTechTree();
        this.showToast(store.isEnabled(t.id) ? `已启用：${t.name}` : `已停用：${t.name}`);
        if (this.ctrl && this.ctrl.broadcastDevState) this.ctrl.broadcastDevState();
      });
    }

    // ==================== 二级抽屉（设置 / 快速重开 / 重置确认） ====================
    openDrawer(kind) {
      const mask = this.$('drawerMask');
      const panel = this.$('drawerContent');
      const store = this.ctrl.saveStore;
      const s = store.data;

      if (kind === 'settings') {
        const autoScroll = s.settings.autoScroll !== false;
        const compact = !!s.settings.compactCards;
        const audioMuted = !!s.settings.audioMuted;
        const bgmPct = Math.round((typeof s.settings.bgmVolume === 'number' ? s.settings.bgmVolume : 0.38) * 100);
        const sfxPct = Math.round((typeof s.settings.sfxVolume === 'number' ? s.settings.sfxVolume : 0.54) * 100);
        panel.innerHTML = `
          <div class="sec-head"><span>系统设置</span><button class="icon-btn" id="btnCloseDrawer">✕</button></div>
          <label class="row-pill">
            <span>全部静音</span>
            <input type="checkbox" id="chkAudioMuted" ${audioMuted ? 'checked' : ''} />
          </label>
          <div class="row-pill">
            <span>背景音乐</span>
            <div class="audio-range-wrap">
              <input type="range" class="audio-range" id="rngSetBgm" min="0" max="100" value="${bgmPct}" />
              <span class="audio-pct" id="txtSetBgm">${bgmPct}%</span>
            </div>
          </div>
          <div class="row-pill">
            <span>界面音效</span>
            <div class="audio-range-wrap">
              <input type="range" class="audio-range" id="rngSetSfx" min="0" max="100" value="${sfxPct}" />
              <span class="audio-pct" id="txtSetSfx">${sfxPct}%</span>
            </div>
          </div>
          <label class="row-pill">
            <span>新推文自动贴底滚动</span>
            <input type="checkbox" id="chkAutoScroll" ${autoScroll ? 'checked' : ''} />
          </label>
          <label class="row-pill">
            <span>紧凑卡片排版（小屏推荐）</span>
            <input type="checkbox" id="chkCompact" ${compact ? 'checked' : ''} />
          </label>
          <div class="row-pill">
            <span>当前已完成轮回</span>
            <strong>${s.runCount} 次</strong>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:4px;">
            <button class="aero-btn secondary" id="btnDrawerTitle">返回标题</button>
            <button class="aero-btn" id="btnDrawerDone">完成</button>
          </div>`;

        this.$('btnCloseDrawer').addEventListener('click', () => this.closeDrawer());
        this.$('btnDrawerDone').addEventListener('click', () => this.closeDrawer());
        this.$('btnDrawerTitle').addEventListener('click', () => {
          this.ctrl.stopLoop();
          this.closeDrawer();
          this.refreshTitleScreen();
          this.switchScreen('title');
          if (this.ctrl.syncAudioForMenu) this.ctrl.syncAudioForMenu();
        });
        this.$('chkAudioMuted').addEventListener('change', (e) => {
          s.settings.audioMuted = e.target.checked;
          store.save();
          if (this.ctrl.audio) this.ctrl.audio.setMuted(e.target.checked);
        });
        this.$('rngSetBgm').addEventListener('input', (e) => {
          const pct = Number(e.target.value);
          this.$('txtSetBgm').textContent = pct + '%';
          s.settings.bgmVolume = pct / 100;
          store.save();
          if (this.ctrl.audio) this.ctrl.audio.setBgmVolume(s.settings.bgmVolume);
        });
        this.$('rngSetSfx').addEventListener('input', (e) => {
          const pct = Number(e.target.value);
          this.$('txtSetSfx').textContent = pct + '%';
          s.settings.sfxVolume = pct / 100;
          store.save();
          if (this.ctrl.audio) this.ctrl.audio.setSfxVolume(s.settings.sfxVolume);
        });
        this.$('rngSetSfx').addEventListener('change', () => {
          if (this.ctrl && this.ctrl.playSfx) this.ctrl.playSfx('ui_click');
        });
        this.$('chkAutoScroll').addEventListener('change', (e) => {
          s.settings.autoScroll = e.target.checked;
          store.save();
        });
        this.$('chkCompact').addEventListener('change', (e) => {
          s.settings.compactCards = e.target.checked;
          store.save();
          this.$('app').classList.toggle('compact-cards', e.target.checked);
        });
      } else if (kind === 'quickRestart') {
        const q = s.redFirstCleared ? '？' : '';
        panel.innerHTML = `
          <div class="sec-head"><span>主动触发回溯${q}</span><button class="icon-btn" id="btnCloseDrawer">✕</button></div>
          <p class="memory-quote">${esc(uiCopy('quick_restart_desc', '现在结束本轮回并返回晶壁之外吗？你将完整保留目前为止带回的未来情报。'))}</p>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <button class="aero-btn secondary" id="btnCancelRewind">继续观察</button>
            <button class="aero-btn" id="btnConfirmRewind">确认回溯${q}</button>
          </div>`;
        this.$('btnCloseDrawer').addEventListener('click', () => this.closeDrawer());
        this.$('btnCancelRewind').addEventListener('click', () => this.closeDrawer());
        this.$('btnConfirmRewind').addEventListener('click', () => {
          this.closeDrawer();
          this.ctrl.onManualRewind();
        });
      } else if (kind === 'capital') {
        const rowsHTML = DATA.ERA_ECON_CONFIG.map(cfg => {
          const cf = store.getEraCashflow(cfg.idx);
          const iLv = s.initLv[cfg.idx];
          const rLv = s.rateLv[cfg.idx];
          const reached = cfg.idx <= s.farthestEraReached;
          const netSign = cf.net >= 0 ? '+' : '';
          return `
            <div class="row-pill" style="flex-direction:column; align-items:stretch; gap:4px; opacity:${reached ? '1' : '0.55'};">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${esc(cfg.name)} ${reached ? '' : '🔒'}</strong>
                <span style="font-size:11px; color:${cf.net >= 0 ? '#059669' : '#be185d'}; font-weight:800;">
                  净流 ${netSign}${cf.net.toFixed(1)} G/s
                </span>
              </div>
              <div style="display:flex; justify-content:space-between; font-size:11.5px; color:var(--text-sub);">
                <span>启动资金 Lv.${iLv}/${cfg.maxLv}（<strong>${cf.initG} G</strong>）</span>
                <span>进账 Lv.${rLv}/${cfg.maxLv}（<strong>+${cf.effRate.toFixed(1)}/s</strong>）</span>
              </div>
              ${cf.upkeep > 0 ? `<div style="font-size:10.5px; color:var(--text-muted);">本时代启用渠道自动维持：-${cf.upkeep.toFixed(1)} G/s（${cf.activeList.length} 项）</div>` : ''}
            </div>`;
        }).join('');

        panel.innerHTML = `
          <div class="sec-head"><span>🪙 时代资本积累（自动提升）</span><button class="icon-btn" id="btnCloseDrawer">✕</button></div>
          <p class="memory-quote">${esc(uiCopy('capital_drawer_desc', '无需消耗未来情报：每当你踏入一个新时代，该时代的启动资金等级自动 +1；跨入下一时代时，上一时代的被动进账等级自动 +1。'))}</p>
          ${rowsHTML}
          <button class="aero-btn" id="btnCapDone" style="width:100%;">知道了</button>`;
        this.$('btnCloseDrawer').addEventListener('click', () => this.closeDrawer());
        this.$('btnCapDone').addEventListener('click', () => this.closeDrawer());
      } else if (kind === 'confirmReset') {
        panel.innerHTML = `
          <div class="sec-head"><span>抹除全部轮回记忆？</span><button class="icon-btn" id="btnCloseDrawer">✕</button></div>
          <p class="memory-quote">${esc(uiCopy('confirm_reset_desc', '这将清空你已解锁的全部工具、未来情报与幕次进度，从第 1 次轮回重新开始。'))}</p>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <button class="aero-btn secondary" id="btnCancelReset">取消</button>
            <button class="aero-btn" id="btnConfirmReset">确认重新开始</button>
          </div>`;
        this.$('btnCloseDrawer').addEventListener('click', () => this.closeDrawer());
        this.$('btnCancelReset').addEventListener('click', () => this.closeDrawer());
        this.$('btnConfirmReset').addEventListener('click', () => {
          this.closeDrawer();
          this.ctrl.onClickFreshReset();
        });
      }

      mask.classList.add('open');
      if (this.ctrl && this.ctrl.playSfx) this.ctrl.playSfx('ui_open');
    }

    closeDrawer() {
      const mask = this.$('drawerMask');
      const wasOpen = mask && mask.classList.contains('open');
      if (mask) mask.classList.remove('open');
      if (wasOpen && this.ctrl && this.ctrl.playSfx) this.ctrl.playSfx('ui_close');
    }
  }

  root.MG_UI = root.MG_UI || {};
  root.MG_UI.UIRenderer = UIRenderer;
})(window);
