/* 《魔法少女的终结》自适应音乐与 Frutiger Aero 音效引擎（终版）
 * 核心设计：
 * 1. BGM：巴赫《C大调前奏曲》BWV 846（公共领域，4/4拍，完整 35 小节原谱），
 *    围绕「Frutiger Aero 电钢琴 (0%) ↔ 现代电子合成 (100%)」双轴做严格等响度的连续无缝变形：
 *    - 无任何硬阈值波形跳变，全程响度平稳一致；
 *    - 局内随时间（E1→E4）丝滑连续推进，第四幕随蓝线建制回拉，终幕零干预前自动渐弱/渐慢后奏响曙光和弦。
 * 2. SFX：KDE Oxygen (2007-2009 Frutiger Aero) 精选温和非警告音效 + WebAudio Aero 柔和补全，
 *    彻底排除所有会吓人一跳的警告/报错提示音，并内置已校准的用户音频配置。
 * 3. 100% 离线兼容 file:// 双击运行（读取 MG_AUDIO_BANKS 内联 Base64）。
 */
(function (root) {
  'use strict';

  const NOTE_SEMITONE = {
    C: 0, Cs: 1, Db: 1, D: 2, Ds: 3, Eb: 3, E: 4, F: 5,
    Fs: 6, Gb: 6, G: 7, Gs: 8, Ab: 8, A: 9, As: 10, Bb: 10, B: 11
  };

  function noteToMidi(name) {
    if (typeof name === 'number') return name;
    const m = /^([A-Ga-g])([#sb]?)(-?\d)$/.exec(String(name).trim());
    if (!m) return 60;
    let letter = m[1].toUpperCase();
    let acc = m[2];
    if (acc === '#') acc = 's';
    const oct = parseInt(m[3], 10);
    const semi = NOTE_SEMITONE[letter + acc];
    return (oct + 1) * 12 + (semi !== undefined ? semi : 0);
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function base64DataUriToArrayBuffer(uri) {
    const idx = uri.indexOf(',');
    const b64 = idx >= 0 ? uri.slice(idx + 1) : uri;
    const bin = root.atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  // 巴赫《C大调前奏曲》BWV 846（完整 35 小节原谱和声，标准 4/4 拍，16分音符流动）
  const BACH_846_BARS = [
    ['C4', 'E4', 'G4', 'C5', 'E5'],   // 1 C
    ['C4', 'D4', 'A4', 'D5', 'F5'],   // 2 Dm7/C
    ['B3', 'D4', 'G4', 'D5', 'F5'],   // 3 G7/B
    ['C4', 'E4', 'G4', 'C5', 'E5'],   // 4 C
    ['C4', 'E4', 'A4', 'E5', 'A5'],   // 5 Am/C
    ['C4', 'D4', 'Fs4', 'A4', 'D5'],  // 6 D7/C
    ['B3', 'D4', 'G4', 'D5', 'G5'],   // 7 G/B
    ['B3', 'C4', 'E4', 'G4', 'C5'],   // 8 Cmaj7/B
    ['A3', 'C4', 'E4', 'G4', 'C5'],   // 9 Am7
    ['D3', 'A3', 'D4', 'Fs4', 'C5'],  // 10 D7
    ['G3', 'B3', 'D4', 'G4', 'B4'],   // 11 G
    ['G3', 'Bb3', 'E4', 'G4', 'Cs5'], // 12 C#dim7/G
    ['F3', 'A3', 'D4', 'A4', 'D5'],   // 13 Dm/F
    ['F3', 'Ab3', 'D4', 'F4', 'B4'],  // 14 Bdim7/F
    ['E3', 'G3', 'C4', 'G4', 'C5'],   // 15 C/E
    ['E3', 'F3', 'A3', 'C4', 'F4'],   // 16 Fmaj7/E
    ['D3', 'F3', 'A3', 'C4', 'F4'],   // 17 Dm7
    ['G2', 'D3', 'G3', 'B3', 'F4'],   // 18 G7
    ['C3', 'E3', 'G3', 'C4', 'E4'],   // 19 C
    ['C3', 'G3', 'Bb3', 'C4', 'E4'],  // 20 C7
    ['F2', 'F3', 'A3', 'C4', 'E4'],   // 21 Fmaj7
    ['Fs2', 'C3', 'A3', 'C4', 'Eb4'], // 22 F#dim7
    ['Ab2', 'F3', 'B3', 'C4', 'D4'],  // 23 Abdim7
    ['G2', 'F3', 'G3', 'B3', 'D4'],   // 24 G7
    ['G2', 'E3', 'G3', 'C4', 'E4'],   // 25 C/G
    ['G2', 'D3', 'G3', 'C4', 'F4'],   // 26 G7sus4
    ['G2', 'D3', 'G3', 'B3', 'F4'],   // 27 G7
    ['G2', 'Eb3', 'A3', 'C4', 'Fs4'], // 28 F#dim7/G
    ['G2', 'E3', 'G3', 'C4', 'G4'],   // 29 C/G
    ['G2', 'D3', 'G3', 'C4', 'F4'],   // 30 G7sus4
    ['G2', 'D3', 'G3', 'B3', 'F4'],   // 31 G7
    ['C2', 'C3', 'G3', 'Bb3', 'E4'],  // 32 C7/C
    ['C2', 'C3', 'F3', 'A3', 'C4'],   // 33 F/C
    ['C2', 'B2', 'G3', 'D4', 'F4'],   // 34 G7/C
    ['C2', 'C3', 'G3', 'C4', 'E4']    // 35 C resolve
  ];

  const TRACK_CATALOG = {
    bach_846: {
      id: 'bach_846',
      name: '巴赫《C大调前奏曲》BWV 846',
      shortName: 'C大调前奏曲',
      meter: '4/4 拍',
      bpm: 66,
      subdiv: 16,
      barsCount: BACH_846_BARS.length,
      vibe: 'AERO电钢琴 (0%) ↔ 电子合成 (100%) 连续等响度变形'
    }
  };

  // 已按用户最终确认的 JSON 精确校准的默认音效映射
  const DEFAULT_BGM_VOLUME = 0.38;
  const DEFAULT_SFX_VOLUME = 0.54;

  const DEFAULT_SFX_MAP = {
    ui_click:      { id: 'synth_click',  label: '普通按钮轻触',           category: '界面交互', gain: 0.72, desc: '清透玻璃气泡轻点（标题按钮、面板选项）' },
    ui_open:       { id: 'win_open',     label: '界面 / 抽屉展开',        category: '界面交互', gain: 0.61, desc: '打开设置抽屉、进入升级界面' },
    ui_close:      { id: 'win_close',    label: '界面 / 抽屉收起',        category: '界面交互', gain: 0.55, desc: '关闭抽屉、返回标题' },
    ui_tab:        { id: 'shade_up',     label: '红蓝科技树切换',         category: '界面交互', gain: 0.78, desc: '切换红线工具与蓝线长远建制' },
    speed_toggle:  { id: 'synth_click',  label: '倍速切换（1×/2×/5×）',   category: '界面交互', gain: 0.22, desc: '切换局内时间流速' },
    post_magic:    { id: 'synth_drop',   label: '关键目击推文浮现',       category: '信息流与盲听', gain: 0.30, desc: '极轻水珠落面（日常刷屏保持静音防疲劳）' },
    ticker_alert:  { id: 'synth_drop',   label: '盲听高危快讯切入',       category: '信息流与盲听', gain: 0.24, desc: '滚动快讯出现跨圈异常时的温和提示' },
    popup_appear:  { id: 'msg_soft',     label: '10秒突发事件弹出',       category: '事件与干预', gain: 0.26, desc: '特意选用低优先级水滴提示，绝不吓人一跳' },
    popup_tick:    { id: 'synth_tick',   label: '倒计时最后3秒微拍',      category: '事件与干预', gain: 0.28, desc: '如呼吸般轻微的水滴节拍' },
    action_gold:   { id: 'msg_out',      label: '世俗信息战干预发出',     category: '事件与干预', gain: 0.30, desc: '消耗 G 发动 DISARM 干预后的清透发送声' },
    action_magic:  { id: 'synth_magic',  label: '超现实魔法干预',         category: '事件与干预', gain: 0.44, desc: '灵魂宝石空灵风铃和弦 + 柔和低频涌动' },
    action_ignore: { id: 'win_min',      label: '不操作 / 放任发酵',      category: '事件与干预', gain: 0.32, desc: '轻柔折叠声，不带惩罚惊吓感' },
    action_locked: { id: 'synth_deny',   label: '未解锁 🔒 / 资金不足',   category: '事件与干预', gain: 0.67, desc: '闷润气泡轻弹，彻底替代刺耳报错音' },
    tech_unlock:   { id: 'unlock_ok',    label: '解锁科技树节点',         category: '成长与时代', gain: 0.57, desc: '清脆柔和的 Aero 玻璃完成和弦' },
    tech_toggle:   { id: 'pin_on',       label: '启用 / 停用科技',        category: '成长与时代', gain: 0.53, desc: '窗口图钉轻扣感' },
    blue_upgrade:  { id: 'blue_bloom',   label: '蓝线长远建制深化',       category: '成长与时代', gain: 0.35, desc: '明净温暖的大调展开和弦' },
    era_advance:   { id: 'era_enter',    label: '跨时代跃迁（E1→E4）',    category: '成长与时代', gain: 0.22, desc: 'Vista/Oxygen 风格柔和登录和弦', disabled: true },
    gal_advance:   { id: 'synth_glass',  label: 'Galgame 对话翻页',       category: '演出与结局', gain: 0.28, desc: '极轻玻璃触碰声' },
    gal_enter:     { id: 'contact_in',   label: '角色 / QB 出现',         category: '演出与结局', gain: 0.36, desc: '2000s 即时通讯上线清音' },
    gal_leave:     { id: 'contact_out',  label: '角色 / QB 离场',         category: '演出与结局', gain: 0.34, desc: '柔和离线水波声' },
    rewind_crash:  { id: 'synth_rewind', label: '灵魂崩毁 / 觉醒回溯',    category: '演出与结局', gain: 0.48, desc: '缓降空灵和声 + 柔和倒带风铃，绝不惊悚' },
    epilogue_dawn: { id: 'login_warm',   label: '终幕零干预真结局曙光',   category: '演出与结局', gain: 0.35, startRatio: 0.22, swellSec: 1.8, desc: '温暖治愈的 2000s 晨光登入和弦（柔和渐强浮现）' }
  };

  const SYNTH_SFX_META = {
    synth_click:  { source: 'WebAudio Aero', desc: '清透玻璃气泡轻点（按钮点击）', dur: 0.09 },
    synth_drop:   { source: 'WebAudio Aero', desc: '清透水珠落面（关键推文浮现）', dur: 0.14 },
    synth_glass:  { source: 'WebAudio Aero', desc: '极轻玻璃轻叩（对话翻页）', dur: 0.09 },
    synth_tick:   { source: 'WebAudio Aero', desc: '呼吸微拍（倒计时末3秒）', dur: 0.08 },
    synth_deny:   { source: 'WebAudio Aero', desc: '闷润气泡轻弹（未解锁/缺资金，无惊吓）', dur: 0.14 },
    synth_magic:  { source: 'WebAudio Aero', desc: '空灵大九和弦风铃（超现实魔法干预）', dur: 1.05 },
    synth_rewind: { source: 'WebAudio Aero', desc: '缓降空灵倒带和声（回溯/崩毁，无惊悚）', dur: 1.45 }
  };

  // =========================================================================
  // 核心音频引擎
  // =========================================================================
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.ready = false;
      this.decodingPromise = null;

      this.sfxBuffers = {};
      this.instBuffers = { piano: [] };

      // 混音总线
      this.masterGain = null;
      this.bgmBus = null;
      this.bgmFadeGain = null; // 专门用于终幕渐弱 / 淡入，不影响用户设置的 bgmVolume
      this.bgmGain = null;
      this.sfxGain = null;
      this.bgmFilter = null;
      this.reboundFilter = null;
      this.convolver = null;
      this.reverbSend = null;
      this.delayNode = null;
      this.delayFeedback = null;
      this.delayWet = null;
      this.sfxReverbSend = null;

      // 用户音量设置（对齐确认后的默认参数）
      this.muted = false;
      this.bgmVolume = DEFAULT_BGM_VOLUME;
      this.sfxVolume = DEFAULT_SFX_VOLUME;

      // BGM 调度状态
      this.trackId = 'bach_846';
      this.isPlaying = false;
      this.schedTimer = null;
      this.nextStepTime = 0;
      this.currentBar = 0;
      this.currentStep = 0;

      // 核心连续变形轴：0.0 = AERO 电钢琴，1.0 = 现代电子合成
      this.targetMorph = 0.0;
      this.currentMorph = 0.0;

      // 游戏态联动
      this.eraIdx = 0;
      this.runProgress = 0;     // 0..1（单局 0s..660s 连续时间进度）
      this.heat = 0;            // 0..100
      this.pollution = 0;       // 0..100
      this.blueProgress = 0;    // 0..1
      this.popupDucked = false;
      this.reboundMode = false;
      this.epilogueMode = false;
      this.speedMult = 1.0;

      // 终幕渐弱/渐慢状态（Ritardando + Fade Out）
      this.ritardActive = false;
      this.ritardStartCtxTime = 0;
      this.ritardDuration = 3.2;
      this.ritardTimer = null;

      this.sfxMap = JSON.parse(JSON.stringify(DEFAULT_SFX_MAP));
      this.onStepVisual = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = root.AudioContext || root.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this._buildGraph();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.decodingPromise && root.MG_AUDIO_BANKS) {
        this.decodingPromise = this._decodeAllBanks();
      }
      return this.ctx;
    }

    _buildGraph() {
      const ctx = this.ctx;
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1.0;

      // 柔和的母带限幅器，确保变形全程音量平稳、无突兀尖峰
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 16;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.01;
      comp.release.value = 0.22;

      this.masterGain.connect(comp);
      comp.connect(ctx.destination);

      // BGM 总线：bgmBus -> bgmFilter(弹窗微暗) -> reboundFilter(灰屏回忆) -> bgmFadeGain(终幕渐弱) -> bgmGain -> masterGain
      this.bgmBus = ctx.createGain();
      this.bgmBus.gain.value = 1.0;

      this.bgmFilter = ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 16000;
      this.bgmFilter.Q.value = 0.65;

      this.reboundFilter = ctx.createBiquadFilter();
      this.reboundFilter.type = 'highpass';
      this.reboundFilter.frequency.value = 28;
      this.reboundFilter.Q.value = 0.65;

      this.bgmFadeGain = ctx.createGain();
      this.bgmFadeGain.gain.value = 1.0;

      this.bgmGain = ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume;

      this.bgmBus.connect(this.bgmFilter);
      this.bgmFilter.connect(this.reboundFilter);
      this.reboundFilter.connect(this.bgmFadeGain);
      this.bgmFadeGain.connect(this.bgmGain);
      this.bgmGain.connect(this.masterGain);

      // 阳光透明大厅卷积混响（BGM 专用，挂在 bgmFadeGain 之前确保静默期间零尾音反扑）
      const aeroIR = this._createAeroImpulseResponse(2.2, 2.7);
      this.convolver = ctx.createConvolver();
      this.convolver.buffer = aeroIR;
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.26;
      this.reverbSend.connect(this.convolver);
      this.convolver.connect(this.bgmFilter);

      // 细腻立体声延迟（随电子化轴连续线性展开，绝不突变）
      this.delayNode = ctx.createDelay(1.2);
      this.delayNode.delayTime.value = 0.34;
      this.delayFeedback = ctx.createGain();
      this.delayFeedback.gain.value = 0.24;
      const delayLp = ctx.createBiquadFilter();
      delayLp.type = 'lowpass';
      delayLp.frequency.value = 3400;
      this.delayWet = ctx.createGain();
      this.delayWet.gain.value = 0.04;

      this.delayWet.connect(this.delayNode);
      this.delayNode.connect(delayLp);
      delayLp.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayLp.connect(this.bgmFilter);

      // SFX 总线与独立轻量混响（不受 BGM 静默影响）
      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.sfxConvolver = ctx.createConvolver();
      this.sfxConvolver.buffer = aeroIR;
      this.sfxReverbSend = ctx.createGain();
      this.sfxReverbSend.gain.value = 0.14;
      this.sfxReverbSend.connect(this.sfxConvolver);
      this.sfxConvolver.connect(this.sfxGain);
    }

    _createAeroImpulseResponse(seconds, decay) {
      const ctx = this.ctx;
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const buf = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let prev = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.min(1, i / (sr * 0.018)) * Math.pow(1 - t, decay);
          const n = (Math.random() * 2 - 1);
          prev = prev * 0.62 + n * 0.38;
          data[i] = prev * env * 0.44;
        }
      }
      return buf;
    }

    async _decodeAllBanks() {
      const bank = root.MG_AUDIO_BANKS;
      if (!bank || !this.ctx) return;

      const decodeOne = async (uri) => {
        try {
          const ab = base64DataUriToArrayBuffer(uri);
          return await this.ctx.decodeAudioData(ab);
        } catch (e) {
          return null;
        }
      };

      const promises = [];
      if (bank.sfx) {
        Object.keys(bank.sfx).forEach(key => {
          promises.push(
            decodeOne(bank.sfx[key]).then(buf => {
              if (buf) this.sfxBuffers[key] = buf;
            })
          );
        });
      }
      if (bank.instruments && bank.instruments.piano) {
        const map = bank.instruments.piano;
        Object.keys(map).forEach(noteName => {
          const midi = noteToMidi(noteName);
          promises.push(
            decodeOne(map[noteName]).then(buf => {
              if (buf) this.instBuffers.piano.push({ note: noteName, midi, buffer: buf });
            })
          );
        });
      }

      await Promise.all(promises);
      this.instBuffers.piano.sort((a, b) => a.midi - b.midi);
      this.ready = true;
    }

    async initAndUnlock() {
      this.ensureContext();
      if (this.decodingPromise) await this.decodingPromise;
      return this.ready;
    }

    // ==================== 音量与静音 ====================
    setMuted(m) {
      this.muted = !!m;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1.0, this.ctx.currentTime, 0.04);
      }
    }

    setBgmVolume(v) {
      this.bgmVolume = clamp(Number(v) || 0, 0, 1);
      if (this.bgmGain && this.ctx) {
        const duck = this.popupDucked ? 0.78 : 1.0;
        this.bgmGain.gain.setTargetAtTime(this.bgmVolume * duck, this.ctx.currentTime, 0.08);
      }
    }

    setSfxVolume(v) {
      this.sfxVolume = clamp(Number(v) || 0, 0, 1);
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
      }
    }

    // ==================== 连续双轴状态映射（AERO电钢琴 ↔ 电子合成） ====================
    setGameState(st = {}) {
      if (typeof st.eraIdx === 'number') this.eraIdx = st.eraIdx;
      if (typeof st.runProgress === 'number') this.runProgress = clamp(st.runProgress, 0, 1);
      if (typeof st.heat === 'number') this.heat = clamp(st.heat, 0, 100);
      if (typeof st.pollution === 'number') this.pollution = clamp(st.pollution, 0, 100);
      if (typeof st.blueProgress === 'number') this.blueProgress = clamp(st.blueProgress, 0, 1);
      if (typeof st.popupDucked === 'boolean') this.popupDucked = st.popupDucked;
      if (typeof st.reboundMode === 'boolean') this.reboundMode = st.reboundMode;
      if (typeof st.epilogueMode === 'boolean') this.epilogueMode = st.epilogueMode;
      if (typeof st.speedMult === 'number') this.speedMult = st.speedMult;

      if (typeof st.overrideMorph === 'number') {
        this.targetMorph = clamp(st.overrideMorph, 0, 1);
      } else if (this.epilogueMode) {
        // 终幕归位到纯粹温润的 AERO 电钢琴
        this.targetMorph = 0.0;
      } else if (typeof st.runProgress === 'number' || st.useRunProgress) {
        // 局内按 0..660s 时间完全连续推进（E1: 0~0.27, E2: 0.27~0.55, E3: 0.55~0.82, E4: 0.82~1.00）
        // 蓝线建制越完善，整体越被拉回温暖的 AERO 电钢琴一侧
        const bluePull = this.blueProgress * 0.78;
        this.targetMorph = clamp(this.runProgress * (1 - bluePull), 0, 1);
      } else {
        // 离散预设对齐：E1(0.00) -> E2(0.33) -> E3(0.67) -> E4(1.00) 严格等距均匀过渡！
        const eraBase = [0.00, 0.33, 0.67, 1.00][clamp(this.eraIdx, 0, 3)];
        const bluePull = this.blueProgress * 0.78;
        this.targetMorph = clamp(eraBase * (1 - bluePull), 0, 1);
      }

      this._updateDynamicFilters();
    }

    setMorphManual(val) {
      this.targetMorph = clamp(Number(val) || 0, 0, 1);
      this.currentMorph = this.targetMorph;
      this._updateDynamicFilters();
    }

    _updateDynamicFilters() {
      if (!this.ctx || !this.bgmFilter) return;
      const now = this.ctx.currentTime;

      let targetLp = 16000;
      if (this.reboundMode) {
        targetLp = 2400; // 灰屏退场回弹：旧磁带褪色滤镜
      } else if (this.popupDucked) {
        targetLp = 2100; // 10秒弹窗期：温柔收暗高频让出文字阅读空间
      }
      this.bgmFilter.frequency.setTargetAtTime(targetLp, now, 0.16);
      this.reboundFilter.frequency.setTargetAtTime(this.reboundMode ? 240 : 28, now, 0.22);

      const duckMult = this.popupDucked ? 0.76 : 1.0;
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume * duckMult, now, 0.10);

      // 延迟与混响严格随 currentMorph 线性平稳过渡，无突变
      const m = this.currentMorph;
      const delayAmt = this.epilogueMode ? 0.03 : lerp(0.04, 0.24, m);
      this.delayWet.gain.setTargetAtTime(delayAmt, now, 0.18);

      const revAmt = this.epilogueMode ? 0.34 : lerp(0.28, 0.22, m);
      this.reverbSend.gain.setTargetAtTime(revAmt, now, 0.2);
    }

    // ==================== 播放、淡入与终幕渐弱渐慢 ====================
    setTrack(trackId, restart = true) {
      if (!TRACK_CATALOG[trackId]) return;
      this.trackId = trackId;
      if (restart) {
        this.currentBar = 0;
        this.currentStep = 0;
      }
    }

    async startBgm(fadeInSec = 0.8) {
      await this.initAndUnlock();
      if (!this.ctx) return;

      // 取消正在进行的终幕渐弱渐慢
      this._cancelRitard();

      const now = this.ctx.currentTime;
      if (this.bgmFadeGain) {
        this.bgmFadeGain.gain.cancelScheduledValues(now);
        if (!this.isPlaying) {
          this.bgmFadeGain.gain.setValueAtTime(0.0001, now);
          this.bgmFadeGain.gain.linearRampToValueAtTime(1.0, now + Math.max(0.08, fadeInSec));
        } else {
          this.bgmFadeGain.gain.setTargetAtTime(1.0, now, 0.25);
        }
      }

      if (this.isPlaying) return;
      this.isPlaying = true;
      this.nextStepTime = now + 0.08;
      this._updateDynamicFilters();

      if (this.schedTimer) clearInterval(this.schedTimer);
      this.schedTimer = setInterval(() => this._schedulerTick(), 35);
    }

    stopBgm() {
      this._cancelRitard();
      this.isPlaying = false;
      if (this.schedTimer) {
        clearInterval(this.schedTimer);
        this.schedTimer = null;
      }
    }

    _cancelRitard() {
      this.ritardActive = false;
      if (this.ritardTimer) {
        clearTimeout(this.ritardTimer);
        this.ritardTimer = null;
      }
    }

    /**
     * 终幕专用：将 BGM 在 durationSec 秒内柔和地渐弱 + 渐慢（Ritardando），
     * 完全安静后再执行 onFinished 回调（例如播放 epilogue_dawn 曙光和弦）
     */
    fadeOutAndRitardando(durationSec = 3.2, onFinished = null) {
      this._cancelRitard();
      if (!this.ctx || !this.isPlaying) {
        if (onFinished) setTimeout(onFinished, 200);
        return;
      }
      const now = this.ctx.currentTime;
      this.epilogueMode = true;
      this.targetMorph = 0.0;
      this.ritardActive = true;
      this.ritardStartCtxTime = now;
      this.ritardDuration = Math.max(0.8, durationSec);

      // 平滑渐弱到近乎静默（先缓后静）
      this.bgmFadeGain.gain.cancelScheduledValues(now);
      const curVal = Math.max(0.001, this.bgmFadeGain.gain.value);
      this.bgmFadeGain.gain.setValueAtTime(curVal, now);
      this.bgmFadeGain.gain.linearRampToValueAtTime(curVal * 0.42, now + this.ritardDuration * 0.55);
      this.bgmFadeGain.gain.linearRampToValueAtTime(0.0001, now + this.ritardDuration);

      this.ritardTimer = setTimeout(() => {
        this.stopBgm();
        // 保持 bgmFadeGain 停留在 0.0001 绝对静默（绝不提前恢复 1.0，防止残留混响尾音反扑出声）
        if (this.ctx && this.bgmFadeGain) {
          const t = this.ctx.currentTime;
          this.bgmFadeGain.gain.cancelScheduledValues(t);
          this.bgmFadeGain.gain.setValueAtTime(0.0001, t);
        }
        if (onFinished) onFinished();
      }, Math.round((this.ritardDuration + 0.12) * 1000));
    }

    _getEffectiveBpm() {
      const tr = TRACK_CATALOG.bach_846;
      // 随电子化轴非常温和连续地从 66 BPM 升至 73 BPM（无突变）
      let mult = lerp(1.0, 1.105, this.currentMorph);
      if (this.reboundMode) {
        mult = 0.88;
      } else if (this.epilogueMode) {
        mult = 0.94;
      } else if (this.speedMult >= 4.0) {
        mult *= 1.04;
      } else if (this.speedMult >= 1.5) {
        mult *= 1.02;
      }

      // 终幕渐慢（Ritardando）：在 fadeOut 期间自然放慢至 0.62x 速度
      if (this.ritardActive && this.ctx) {
        const p = clamp((this.ctx.currentTime - this.ritardStartCtxTime) / this.ritardDuration, 0, 1);
        const easeOut = 1 - Math.pow(1 - p, 1.8);
        mult *= lerp(1.0, 0.62, easeOut);
      }
      return tr.bpm * mult;
    }

    _schedulerTick() {
      if (!this.isPlaying || !this.ctx) return;
      const lookahead = 0.14;
      while (this.nextStepTime < this.ctx.currentTime + lookahead) {
        // 丝滑趋近 targetMorph，绝无阶跃
        this.currentMorph += (this.targetMorph - this.currentMorph) * 0.085;
        if (Math.abs(this.targetMorph - this.currentMorph) < 0.0015) {
          this.currentMorph = this.targetMorph;
        }
        this._updateDynamicFilters();

        const tr = TRACK_CATALOG.bach_846;
        const bpm = this._getEffectiveBpm();
        const barSec = (60 / bpm) * 4;
        const stepSec = barSec / tr.subdiv;
        const beatSec = 60 / bpm;

        this._scheduleBach846Continuous(this.currentBar, this.currentStep, this.nextStepTime, stepSec, beatSec, barSec, this.currentMorph);

        if (typeof this.onStepVisual === 'function') {
          const barIdx = this.currentBar;
          const stepIdx = this.currentStep;
          const morphSnap = this.currentMorph;
          const delayMs = Math.max(0, (this.nextStepTime - this.ctx.currentTime) * 1000);
          setTimeout(() => {
            if (this.isPlaying && typeof this.onStepVisual === 'function') {
              this.onStepVisual({ trackId: tr.id, bar: barIdx, step: stepIdx, subdiv: tr.subdiv, morph: morphSnap, bpm });
            }
          }, delayMs);
        }

        this.nextStepTime += stepSec;
        this.currentStep += 1;
        if (this.currentStep >= tr.subdiv) {
          this.currentStep = 0;
          this.currentBar = (this.currentBar + 1) % tr.barsCount;
        }
      }
    }

    // =========================================================================
    // 核心：巴赫 C 大调前奏曲「AERO电钢琴 (0) ↔ 电子合成 (1)」严格连续等响度变形
    // =========================================================================
    _scheduleBach846Continuous(barIdx, step, time, stepSec, beatSec, barSec, m) {
      const chord = BACH_846_BARS[barIdx];
      const pattern = [0, 1, 2, 3, 4, 2, 3, 4];
      const local = step % 8;
      const noteName = chord[pattern[local]];
      const midi = noteToMidi(noteName);
      const rootMidi = noteToMidi(chord[0]);

      // 等响度交叉淡入淡出曲线（Equal-Power Crossfade: cos² + sin² = 1），彻底保持全程音量恒定！
      const epWeight    = Math.cos(m * Math.PI * 0.5); // 1.00 (E1) -> 0.87 (E2) -> 0.50 (E3) -> 0.00 (E4)
      const synthWeight = Math.sin(m * Math.PI * 0.5); // 0.00 (E1) -> 0.49 (E2) -> 0.87 (E3) -> 1.00 (E4)

      const velAccent = local === 0 ? 1.08 : (local === 1 ? 0.94 : (local === 4 ? 0.98 : 0.82));

      // ---- 轴 A（0.0 侧）：Frutiger Aero 电钢琴（温暖原声钢琴体腔 + 水晶 Rhodes 玻璃泛音） ----
      if (epWeight > 0.015) {
        const epDur = local <= 1 ? beatSec * 1.95 : stepSec * 3.8;
        // 真实钢琴采样提供温润木质共鸣（随 m 同步淡出）
        this._playSampledPiano(midi, time, epDur, 0.28 * velAccent * epWeight);
        // 清透 Rhodes 水晶电钢提供标志性 Frutiger Aero 质感（两者叠加 = 极温润的 Aero 电钢琴）
        this._playAeroElectricPiano(midi, time, epDur * 0.88, 0.24 * velAccent * epWeight, m);
      }

      // ---- 轴 B（1.0 侧）：连续变形电子合成器（从柔和三角滤波 Pluck 丝滑演进至清亮现代合成音色） ----
      if (synthWeight > 0.015) {
        // 连续改变电子音色亮度与锯齿泛音占比，彻底取消任何 if (m > 0.78) 的硬跳变！
        const brightness = smoothstep(0.05, 1.0, m);
        const cutoff = lerp(760, 3900, brightness) + (this.heat * 5);
        const sawRatio = smoothstep(0.18, 0.95, m); // 0 -> 1 连续混入锯齿泛音
        const detune = lerp(1.5, 6.5, brightness);
        const synthDur = lerp(stepSec * 2.1, stepSec * 1.15, brightness);

        this._playContinuousSynthVoice(
          midi,
          time,
          synthDur,
          0.26 * velAccent * synthWeight,
          cutoff,
          sawRatio,
          detune
        );
      }

      // ---- 和声底色与低音：同样严格遵守「Aero 电钢暖低音 ↔ 电子合成 Pad/Sub-Bass」等响度平衡 ----
      if (step === 0) {
        // 温暖电子氛围 Pad 随 m 线性浮现（同时音量克制，不推高总响度）
        const padAmt = smoothstep(0.10, 0.95, m);
        if (padAmt > 0.015) {
          this._playContinuousPad(chord.slice(1, 4).map(noteToMidi), time, barSec * 1.04, 0.072 * padAmt, m);
        }
        // 柔和电子低音（0.15 起极平滑淡入，到 1.0 成为扎实现代电子 Bass，且因钢琴低音衰减而总响度恒定）
        const bassAmt = smoothstep(0.12, 0.95, m);
        if (bassAmt > 0.015) {
          const bassMidi = rootMidi >= 52 ? rootMidi - 12 : rootMidi;
          this._playContinuousBass(bassMidi, time, beatSec * 1.95, 0.22 * bassAmt, m);
        }
      }
      if (step === 8) {
        const bassAmt2 = smoothstep(0.32, 0.98, m);
        if (bassAmt2 > 0.015) {
          const bassMidi = rootMidi >= 52 ? rootMidi - 12 : rootMidi;
          this._playContinuousBass(bassMidi, time, beatSec * 1.85, 0.17 * bassAmt2, m);
        }
      }

      // ---- 极克制、完全连续渐入的四拍子电子微律动（全部用 smoothstep 渐入，无突兀起鼓！） ----
      if (!this.epilogueMode && m > 0.18) {
        const kickAmt = smoothstep(0.22, 0.92, m);
        const rimAmt  = smoothstep(0.38, 0.96, m);
        const hatAmt  = smoothstep(0.20, 0.88, m);

        if (step === 0 && kickAmt > 0.01) {
          this._playSoftKick(time, 0.21 * kickAmt);
        }
        if (step === 8 && kickAmt > 0.01) {
          this._playSoftKick(time, 0.16 * smoothstep(0.32, 0.95, m));
        }
        if ((step === 4 || step === 12) && rimAmt > 0.01) {
          this._playSoftRim(time, 0.095 * rimAmt);
        }
        if (step % 2 === 0 && hatAmt > 0.01) {
          const isOff = (step % 4 !== 0);
          this._playSilkHat(time, (isOff ? 0.036 : 0.020) * hatAmt);
        }
      }
    }

    // ==================== 乐器与连续电子合成音色 ====================
    _playSampledPiano(targetMidi, time, dur, gainVal) {
      const list = this.instBuffers.piano;
      if (!list || !list.length || !this.ctx) return;

      let best = list[0];
      let bestDist = Math.abs(targetMidi - best.midi);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(targetMidi - list[i].midi);
        if (d < bestDist) {
          bestDist = d;
          best = list[i];
        }
      }

      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = best.buffer;
      src.playbackRate.value = Math.pow(2, (targetMidi - best.midi) / 12);

      // 略微柔化瞬态使其与 Rhodes 水晶电钢天衣无缝地融为一体
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4800;

      const g = ctx.createGain();
      const safeDur = Math.max(0.14, dur);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.008);
      g.gain.setValueAtTime(gainVal * 0.86, time + safeDur);
      g.gain.exponentialRampToValueAtTime(0.0001, time + safeDur + 0.42);

      src.connect(lp);
      lp.connect(g);
      g.connect(this.bgmBus);
      g.connect(this.reverbSend);

      src.start(time);
      src.stop(time + safeDur + 0.46);
    }

    // Frutiger Aero 电钢琴主体：温暖基音 + 晶莹柔和的 2:1 / 3:1 Rhodes 玻璃泛音
    _playAeroElectricPiano(midi, time, dur, gainVal, morph) {
      const ctx = this.ctx;
      const freq = midiToFreq(midi);

      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const tine = ctx.createOscillator();
      const modGain = ctx.createGain();
      const tineGain = ctx.createGain();
      const outGain = ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq, time);

      // Rhodes 标志性的柔和 FM 泛音
      mod.type = 'sine';
      mod.frequency.setValueAtTime(freq * 2.0, time);
      modGain.gain.setValueAtTime(freq * 0.48, time);
      modGain.gain.exponentialRampToValueAtTime(0.01, time + Math.min(0.42, dur * 0.55));

      // 极轻的水晶玻璃高次泛音（Frutiger Aero 阳光感）
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * 3.0, time);
      tineGain.gain.setValueAtTime(0.0001, time);
      tineGain.gain.linearRampToValueAtTime(gainVal * 0.14, time + 0.006);
      tineGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

      const safeDur = Math.max(0.24, dur);
      outGain.gain.setValueAtTime(0.0001, time);
      outGain.gain.linearRampToValueAtTime(gainVal, time + 0.010);
      outGain.gain.exponentialRampToValueAtTime(0.0001, time + safeDur);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(outGain);
      tine.connect(tineGain);
      tineGain.connect(this.bgmBus);
      tineGain.connect(this.reverbSend);

      outGain.connect(this.bgmBus);
      outGain.connect(this.reverbSend);
      if (morph > 0.05) outGain.connect(this.delayWet);

      carrier.start(time);
      mod.start(time);
      tine.start(time);
      const stopAt = time + safeDur + 0.05;
      carrier.stop(stopAt);
      mod.stop(stopAt);
      tine.stop(time + 0.22);
    }

    // 电子合成器主体：triangle + sawtooth 连续比例混合，全程零跳变、等响度
    _playContinuousSynthVoice(midi, time, dur, gainVal, cutoff, sawRatio, detuneCents) {
      const ctx = this.ctx;
      const freq = midiToFreq(midi);

      const oscTri = ctx.createOscillator();
      const oscSaw = ctx.createOscillator();
      const oscSub = ctx.createOscillator();

      oscTri.type = 'triangle';
      oscSaw.type = 'sawtooth';
      oscSub.type = 'sine';

      oscTri.frequency.setValueAtTime(freq, time);
      oscSaw.frequency.setValueAtTime(freq, time);
      oscSub.frequency.setValueAtTime(freq * 2, time); // 轻盈高频泛音

      oscTri.detune.value = -detuneCents;
      oscSaw.detune.value = detuneCents;

      // 三角波与锯齿波严格按等响度连续渐变（因为锯齿波天然能量高于三角波，用 0.56 系数校准等响度！）
      const triGain = ctx.createGain();
      const sawGain = ctx.createGain();
      const hiGain  = ctx.createGain();
      triGain.gain.value = Math.cos(sawRatio * Math.PI * 0.5) * 0.92;
      sawGain.gain.value = Math.sin(sawRatio * Math.PI * 0.5) * 0.52;
      hiGain.gain.value  = lerp(0.08, 0.20, sawRatio);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.Q.value = lerp(0.9, 2.2, sawRatio);
      flt.frequency.setValueAtTime(Math.min(6800, cutoff * 1.4), time);
      flt.frequency.exponentialRampToValueAtTime(Math.max(360, cutoff * 0.42), time + Math.max(0.14, dur));

      const env = ctx.createGain();
      const safeDur = Math.max(0.16, dur);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + safeDur);

      oscTri.connect(triGain);
      oscSaw.connect(sawGain);
      oscSub.connect(hiGain);
      triGain.connect(flt);
      sawGain.connect(flt);
      hiGain.connect(flt);
      flt.connect(env);

      env.connect(this.bgmBus);
      env.connect(this.delayWet);
      env.connect(this.reverbSend);

      const stopAt = time + safeDur + 0.05;
      oscTri.start(time);
      oscSaw.start(time);
      oscSub.start(time);
      oscTri.stop(stopAt);
      oscSaw.stop(stopAt);
      oscSub.stop(stopAt);
    }

    _playContinuousPad(midis, time, dur, gainVal, morph) {
      const ctx = this.ctx;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(lerp(820, 2200, morph), time);
      flt.Q.value = 0.6;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + dur * 0.30);
      env.gain.linearRampToValueAtTime(gainVal * 0.72, time + dur * 0.80);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur * 1.15);

      flt.connect(env);
      env.connect(this.bgmBus);
      env.connect(this.reverbSend);

      const sawMix = smoothstep(0.25, 0.95, morph);
      midis.forEach((m, idx) => {
        const osc1 = ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(midiToFreq(m), time);
        osc1.detune.value = (idx - 1) * 4.5;
        const g1 = ctx.createGain();
        g1.gain.value = lerp(0.75, 0.38, sawMix);
        osc1.connect(g1);
        g1.connect(flt);
        osc1.start(time);
        osc1.stop(time + dur * 1.18);

        if (sawMix > 0.02) {
          const osc2 = ctx.createOscillator();
          osc2.type = 'sawtooth';
          osc2.frequency.setValueAtTime(midiToFreq(m), time);
          osc2.detune.value = -(idx - 1) * 5.0;
          const g2 = ctx.createGain();
          g2.gain.value = 0.28 * sawMix;
          osc2.connect(g2);
          g2.connect(flt);
          osc2.start(time);
          osc2.stop(time + dur * 1.18);
        }
      });
    }

    _playContinuousBass(midi, time, dur, gainVal, morph) {
      const ctx = this.ctx;
      const freq = midiToFreq(midi);
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq, time);

      const mix2 = ctx.createGain();
      mix2.gain.value = lerp(0.08, 0.42, morph);

      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(lerp(220, 640, morph), time);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainVal, time + 0.022);
      env.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.22, dur));

      osc1.connect(flt);
      osc2.connect(mix2);
      mix2.connect(flt);
      flt.connect(env);
      env.connect(this.bgmBus);

      osc1.start(time);
      osc2.start(time);
      const stopAt = time + Math.max(0.26, dur) + 0.05;
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    }

    _playSoftKick(time, gainVal) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(104, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.11);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

      osc.connect(g);
      g.connect(this.bgmBus);
      osc.start(time);
      osc.stop(time + 0.24);
    }

    _playSoftRim(time, gainVal) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(510, time);
      osc.frequency.exponentialRampToValueAtTime(240, time + 0.035);

      flt.type = 'bandpass';
      flt.frequency.value = 1100;
      flt.Q.value = 1.6;

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);

      osc.connect(flt);
      flt.connect(g);
      g.connect(this.bgmBus);
      g.connect(this.reverbSend);
      osc.start(time);
      osc.stop(time + 0.08);
    }

    _playSilkHat(time, gainVal) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * 0.032);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 6600;
      hp.Q.value = 1.4;

      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.bgmBus);
      src.start(time);
    }

    // =========================================================================
    // Frutiger Aero 音效播放系统
    // =========================================================================
    playEvent(eventKey, opts = {}) {
      const entry = this.sfxMap[eventKey];
      if (!entry || entry.disabled) return;
      const gain = (opts.gain !== undefined ? opts.gain : (entry.gain || 0.45));
      const swellOpts = {
        startRatio: opts.startRatio !== undefined ? opts.startRatio : entry.startRatio,
        swellSec: opts.swellSec !== undefined ? opts.swellSec : entry.swellSec
      };
      this.playSfxId(entry.id, gain, opts.rate || 1.0, swellOpts);
    }

    async playSfxId(sfxId, gainVal = 0.45, playbackRate = 1.0, opts = {}) {
      if (this.muted || this.sfxVolume <= 0.001) return;
      this.ensureContext();
      if (!this.ctx) return;

      if (sfxId && sfxId.startsWith('synth_')) {
        this._playSynthAeroSfx(sfxId, gainVal);
        return;
      }

      if (!this.sfxBuffers[sfxId] && this.decodingPromise) {
        await this.decodingPromise;
      }
      const buf = this.sfxBuffers[sfxId];
      if (!buf) {
        this._playSynthAeroSfx('synth_drop', gainVal * 0.7);
        return;
      }

      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = playbackRate;

      const g = ctx.createGain();
      const swellSec = Number(opts && opts.swellSec) || 0;
      const startRatio = (opts && typeof opts.startRatio === 'number') ? clamp(opts.startRatio, 0.01, 1) : 1;
      if (swellSec > 0.05 && startRatio < 0.99) {
        // 最开始音量更轻柔，随后平滑渐强回到正常音量（用于曙光和弦）
        g.gain.setValueAtTime(Math.max(0.0001, gainVal * startRatio * 0.5), now);
        g.gain.linearRampToValueAtTime(gainVal * startRatio, now + 0.08);
        g.gain.linearRampToValueAtTime(gainVal, now + swellSec);
      } else {
        g.gain.setValueAtTime(gainVal, now);
      }

      src.connect(g);
      g.connect(this.sfxGain);
      g.connect(this.sfxReverbSend);
      src.start(now);
    }

    _playSynthAeroSfx(kind, gainVal) {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      if (kind === 'synth_click') {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g = ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(880, now);
        osc1.frequency.exponentialRampToValueAtTime(1320, now + 0.045);
        osc2.frequency.setValueAtTime(1760, now);
        osc2.frequency.exponentialRampToValueAtTime(2200, now + 0.035);
        const g2 = ctx.createGain();
        g2.gain.value = 0.25;

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal * 0.52, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

        osc1.connect(g);
        osc2.connect(g2);
        g2.connect(g);
        g.connect(this.sfxGain);
        g.connect(this.sfxReverbSend);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.10);
        osc2.stop(now + 0.10);
        return;
      }

      if (kind === 'synth_drop') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.085);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal * 0.45, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain);
        g.connect(this.sfxReverbSend);
        osc.start(now);
        osc.stop(now + 0.16);
        return;
      }

      if (kind === 'synth_glass') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1046.5, now);
        osc.frequency.exponentialRampToValueAtTime(987.8, now + 0.06);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal * 0.35, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.10);
        return;
      }

      if (kind === 'synth_tick') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(784, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal * 0.32, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.09);
        return;
      }

      if (kind === 'synth_deny') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.11);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal * 0.5, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.16);
        return;
      }

      if (kind === 'synth_magic') {
        const notes = [64, 71, 74, 78, 83];
        notes.forEach((m, i) => {
          const t = now + i * 0.055;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(midiToFreq(m), t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(gainVal * 0.24, t + 0.025);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
          osc.connect(g);
          g.connect(this.sfxGain);
          g.connect(this.sfxReverbSend);
          osc.start(t);
          osc.stop(t + 1.0);
        });
        return;
      }

      if (kind === 'synth_rewind') {
        const notes = [76, 71, 67, 64, 57];
        notes.forEach((m, i) => {
          const t = now + i * 0.13;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(midiToFreq(m), t);
          osc.frequency.exponentialRampToValueAtTime(midiToFreq(m - 1), t + 0.9);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 1600;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(gainVal * 0.25, t + 0.07);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
          osc.connect(lp);
          lp.connect(g);
          g.connect(this.sfxGain);
          g.connect(this.sfxReverbSend);
          osc.start(t);
          osc.stop(t + 1.2);
        });
      }
    }
  }

  root.MG_AUDIO = {
    AudioEngine,
    TRACK_CATALOG,
    DEFAULT_BGM_VOLUME,
    DEFAULT_SFX_VOLUME,
    DEFAULT_SFX_MAP,
    SYNTH_SFX_META
  };
})(window);
