/* 《魔法少女的终结》核心网络化霍克斯过程 + 有限认知激活引擎（300s = 80/80/80/60s 5 分钟校准版） */
(function (root) {
  const DATA = root.MG_DATA;
  const N = 5;
  const FIRE_SCALE = 0.29;
  const STEP_DT = 0.50;

  function calcT(theta, xE, p) {
    return Math.pow(Math.pow(Math.max(0.01, theta), p) + Math.pow(Math.max(0, xE), p), 1 / p);
  }

  class HawkesEngine {
    constructor(saveStore) {
      this.saveStore = saveStore;
      this.resetRun();
    }

    resetRun() {
      this.eraIdx = 0;
      this.time = 0;
      this.step = 0;
      this.heat = 0;
      this.prevHeat = 0;
      this.nodeHeat = [0, 0, 0, 0, 0];
      this.pollution = 0;
      this.interventionsCount = 0;

      // 时代进度与高光/守门状态
      this.e1GatekeeperFired = false;
      this.firedHighlights = new Set();
      this.reboundMode = false;
      this.reboundElapsed = 0;

      // 永久局内 D 线标签与蓝方状态
      this.tags = {
        fakeExperts: false,
        academicMud: false,
        visualDesens: false,
        videoCollapse: false,
        personaAsset: false,
        fakeNewsSite: false,
        cooptedSource: false,
        kernelReady: false,
        aiCompanion: false,
        liarDividend: false,
        bluePrebunk: false
      };

      // 记录局内通过 D 线对矩阵施加的持久缩放（跨时代切换时保留）
      this.permThetaAdd = [0, 0, 0, 0, 0];
      this.permMuMScale = [1, 1, 1, 1, 1];
      this.permAlphaScale = Array.from({ length: N }, () => Array(N).fill(1.0));
      // 防止 D 线永久改参在同局内被无限重复叠加
      this.appliedPermOps = new Set();

      // 霍克斯动态状态
      this.R = Array.from({ length: N }, () => Array(N).fill(0));
      this.D = Array(N).fill(0);
      this.edgeDamp = Array(N).fill(0);
      this.edgeDampMult = Array(N).fill(0.25);
      this.selfDamp = Array(N).fill(0);
      this.selfDampMult = Array(N).fill(0.35);
      this.nodeBetaBoost = Array(N).fill(0);
      this.nodeCapScale = Array(N).fill(1.0);
      this.nodeCapTimer = Array(N).fill(0);
      this.satTimer = Array(N).fill(0);
      this.eventCD = Array.from({ length: N }, () => ({ M1: 0, M2: 0, M3: 0, M4: 0, M5: 0, M6: 0 }));
      this.globalPopupCD = 7.5; // 开局先看 5 秒真实时间（1.5× 基础倍速下对应 7.5s 仿真时间）日常信息流再出第一件突发事
      this.postPopupGrace = 0;  // 弹窗关闭后的最小反馈阅读保护窗（不拖慢世界时间流）

      this.autoSparkTimer = 8.0; // 首波 N1 校园目击火花在约 5.3 秒真实时间后触发
      this.sparkCount = 0;
      this.lastShockNode = 0;

      // 自动升级 E1 初始资金并发放 E1 启动资金
      this.saveStore.onReachEra(0);
      const cf = this.saveStore.getEraCashflow(0);
      this.gold = cf.initG;

      this.loadEraParameters(0, true);
    }

    loadEraParameters(eraIdx, isInitial) {
      this.eraIdx = eraIdx;
      const preset = DATA.ERA_PRESETS[eraIdx];
      this.p = preset.p;
      this.beta = preset.beta;
      this.muM = [...preset.muM];
      this.muE = [...preset.muE];
      this.theta = [...preset.theta];
      this.alpha = preset.alpha.map(r => [...r]);

      // 叠加本局已生效的 D 线永久改动
      for (let i = 0; i < N; i++) {
        this.theta[i] += this.permThetaAdd[i];
        this.muM[i] *= this.permMuMScale[i];
        for (let j = 0; j < N; j++) {
          this.alpha[i][j] *= this.permAlphaScale[i][j];
        }
      }

      // 叠加全部已解锁且激活的 DISARM Blue 蓝方制度改革（跨四时代常驻，0 维持费）
      this.applyBlueInstitutions();

      this.computeActivation();
      if (isInitial) {
        this.prevXM = [...this.xM];
        this.prevT = [...this.T];
        this.prevLambda = [...this.lambda];
      }
    }

    applyBlueInstitutions() {
      const blues = this.saveStore.getBlueUnlockedList();
      this.tags.bluePrebunk = false;
      this.blueTrueEndScale = 1.0;

      for (const t of blues) {
        switch (t.simOp) {
          case 'blue_basic_ed':
            for (let k = 0; k < N; k++) this.theta[k] += 0.22;
            this.muE[0] += 0.35;
            break;
          case 'blue_media_lit':
            this.theta[0] += 0.32;
            this.theta[2] += 0.28;
            this.theta[3] += 0.28;
            break;
          case 'blue_prebunk':
            this.tags.bluePrebunk = true;
            for (let k = 0; k < N; k++) this.muM[k] *= 0.86;
            break;
          case 'blue_dampen_emo':
            for (let k = 0; k < N; k++) this.alpha[k][k] *= 0.84;
            break;
          case 'blue_safety':
            for (let k = 0; k < N; k++) this.muM[k] *= 0.78;
            this.muE[3] += 0.55;
            break;
          case 'blue_factdb':
            this.alpha[1][4] *= 0.65;
            this.alpha[2][4] *= 0.65;
            break;
          case 'blue_friction_void':
            this.alpha[0][2] *= 0.84;
            this.alpha[1][2] *= 0.84;
            this.alpha[2][3] *= 0.84;
            this.muE[1] += 0.45;
            this.muE[2] += 0.45;
            break;
          case 'blue_ratelimit':
            for (let a = 0; a < N; a++) {
              for (let b = 0; b < N; b++) {
                if (a !== b) this.alpha[a][b] *= 0.84;
              }
            }
            break;
          case 'blue_expire':
            this.beta *= 1.24;
            break;
          case 'blue_news':
            this.theta[4] += 0.65;
            this.muE[4] += 0.75;
            break;
          case 'blue_connect':
            this.muE[3] += 0.55;
            this.muE[0] += 0.45;
            break;
          case 'blue_offline':
            this.muE[0] += 0.45;
            this.muE[3] += 0.55;
            [0, 2, 3].forEach(k => {
              this.nodeCapScale[k] = Math.min(this.nodeCapScale[k], 0.90);
            });
            break;
          case 'blue_healthy_nar':
            for (let k = 0; k < 4; k++) this.muE[k] += 0.45;
            break;
          case 'blue_resilience':
            for (let k = 0; k < N; k++) {
              this.muM[k] *= 0.84;
              this.muE[k] += 0.50;
            }
            break;
          case 'blue_true_end':
            for (let k = 0; k < N; k++) {
              this.muE[k] += 0.65;
              this.muM[k] *= 0.82;
            }
            for (let a = 0; a < N; a++) {
              for (let b = 0; b < N; b++) {
                if (a !== b) this.alpha[a][b] *= 0.88;
              }
            }
            this.blueTrueEndScale = 0.85;
            break;
        }
      }

      // 叠加终章五大舆论场定向深耕（对应 N1~N5 真实定向压制，无免死作弊）
      for (let i = 0; i < N; i++) {
        const lv = this.saveStore.getBlueSphereLevel(i);
        if (lv <= 0) continue;
        this.theta[i] += 0.28 * lv;
        this.muE[i] += 0.55 * lv;
        this.muM[i] *= Math.pow(0.84, lv);
        this.alpha[i][i] *= Math.pow(0.82, lv);
        for (let j = 0; j < N; j++) {
          if (j !== i) {
            this.alpha[i][j] *= Math.pow(0.84, lv);
            this.alpha[j][i] *= Math.pow(0.86, lv);
          }
        }
      }
    }

    // 单舆论场定向冲击缓冲（红方阶段 lv=0、blueTrueEndScale=1.0 时严格为 1.0，零影响）
    getSphereShockDamp(nodeIdx) {
      const lv = this.saveStore.getBlueSphereLevel(nodeIdx);
      return Math.pow(0.76, lv) * (this.blueTrueEndScale || 1.0);
    }

    getEraCode() {
      return DATA.ERA_TIMELINE[this.eraIdx].code;
    }

    getEffAlpha(from, to) {
      let a = this.alpha[from][to];
      if (from !== to && this.edgeDamp[from] > 0) a *= this.edgeDampMult[from];
      if (from === to && this.selfDamp[from] > 0) a *= this.selfDampMult[from];
      return a;
    }

    computeActivation() {
      const p = this.p;
      this.xM = Array(N).fill(0);
      this.xE = Array(N).fill(0);
      this.T = Array(N).fill(1);
      this.lambda = Array(N).fill(0);
      for (let i = 0; i < N; i++) {
        let sumR = 0;
        for (let j = 0; j < N; j++) sumR += this.R[j][i];
        const xm = Math.max(0, this.muM[i] + sumR);
        const xe = Math.max(0, this.muE[i] + this.D[i]);
        const Ti = calcT(this.theta[i], xe, p);
        const num = Math.pow(xm, p);
        const den = Math.pow(Ti, p) + num;
        this.xM[i] = xm;
        this.xE[i] = xe;
        this.T[i] = Ti;
        this.lambda[i] = (DATA.NODES_META[i].C * this.nodeCapScale[i]) * (den > 0 ? num / den : 0);
      }
    }

    // 盲听水温比 r_i(t) = x_i^(M) / T_i(t)
    getRelativeTemperatures() {
      return this.xM.map((xm, i) => (this.T[i] > 0.001 ? xm / this.T[i] : 0));
    }

    injectPulseRow(fromIdx, amplitude = 1.0) {
      for (let to = 0; to < N; to++) {
        const effA = this.getEffAlpha(fromIdx, to);
        if (effA <= 0.001) continue;
        this.R[fromIdx][to] += effA * amplitude;
      }
    }

    // 限制单节点整局永久阈值增幅上限，杜绝靠反复点 D 线把网络刷免疫
    addCappedPermTheta(nodeIdx, delta, cap = 1.0) {
      const prev = this.permThetaAdd[nodeIdx];
      const actual = Math.max(0, Math.min(cap - prev, delta));
      if (actual > 0) {
        this.permThetaAdd[nodeIdx] += actual;
        this.theta[nodeIdx] += actual;
      }
    }

    // B 线双向断流辅助：掐断正在向目标节点供血的最热上游节点出边（不直接砍存量 R）
    dampTopFeeder(targetIdx, dur, mult) {
      let bestSrc = -1;
      let bestVal = 0.25;
      for (let j = 0; j < N; j++) {
        if (j !== targetIdx && this.R[j][targetIdx] > bestVal) {
          bestVal = this.R[j][targetIdx];
          bestSrc = j;
        }
      }
      if (bestSrc >= 0) {
        this.edgeDamp[bestSrc] = Math.max(this.edgeDamp[bestSrc], dur);
        this.edgeDampMult[bestSrc] = Math.min(this.edgeDampMult[bestSrc] || 1.0, mult);
      }
    }

    getMagicTaintCost() {
      // 超现实干预高损耗：单次在 31% ~ 49% 之间随机（前 2 次必不爆，第 3 次视前两次随机值有机会存活或崩毁）
      return 31 + Math.floor(Math.random() * 19);
    }

    getEffectiveTechCost(techId) {
      const t = DATA.TECH_BY_ID[techId];
      if (!t || !t.costG) return 0;
      let cost = t.costG;
      const cf = this.saveStore.getEraCashflow(this.eraIdx);
      const activeIds = new Set(cf.activeList.map(x => x.id));

      if (t.branch === 'B' && this.tags.personaAsset) cost *= 0.78;
      if (t.id === 'T0100' && (this.tags.personaAsset || activeIds.has('T0092'))) cost *= 0.80;
      if (activeIds.has('T0091') && ['T0116', 'T0079', 'T0135', 'T0075'].includes(t.id)) cost *= 0.82;
      if (activeIds.has('T0096') && (t.branch === 'D' || t.id.startsWith('AI-'))) cost *= 0.78;
      return Math.max(5, Math.round(cost));
    }

    // 步进霍克斯系统（dt 默认 0.50s；弹窗期间由控制器按 0.3x 传入减缓时间推进）
    stepDiscrete(dt = STEP_DT, allowPopupTrigger = true) {
      this.step += 1;
      this.time += dt;
      this.prevHeat = this.heat;

      const out = {
        eraChanged: null,
        detectedEvent: null,
        awakened: false,
        reachedEnd: false
      };

      // 检查是否跨入新时代（80s / 160s / 240s）
      if (!this.reboundMode) {
        const targetEra = this.time >= 240 ? 3 : (this.time >= 160 ? 2 : (this.time >= 80 ? 1 : 0));
        if (targetEra > this.eraIdx) {
          this.saveStore.onReachEra(targetEra);
          const cfNew = this.saveStore.getEraCashflow(targetEra);
          this.gold += cfNew.initG;
          this.loadEraParameters(targetEra, false);
          if (targetEra === 3) {
            // 跨入 E4 时轻柔泄掉部分 E3 残余热度并留出首波阅读喘息窗，防止刚进 AI 时代就秒炸
            for (let a = 0; a < N; a++) {
              for (let b = 0; b < N; b++) this.R[a][b] *= 0.75;
            }
            this.autoSparkTimer = Math.max(this.autoSparkTimer, 5.2);
            this.globalPopupCD = Math.max(this.globalPopupCD, 4.5);
          }
          out.eraChanged = targetEra;
        }
      }

      // 灰屏回弹模式（REB-01）：加速拉爆觉醒度至 100%
      if (this.reboundMode) {
        this.reboundElapsed += dt;
        const targetH = Math.min(100, Math.max(this.heat, 32 + (this.reboundElapsed / 17.5) * 72));
        this.heat = targetH;
        if (this.heat >= 100 || this.reboundElapsed >= 18.5) {
          this.heat = 100;
          out.awakened = true;
        }
        return out;
      }

      // 资金净流与自动支线 E 维持费
      const cf = this.saveStore.getEraCashflow(this.eraIdx);
      const activeIds = new Set(cf.activeList.map(t => t.id));
      const hasT0060 = activeIds.has('T0060');
      const hasT0096 = activeIds.has('T0096');
      const hasAI08 = activeIds.has('AI-08');
      const hasT0093 = activeIds.has('T0093');
      const hasT0101 = activeIds.has('T0101');
      const hasT0117 = activeIds.has('T0117');
      let effectiveNet = cf.net;
      if (this.gold <= 0 && effectiveNet < 0) effectiveNet = 0;
      this.gold = Math.max(0, this.gold + effectiveNet * dt);

      // E4 基建累计压制系数（含当期运行中的 E1~E4 常驻基建 + 历代已解锁的早期基建沉淀）
      let e4InfraGuard = 1.0;
      let e4Ramp = 1.0;
      if (this.eraIdx === 3) {
        const legacyECount = ['T0091', 'T0094', 'T0092', 'T0118'].filter(id => this.saveStore.isUnlocked(id)).length;
        const activeECount = this.gold > 0 ? cf.activeList.length : 0;
        e4InfraGuard = Math.max(0.75, 1.0 - activeECount * 0.021 - legacyECount * 0.012);
        // E4 前 15 秒（240s~255s，占 E4 总长 25%）渐进升温斜坡，避免刚进时代来不及看选项就爆炸
        e4Ramp = Math.min(1.0, Math.max(0.0, (this.time - 240) / 15));
      }

      // 噪音衰减率随时代加快（AI 时代信息半衰期极短，缺少 T0060 全天候运维将迅速触发 M6 反扑）
      const baseDeltaE = [0.045, 0.058, 0.068, 0.120][this.eraIdx] || 0.045;
      const deltaE = hasT0060 ? baseDeltaE * (this.eraIdx === 3 ? 0.36 : 0.40) : baseDeltaE;
      const decayE = Math.exp(-deltaE * dt);
      if (hasT0096 && this.gold > 0) {
        // 内容农场持续供给背景娱乐底噪；在 E4 时代规模进一步扩张
        const farmD = this.eraIdx === 3 ? 0.13 : 0.095;
        this.D[2] += farmD * dt;
        this.D[3] += farmD * dt;
        if (this.eraIdx === 3) this.D[0] += 0.06 * dt;
      }

      this.prevXM = [...this.xM];
      this.prevT = [...this.T];
      this.prevLambda = [...this.lambda];

      for (let i = 0; i < N; i++) {
        this.D[i] *= decayE;
        if (this.edgeDamp[i] > 0) this.edgeDamp[i] = Math.max(0, this.edgeDamp[i] - dt);
        if (this.selfDamp[i] > 0) this.selfDamp[i] = Math.max(0, this.selfDamp[i] - dt);
        if (this.nodeBetaBoost[i] > 0) this.nodeBetaBoost[i] = Math.max(0, this.nodeBetaBoost[i] - dt);
        if (this.nodeCapTimer[i] > 0) {
          this.nodeCapTimer[i] = Math.max(0, this.nodeCapTimer[i] - dt);
          if (this.nodeCapTimer[i] === 0) {
            this.nodeCapScale[i] = this.saveStore.isEnabled('C00021') && [0, 2, 3].includes(i) ? 0.90 : 1.0;
          }
        }
        for (const k in this.eventCD[i]) {
          if (this.eventCD[i][k] > 0) this.eventCD[i][k] = Math.max(0, this.eventCD[i][k] - dt);
        }

        const betaI = this.nodeBetaBoost[i] > 0 ? this.beta * 2.0 : this.beta;
        let infraCool = (hasAI08 && this.gold > 0) ? 0.983 : 1.0;
        if (this.eraIdx === 3 && this.gold > 0) {
          if (hasT0117 && i === 4) infraCool *= 0.992; // E1 打通主流媒持续缓冲 N5 权威脉动
          if (hasT0101 && i === 3) infraCool *= 0.993; // E2 本土化适配持续安抚 N4 市民基本盘
          if (hasT0093 && (i === 2 || i === 3)) infraCool *= 0.995; // E3 僵尸机房网协助压制 N3/N4
        }
        const decayM = Math.exp(-betaI * dt) * infraCool;
        for (let j = 0; j < N; j++) {
          this.R[j][i] *= decayM;
        }
      }

      if (this.globalPopupCD > 0) this.globalPopupCD = Math.max(0, this.globalPopupCD - dt);
      if (this.postPopupGrace > 0) this.postPopupGrace = Math.max(0, this.postPopupGrace - dt);

      // 泊松自激脉冲触发
      for (let i = 0; i < N; i++) {
        const rate = FIRE_SCALE * this.lambda[i];
        const prob = 1 - Math.exp(-rate * dt);
        if (Math.random() < prob) {
          this.injectPulseRow(i, 1.0);
        }
      }

      // 自然外生目击火花（E1→E4 刷新节拍逐时代加速，E4 存在多节点黑天鹅共振长尾）
      let m1SparkNode = null;
      this.autoSparkTimer -= dt;
      if (this.autoSparkTimer <= 0) {
        const u = Math.random();
        let target;
        if (this.sparkCount === 0) {
          target = 0; // 首波固定从 N1 校园目击起火，稳定初期约 30s 节奏
        } else if (this.eraIdx === 3) {
          target = u < 0.28 ? 0 : (u < 0.54 ? 2 : (u < 0.84 ? 3 : 4));
        } else {
          target = this.eraIdx >= 1
            ? (u < 0.45 ? 0 : (u < 0.72 ? 1 : 3))
            : (u < 0.55 ? 0 : (u < 0.80 ? 1 : 2));
        }
        this.sparkCount += 1;
        const sparkMin = this.eraIdx === 3
          ? (5.6 - 2.1 * e4Ramp)
          : ([11.0, 9.0, 6.4][this.eraIdx] || 11.0);
        const sparkSpan = this.eraIdx === 3
          ? (2.6 - 0.8 * e4Ramp)
          : ([6.0, 5.0, 3.6][this.eraIdx] || 6.0);
        this.autoSparkTimer = sparkMin + Math.random() * sparkSpan;

        // D 线前置（AI-07 骗子红利）在 E4 显著缓冲原始目击冲击；缺少前置会承受较重压力（略轻于缺基建）
        const liarMult = this.tags.liarDividend ? (this.eraIdx === 3 ? 0.72 : 0.75) : (this.eraIdx === 3 ? 1.26 : 1.0);
        const n5Guard = (this.eraIdx === 3 && target === 4 && hasT0117 && this.gold > 0) ? 0.85 : 1.0;
        const m1Scale = liarMult * (this.tags.bluePrebunk ? 0.70 : 1.0) * (this.eraIdx === 3 ? e4InfraGuard : 1.0) * n5Guard;
        const eraAmp = this.eraIdx === 3
          ? (2.45 + 0.75 * e4Ramp)
          : ([2.10, 2.20, 2.30][this.eraIdx] || 2.10);
        const amp = (this.sparkCount === 1 ? 3.30 : eraAmp) * m1Scale * this.getSphereShockDamp(target);
        this.R[target][target] += amp;
        if (this.sparkCount === 1) this.injectPulseRow(target, 2.90 * m1Scale * this.getSphereShockDamp(target));
        if (this.eraIdx === 2) {
          this.R[2][2] += 0.72 * m1Scale * this.getSphereShockDamp(2);
          this.R[2][3] += 0.46 * m1Scale * this.getSphereShockDamp(3);
        } else if (this.eraIdx === 3) {
          // AI-08 拦截部分跨平台病毒溅射；前 30 秒斜坡内温和递进，30 秒后开放黑天鹅共振
          const splashGuard = (hasAI08 && this.gold > 0) ? 0.74 : 1.15;
          const rampSplash = 0.65 + 0.35 * e4Ramp;
          this.R[2][2] += 1.24 * m1Scale * splashGuard * rampSplash * this.getSphereShockDamp(2);
          this.R[2][3] += 0.88 * m1Scale * splashGuard * rampSplash * this.getSphereShockDamp(3);
          // 生成式 AI 时代重尾黑天鹅共振：仅在进入 E4 满 15 秒后（255s+）才可能触发，避免刚进时代就被黑天鹅秒杀
          if (this.time >= 255 && Math.random() < 0.17) {
            const bsScale = m1Scale * ((hasAI08 && this.gold > 0) ? 0.98 : 1.22);
            const bsAmp = 6.20;
            this.R[0][0] += (bsAmp * 0.64) * bsScale * this.getSphereShockDamp(0);
            this.R[2][2] += (bsAmp * 0.70) * bsScale * this.getSphereShockDamp(2);
            this.R[2][3] += (bsAmp * 0.88) * bsScale * this.getSphereShockDamp(3);
            this.R[3][3] += bsAmp * bsScale * this.getSphereShockDamp(3);
            this.R[4][4] += (bsAmp * 0.95) * bsScale * this.getSphereShockDamp(4);
            this.injectPulseRow(3, 1.40 * bsScale * this.getSphereShockDamp(3));
            this.injectPulseRow(4, 1.10 * bsScale * this.getSphereShockDamp(4));
            // 黑天鹅突发立刻缩短弹窗冷却，给玩家（与超现实按钮）直面抢救的窗口
            this.globalPopupCD = Math.min(this.globalPopupCD, 1.0);
          }
        }
        this.lastShockNode = target;
        m1SparkNode = target;
      }

      this.computeActivation();

      // 节点热度积分（带单节点贡献上限；E4 前 30 秒渐进升温且受全代基建网络温和缓冲）
      let sumHeat = 0;
      const eraUrgency = this.eraIdx === 3
        ? (1.06 + 0.30 * e4Ramp) * Math.max(0.84, e4InfraGuard + 0.06)
        : (this.eraIdx === 2 ? 1.10 : 1.0);
      for (let i = 0; i < N; i++) {
        const meta = DATA.NODES_META[i];
        const effC = meta.C * this.nodeCapScale[i];
        const ratio = this.lambda[i] / effC;
        const localCrit = 0.38;
        if (ratio > localCrit) {
          this.nodeHeat[i] = Math.min(meta.maxHeat, this.nodeHeat[i] + (ratio - localCrit) * (3.3 + meta.weight * 26.0) * eraUrgency * dt);
        } else {
          this.nodeHeat[i] = Math.max(0, this.nodeHeat[i] - (localCrit - ratio) * (4.3 + meta.maxHeat * 0.10) * dt);
        }
        sumHeat += this.nodeHeat[i];
      }
      this.heat = Math.min(100, sumHeat);

      // 判定失败（热度满 100%）或到达 05:00 终点
      if (this.heat >= 100) {
        out.awakened = true;
        return out;
      }
      if (this.time >= DATA.RUN_DURATION_SEC) {
        this.saveStore.onReachEnd();
        out.reachedEnd = true;
        return out;
      }

      // 事件与高光/守门判定（高光事件具有最高调度优先级，永不被普通事件覆盖或因冷却错过）
      // 终幕无操作通关前最后几秒（t >= 292s）静默不再弹事件，以免遮盖终幕抵达画面
      const epilogueQuiet = !!(
        this.saveStore && this.saveStore.data && this.saveStore.data.redFirstCleared &&
        this.interventionsCount === 0 &&
        this.time >= (DATA.RUN_DURATION_SEC - 8)
      );
      if (allowPopupTrigger && !epilogueQuiet && this.postPopupGrace <= 0) {
        const hlPending = this.hasDueHighlight();
        if (hlPending) {
          // 若当前时代已有到期高光事件，最多给 2.0s 喘息间隔即强制弹出，绝不让普通事件抢占或超时跳过
          if (this.globalPopupCD > 2.0) this.globalPopupCD = 2.0;
          if (this.globalPopupCD <= 0) {
            const hl = this.checkScheduledHighlight();
            if (hl) {
              out.detectedEvent = hl;
              this.globalPopupCD = [15.5, 13.8, 12.0, 5.2][this.eraIdx] || 14.0;
            }
          }
        } else if (this.globalPopupCD <= 0) {
          const em = this.detectEmergentEvent(dt, m1SparkNode);
          if (em) {
            out.detectedEvent = em;
            this.globalPopupCD = [14.0, 12.2, 10.6, 4.5][this.eraIdx] || 12.4;
          }
        }
      }

      return out;
    }

    // 检查当前时代是否存在已到触发时间且尚未弹出的高光事件（保证 100% 必出、不被普通事件覆盖）
    hasDueHighlight() {
      const t = this.time;
      if (this.eraIdx === 0) {
        if (t >= 28 && !this.firedHighlights.has('E1-K1')) return true;
        if (t >= 64 && !this.e1GatekeeperFired) return true;
      } else if (this.eraIdx === 1) {
        if (t >= 100 && !this.firedHighlights.has('E2-K1')) return true;
        if (t >= 136 && !this.firedHighlights.has('E2-K2')) return true;
      } else if (this.eraIdx === 2) {
        if (t >= 188 && !this.firedHighlights.has('E3-K1')) return true;
      } else if (this.eraIdx === 3) {
        if (t >= 257 && !this.firedHighlights.has('E4-K1')) return true;
        if (t >= 278 && !this.firedHighlights.has('E4-K2')) return true;
      }
      return false;
    }

    // 调度高光事件 + E1 末段(64s+) N5 权威唤醒守门（移除早截断上限，只要仍在对应时代内即必触发）
    checkScheduledHighlight() {
      const t = this.time;

      // E1-K1: 老火车站暴雨夜（28s 起）
      if (this.eraIdx === 0 && t >= 28 && !this.firedHighlights.has('E1-K1')) {
        this.firedHighlights.add('E1-K1');
        const scale = (this.tags.bluePrebunk ? 0.65 : 1.0) * this.getSphereShockDamp(3);
        this.R[3][3] += 2.65 * scale;
        this.computeActivation();
        return { highlightId: 'E1-K1', proto: 'M1', targetNode: 3, sourceNode: null };
      }

      // E1-K2: 地方台《晚间民生》（64s 起强制 N5 守门事件，保证前三周目极难闯出第一幕）
      if (this.eraIdx === 0 && t >= 64 && !this.e1GatekeeperFired) {
        this.e1GatekeeperFired = true;
        this.firedHighlights.add('E1-K2');
        const boost = this.saveStore.data.runCount <= 3 ? 5.05 : 2.80;
        const s = (this.tags.bluePrebunk ? 0.55 : 1.0) * this.getSphereShockDamp(4);
        this.R[4][4] += boost * s;
        this.R[2][4] += 1.25 * s;
        this.computeActivation();
        return { highlightId: 'E1-K2', proto: 'M5', targetNode: 4, sourceNode: 2 };
      }

      // E2-K1: 早高峰高架桥行车记录仪（100s 起）
      if (this.eraIdx === 1 && t >= 100 && !this.firedHighlights.has('E2-K1')) {
        this.firedHighlights.add('E2-K1');
        const scale = (this.tags.liarDividend ? 0.75 : 1.0) * (this.tags.bluePrebunk ? 0.65 : 1.0) * this.getSphereShockDamp(3);
        this.R[3][3] += 3.55 * scale;
        this.R[2][3] += 0.85 * scale;
        this.computeActivation();
        return { highlightId: 'E2-K1', proto: 'M1', targetNode: 3, sourceNode: 2 };
      }

      // E2-K2: 知名学者万字长浪博（136s 起）
      if (this.eraIdx === 1 && t >= 136 && !this.firedHighlights.has('E2-K2')) {
        this.firedHighlights.add('E2-K2');
        const scale = (this.tags.bluePrebunk ? 0.60 : 1.0) * this.getSphereShockDamp(4);
        this.R[4][4] += 4.10 * scale;
        this.R[3][4] += 0.95 * scale;
        this.computeActivation();
        return { highlightId: 'E2-K2', proto: 'M5', targetNode: 4, sourceNode: 3 };
      }

      // E3-K1: 中心广场少女当众发光哭喊（188s 起）
      if (this.eraIdx === 2 && t >= 188 && !this.firedHighlights.has('E3-K1')) {
        this.firedHighlights.add('E3-K1');
        const m1Scale = (this.tags.liarDividend ? 0.75 : 1.0) * (this.tags.bluePrebunk ? 0.60 : 1.0);
        const bScale = (this.tags.bluePrebunk ? 0.60 : 1.0);
        this.R[3][3] += 4.65 * m1Scale * this.getSphereShockDamp(3);
        this.R[2][3] += 2.45 * bScale * this.getSphereShockDamp(3);
        this.R[0][3] += 0.75 * bScale * this.getSphereShockDamp(3);
        this.R[4][4] += 0.75 * bScale * this.getSphereShockDamp(4);
        this.computeActivation();
        return { highlightId: 'E3-K1', proto: 'M1', targetNode: 3, sourceNode: 2 };
      }

      // E4-K1: 暴雨夜地铁口百人无剪辑直拍（257s 起，避开开局 15s 适应窗，检验骗子红利/伪花絮与基建沉淀）
      if (this.eraIdx === 3 && t >= 257 && !this.firedHighlights.has('E4-K1')) {
        this.firedHighlights.add('E4-K1');
        const cf4 = this.saveStore.getEraCashflow(3);
        const legCnt = ['T0091', 'T0094', 'T0092', 'T0118'].filter(id => this.saveStore.isUnlocked(id)).length;
        const infraDamp = Math.max(0.80, 1.0 - (this.gold > 0 ? cf4.activeList.length : 0) * 0.016 - legCnt * 0.010);
        const liarMult = this.tags.liarDividend ? 0.72 : 1.22;
        const vidMult = this.tags.videoCollapse ? 0.82 : 1.08;
        const s = liarMult * vidMult * infraDamp * (this.tags.bluePrebunk ? 0.55 : 1.0);
        this.R[3][3] += 5.60 * s * this.getSphereShockDamp(3);
        this.R[2][3] += 2.85 * s * this.getSphereShockDamp(3);
        this.R[4][4] += 1.75 * s * this.getSphereShockDamp(4);
        this.computeActivation();
        return { highlightId: 'E4-K1', proto: 'M1', targetNode: 3, sourceNode: 2 };
      }

      // E4-K2: 热榜长帖「世界烂透了，真希望魔法是真的」（278s 起，检验伴侣植入/学术泥潭前置）
      if (this.eraIdx === 3 && t >= 278 && !this.firedHighlights.has('E4-K2')) {
        this.firedHighlights.add('E4-K2');
        const cf4 = this.saveStore.getEraCashflow(3);
        const legCnt = ['T0091', 'T0094', 'T0092', 'T0118'].filter(id => this.saveStore.isUnlocked(id)).length;
        const infraDamp = Math.max(0.80, 1.0 - (this.gold > 0 ? cf4.activeList.length : 0) * 0.016 - legCnt * 0.010);
        const compMult = this.tags.aiCompanion ? 0.75 : 1.15;
        const acadMult = (this.tags.fakeExperts || this.tags.academicMud) ? 0.85 : 1.10;
        const s = compMult * acadMult * infraDamp * (this.tags.bluePrebunk ? 0.55 : 1.0);
        this.R[3][3] += 5.20 * s * this.getSphereShockDamp(3);
        this.R[0][3] += 1.70 * s * this.getSphereShockDamp(3);
        this.R[4][4] += 2.50 * s * this.getSphereShockDamp(4);
        this.computeActivation();
        return { highlightId: 'E4-K2', proto: 'M4', targetNode: 3, sourceNode: 0 };
      }

      return null;
    }

    detectEmergentEvent(dt, m1SparkNode) {
      // 节点级事件冷却随时代递增缩短（E1:1.0 → E2:0.92 → E3:0.88 → E4:0.35）
      const cdScale = [1.0, 0.92, 0.88, 0.35][this.eraIdx] || 1.0;

      // 优先检测自然 M1 显著冲击
      if (m1SparkNode !== null && this.eventCD[m1SparkNode].M1 <= 0 && this.xM[m1SparkNode] >= this.T[m1SparkNode] * 0.72) {
        this.eventCD[m1SparkNode].M1 = 22 * cdScale;
        return { highlightId: null, proto: 'M1', targetNode: m1SparkNode, sourceNode: null };
      }

      for (let i = 0; i < N; i++) {
        const xm = this.xM[i];
        const pxm = this.prevXM[i];
        const Ti = this.T[i];
        const pTi = this.prevT[i];
        const ratio = this.lambda[i] / (DATA.NODES_META[i].C * this.nodeCapScale[i]);
        const selfR = this.R[i][i];

        let extR = 0;
        let topSrc = null;
        let topSrcVal = -1;
        for (let j = 0; j < N; j++) {
          if (j !== i) {
            extR += this.R[j][i];
            if (this.R[j][i] > topSrcVal) {
              topSrcVal = this.R[j][i];
              topSrc = j;
            }
          }
        }
        const totR = selfR + extR + 1e-6;
        const extShare = extR / totR;
        const selfShare = selfR / totR;

        if (pxm < pTi && xm >= Ti) {
          const dx = xm - pxm;
          const dT = Ti - pTi;
          if (dT < -0.002 && dx <= Math.abs(dT) * 1.4 && this.eventCD[i].M6 <= 0) {
            this.eventCD[i].M6 = 22 * cdScale;
            return { highlightId: null, proto: 'M6', targetNode: i, sourceNode: null };
          }
          if (i === 4 && this.eventCD[i].M5 <= 0) {
            this.eventCD[i].M5 = 24 * cdScale;
            return { highlightId: null, proto: 'M5', targetNode: 4, sourceNode: topSrc };
          }
          if (extShare > 0.56 && extR > 0.65 && this.eventCD[i].M3 <= 0) {
            this.eventCD[i].M3 = 20 * cdScale;
            return { highlightId: null, proto: 'M3', targetNode: i, sourceNode: topSrc };
          }
          if (this.eventCD[i].M2 <= 0) {
            this.eventCD[i].M2 = 20 * cdScale;
            return { highlightId: null, proto: 'M2', targetNode: i, sourceNode: null };
          }
        }

        if (ratio > 0.55 && extShare > 0.64 && extR > 1.1 && this.eventCD[i].M3 <= 0) {
          this.eventCD[i].M3 = 22 * cdScale;
          return { highlightId: null, proto: 'M3', targetNode: i, sourceNode: topSrc };
        }

        if (ratio > 0.65 && selfShare > 0.45) {
          this.satTimer[i] += dt;
          if (this.satTimer[i] > 5.5 && this.eventCD[i].M4 <= 0) {
            this.eventCD[i].M4 = 26 * cdScale;
            this.satTimer[i] = 0;
            return { highlightId: null, proto: 'M4', targetNode: i, sourceNode: null };
          }
        } else {
          this.satTimer[i] = Math.max(0, this.satTimer[i] - dt * 1.2);
        }
      }

      // E4 持续沸腾触发：即使未发生冷→热过阈跳变，只要任一圈层持续处于高活跃态即刻引爆新一轮弹窗
      if (this.eraIdx === 3) {
        let bestI = -1;
        let bestRatio = 0.28;
        for (let i = 0; i < N; i++) {
          const ratio = this.lambda[i] / (DATA.NODES_META[i].C * this.nodeCapScale[i]);
          if (ratio > bestRatio && this.eventCD[i].M2 <= 0) {
            bestRatio = ratio;
            bestI = i;
          }
        }
        if (bestI >= 0) {
          const proto = bestI === 4 ? 'M5' : (bestRatio > 0.56 ? 'M4' : (bestI >= 2 ? 'M3' : 'M2'));
          this.eventCD[bestI].M2 = 16 * cdScale;
          return { highlightId: null, proto, targetNode: bestI, sourceNode: bestI === 3 ? 2 : 0 };
        }
      }
      return null;
    }

    // 执行玩家在 10s 弹窗中选中的操作（A/B/C/D 技术或 M 超现实；eventProto 用于事件原型/圈层对症校验）
    executeAction(techIdOrMagic, targetNodeIdx = 0, overrideTaint = null, eventProto = null) {
      const i = (typeof targetNodeIdx === 'number' && targetNodeIdx >= 0 && targetNodeIdx < N) ? targetNodeIdx : this.lastShockNode;

      // 1. 超现实干预 M（高损耗 [31%,49%] 对应紧急清场 + 短暂认知迷雾缓冲；溢出 >= 100% 强制崩毁）
      if (techIdOrMagic === 'MAGIC') {
        const addTaint = (typeof overrideTaint === 'number' && overrideTaint > 0) ? overrideTaint : this.getMagicTaintCost();
        if (this.pollution + addTaint >= 100) {
          this.pollution = 100;
          return { ok: false, overflowBreakdown: true };
        }
        this.interventionsCount += 1;
        this.pollution = Math.min(100, this.pollution + addTaint);
        const heatMult = this.eraIdx === 3 ? 0.42 : 0.62;
        const rMult = this.eraIdx === 3 ? 0.10 : 0.25;
        for (let a = 0; a < N; a++) {
          this.nodeHeat[a] *= heatMult;
          if (this.eraIdx === 3) {
            this.edgeDamp[a] = Math.max(this.edgeDamp[a], 10);
            this.edgeDampMult[a] = Math.min(this.edgeDampMult[a] || 1.0, 0.25);
            this.selfDamp[a] = Math.max(this.selfDamp[a], 10);
            this.selfDampMult[a] = Math.min(this.selfDampMult[a] || 1.0, 0.25);
          }
          for (let b = 0; b < N; b++) {
            this.R[a][b] *= rMult;
          }
        }
        this.heat = Math.min(100, this.nodeHeat.reduce((s, v) => s + v, 0));
        this.computeActivation();
        return { ok: true, method: 'M', costG: 0, addTaint };
      }

      // 2. 世俗 DISARM 技术
      const t = DATA.TECH_BY_ID[techIdOrMagic];
      if (!t) return { ok: false, reason: '未知手段' };
      const cost = this.getEffectiveTechCost(t.id);
      if (this.gold < cost) {
        return { ok: false, insufficientGold: true, costG: cost };
      }

      this.interventionsCount += 1;
      this.gold = Math.max(0, this.gold - cost);

      const preR = this.R.map(r => [...r]);
      const preD = [...this.D];
      const preEdge = [...this.edgeDamp];
      const preSelf = [...this.selfDamp];
      const preBeta = [...this.nodeBetaBoost];
      const preHeat = this.heat;
      const preN2 = this.R[1][1];
      const hadKernelReady = !!this.tags.kernelReady;

      const preset = DATA.ERA_PRESETS[this.eraIdx];
      const cf = this.saveStore.getEraCashflow(this.eraIdx);
      const activeIds = new Set(cf.activeList.map(x => x.id));
      const hasAI08 = activeIds.has('AI-08') && this.gold > 0;
      const hasT0060 = activeIds.has('T0060') && this.gold > 0;
      const floodMult = (activeIds.has('T0093') ? (this.eraIdx === 3 ? 1.48 : 1.65) : 1.0)
        * (hasAI08 ? 1.32 : 1.0)
        * (activeIds.has('T0101') && i === 3 ? (this.eraIdx === 3 ? 1.25 : 1.35) : 1.0);
      const durMult = (activeIds.has('T0118') ? 1.25 : 1.0) * (hasT0060 ? 1.15 : 1.0);
      const blReduce = activeIds.has('T0094') ? 0.75 : 1.0;
      const bBoost = (this.tags.personaAsset ? (this.eraIdx === 3 ? 0.84 : 0.80) : 1.0)
        * (hasAI08 ? 0.74 : 1.0)
        * (activeIds.has('T0101') && i === 3 ? (this.eraIdx === 3 ? 0.80 : 0.75) : 1.0);
      const incentiveMult = activeIds.has('T0120') ? (this.eraIdx === 3 ? 1.25 : 1.35) : 1.0;
      const netAssetBoost = activeIds.has('T0092') ? (this.eraIdx === 3 ? 1.25 : 1.30) : 1.0;
      const e2DecayInE3 = this.eraIdx >= 2 ? 0.56 : 1.0;

      switch (t.simOp) {
        case 'censor': {
          for (let j = 0; j < N; j++) this.R[j][i] *= 0.56;
          this.R[1][1] += 1.25 * preset.backlashMult * blReduce;
          break;
        }
        case 'heavy_censor': {
          // 门户时代清场极强；进入移动社媒(E2+)后人人截图转发，清扫力度随时代衰减且反噬飙升
          const rem = this.eraIdx === 0 ? 0.05 : (this.eraIdx === 1 ? 0.34 : 0.45);
          const nbr = this.eraIdx === 0 ? 0.20 : 0.70;
          for (let j = 0; j < N; j++) this.R[j][i] *= rem;
          for (let k = 0; k < N; k++) if (k !== i) this.R[i][k] *= nbr;
          this.nodeBetaBoost[i] = (this.eraIdx === 0 ? 16 : 6) * durMult;
          this.R[1][1] += 0.90 * preset.backlashMult * blReduce;
          break;
        }
        case 'self_cut': {
          this.R[i][i] *= (this.eraIdx === 0 ? 0.10 : 0.38);
          const extRem = this.eraIdx === 0 ? 0.28 : 0.78;
          for (let j = 0; j < N; j++) if (j !== i) this.R[j][i] *= extRem;
          this.nodeBetaBoost[i] = (this.eraIdx === 0 ? 18 : 6) * durMult;
          if (this.eraIdx >= 2) this.R[2][2] += 0.60;
          break;
        }
        case 'soft_censor': {
          const keep = this.eraIdx >= 2 ? 0.44 : 0.28;
          for (let j = 0; j < N; j++) this.R[j][i] *= keep;
          this.nodeBetaBoost[i] = (this.eraIdx >= 2 ? 5 : 8) * durMult;
          this.R[1][1] += (this.eraIdx >= 2 ? 0.45 : 0.40) * preset.backlashMult * blReduce;
          break;
        }
        case 'shadowban': {
          const hasBotSyn = activeIds.has('T0093');
          const hasFarmSyn = activeIds.has('T0096');
          const rKeep = hasBotSyn ? 0.24 : 0.40;
          for (let j = 0; j < N; j++) this.R[j][i] *= rKeep;
          this.nodeBetaBoost[i] = (hasBotSyn ? 26 : 22) * durMult;
          if (hasFarmSyn) this.D[i] += 2.8;
          if (hasBotSyn) this.D[i] += 2.0;
          if (activeIds.has('T0119')) {
            let bestN = -1, bestV = -1;
            for (let k = 0; k < N; k++) if (k !== i && this.xM[k] > bestV) { bestV = this.xM[k]; bestN = k; }
            if (bestN >= 0) this.nodeBetaBoost[bestN] = Math.max(this.nodeBetaBoost[bestN], 14 * durMult);
          }
          break;
        }
        case 'algo_down': {
          const syn = (this.appliedPermOps.has('T0039') || this.tags.cooptedSource) ? 0.78 : 1.0;
          for (let j = 0; j < N; j++) {
            this.R[j][i] *= (0.34 * syn);
            this.R[j][2] *= 0.55;
          }
          this.nodeBetaBoost[i] = 16 * durMult;
          this.edgeDamp[2] = 24 * durMult;
          this.edgeDampMult[2] = Math.max(0.10, 0.16 * syn);
          this.selfDamp[2] = 20 * durMult;
          this.selfDampMult[2] = Math.max(0.14, 0.24 * syn);
          if (syn < 1.0) {
            this.edgeDamp[i] = 16 * durMult;
            this.edgeDampMult[i] = 0.25;
          }
          break;
        }
        case 'ai_semantic_rewrite': { // AI-01 (A): 无痕转码篡改 — 强依赖 AI-08/T0096 基建，配合视觉/视频脱敏前置 (T0086/T0087/AI-07) 可完全无反噬
          const hasInfra = hasAI08 || activeIds.has('T0096');
          const hasVisPrep = this.tags.videoCollapse || this.tags.liarDividend || this.tags.visualDesens;
          const rKeep = (hasAI08 && hasVisPrep) ? 0.22 : (hasAI08 ? 0.40 : (hasInfra && hasVisPrep ? 0.32 : (hasVisPrep ? 0.50 : 0.58)));
          for (let j = 0; j < N; j++) this.R[j][i] *= rKeep;
          this.nodeBetaBoost[i] = (hasInfra ? (hasVisPrep ? 18 : 12) : 9) * durMult;
          if (!hasVisPrep) {
            // 缺乏视觉脱敏前置时存在一定比对拆穿反噬，但不过度自毁
            this.R[1][1] += 1.05;
          }
          if (hasAI08) {
            let nbr = -1, bv = -1;
            for (let k = 0; k < N; k++) if (k !== i && this.xM[k] > bv) { bv = this.xM[k]; nbr = k; }
            if (nbr >= 0) for (let j = 0; j < N; j++) this.R[j][nbr] *= (hasVisPrep ? 0.62 : 0.74);
          }
          break;
        }
        case 'cut_light': {
          this.edgeDamp[i] = 9 * durMult;
          this.edgeDampMult[i] = Math.max(0.20, (this.eraIdx >= 2 ? 0.85 : 0.74) * bBoost);
          this.selfDamp[i] = 8 * durMult;
          this.selfDampMult[i] = Math.max(0.20, (this.eraIdx >= 2 ? 0.88 : 0.76) * bBoost);
          if (this.eraIdx >= 2) this.R[i][i] += 0.40;
          break;
        }
        case 'cut_edge': {
          if (t.id === 'T0079') {
            if (this.eraIdx >= 2) {
              this.edgeDamp[i] = 16 * durMult;
              this.edgeDampMult[i] = Math.max(0.18, 0.34 * bBoost);
              this.selfDamp[i] = 14 * durMult;
              this.selfDampMult[i] = Math.max(0.22, 0.40 * bBoost);
            } else {
              // T0079 分化内耗 (E2): 强力双向断流+锁死圈内自激
              this.edgeDamp[i] = 28 * durMult;
              this.edgeDampMult[i] = Math.max(0.06, 0.08 * bBoost);
              this.selfDamp[i] = 24 * durMult;
              this.selfDampMult[i] = Math.max(0.08, 0.14 * bBoost);
              this.dampTopFeeder(i, 18 * durMult, Math.max(0.12, 0.22 * bBoost));
            }
          } else {
            // T0044 提前歪曲 (E1): E2+ 效果自然衰退
            const eraDecay = this.eraIdx >= 1 ? 1.55 : 1.0;
            this.edgeDamp[i] = 26 * durMult;
            this.edgeDampMult[i] = Math.min(0.65, Math.max(0.08, 0.10 * eraDecay * bBoost));
            this.selfDamp[i] = 24 * durMult;
            this.selfDampMult[i] = Math.min(0.65, Math.max(0.10, 0.12 * eraDecay * bBoost));
          }
          break;
        }
        case 'reframe': {
          const base = this.tags.videoCollapse ? 0.06 : (this.tags.visualDesens ? 0.08 : 0.12);
          const dur = (this.tags.kernelReady ? 48 : 28) * durMult;
          this.tags.kernelReady = false;
          this.edgeDamp[i] = dur;
          this.edgeDampMult[i] = Math.max(0.05, base * bBoost);
          this.selfDamp[i] = dur * 0.90;
          this.selfDampMult[i] = Math.max(0.06, base * bBoost);
          this.dampTopFeeder(i, dur * 0.75, Math.max(0.08, base * 1.4 * bBoost));
          if (this.tags.fakeNewsSite) { this.D[2] += 1.4 * netAssetBoost; this.D[3] += 1.4 * netAssetBoost; }
          if (activeIds.has('T0120')) { this.D[2] += 2.2 * incentiveMult; this.D[3] += 2.6 * incentiveMult; }
          break;
        }
        case 'kernel_truth': {
          if (this.eraIdx >= 2) {
            this.edgeDamp[i] = 16 * durMult;
            this.edgeDampMult[i] = Math.max(0.18, 0.34 * bBoost);
            this.selfDamp[i] = 14 * durMult;
            this.selfDampMult[i] = Math.max(0.22, 0.40 * bBoost);
            this.tags.kernelReady = true;
          } else {
            this.edgeDamp[i] = 24 * durMult;
            this.edgeDampMult[i] = Math.max(0.08, 0.16 * bBoost);
            this.selfDamp[i] = 22 * durMult;
            this.selfDampMult[i] = Math.max(0.10, 0.20 * bBoost);
            this.dampTopFeeder(i, 18 * durMult, Math.max(0.12, 0.25 * bBoost));
            this.theta[i] = Math.min(DATA.ERA_PRESETS[this.eraIdx].theta[i] + 1.2, this.theta[i] + 0.30);
            this.tags.kernelReady = true;
          }
          break;
        }
        case 'ai_personalized': { // AI-02 (B): 定制辟谣 — 强吃 AI-08 算力，叠加 AI-06/T0087/T0086 前置效果大增
          const prepCount = (this.tags.aiCompanion ? 1 : 0) + (this.tags.videoCollapse ? 1 : 0) + (this.tags.visualDesens ? 1 : 0);
          const coreBase = prepCount >= 2 ? (hasAI08 ? 0.10 : 0.26) : (prepCount === 1 ? (hasAI08 ? 0.18 : 0.30) : (hasAI08 ? 0.28 : 0.44));
          const dur = (prepCount >= 1 ? 18 : 13) * durMult;
          let nbr = -1, bv = -1;
          for (let k = 0; k < N; k++) if (k !== i && this.xM[k] > bv) { bv = this.xM[k]; nbr = k; }
          const coreNodes = (hasAI08 && nbr >= 0) ? [i, nbr] : [i];
          coreNodes.forEach(k => {
            this.edgeDamp[k] = Math.max(this.edgeDamp[k], dur);
            this.edgeDampMult[k] = Math.min(this.edgeDampMult[k] || 1.0, Math.max(0.08, coreBase * bBoost));
            this.selfDamp[k] = Math.max(this.selfDamp[k], dur * 0.90);
            this.selfDampMult[k] = Math.min(this.selfDampMult[k] || 1.0, Math.max(0.10, (coreBase + 0.04) * bBoost));
          });
          for (let k = 0; k < N; k++) {
            if (coreNodes.includes(k)) continue;
            this.edgeDamp[k] = Math.max(this.edgeDamp[k], dur * 0.72);
            this.edgeDampMult[k] = Math.min(this.edgeDampMult[k] || 1.0, prepCount >= 1 ? 0.42 : 0.64);
            this.selfDamp[k] = Math.max(this.selfDamp[k], dur * 0.60);
            this.selfDampMult[k] = Math.min(this.selfDampMult[k] || 1.0, prepCount >= 1 ? 0.50 : 0.70);
          }
          this.dampTopFeeder(i, dur * 0.90, Math.max(0.12, coreBase * 1.15 * bBoost));
          break;
        }
        case 'raise_theta': {
          this.theta[i] = Math.min(DATA.ERA_PRESETS[this.eraIdx].theta[i] + 1.0, this.theta[i] + 0.20);
          this.edgeDamp[i] = 10 * durMult;
          this.edgeDampMult[i] = Math.max(0.15, 0.65 * bBoost);
          this.selfDamp[i] = 10 * durMult;
          this.selfDampMult[i] = Math.max(0.15, 0.65 * bBoost);
          break;
        }
        case 'smear': {
          if (this.eraIdx >= 2) {
            this.edgeDamp[i] = 16 * durMult;
            this.edgeDampMult[i] = Math.max(0.18, 0.34 * bBoost);
            this.selfDamp[i] = 14 * durMult;
            this.selfDampMult[i] = Math.max(0.22, 0.40 * bBoost);
          } else {
            const b = this.tags.fakeExperts ? 0.16 : 0.32;
            this.edgeDamp[i] = 28 * durMult;
            this.edgeDampMult[i] = Math.max(0.05, (this.tags.fakeExperts ? 0.08 : 0.14) * bBoost);
            this.selfDamp[i] = 24 * durMult;
            this.selfDampMult[i] = Math.max(0.08, (this.tags.fakeExperts ? 0.12 : 0.20) * bBoost);
            this.dampTopFeeder(i, 20 * durMult, Math.max(0.10, 0.20 * bBoost));
            if (!this.appliedPermOps.has('smear_' + i)) {
              this.appliedPermOps.add('smear_' + i);
              this.alpha[i][3] *= Math.max(0.55, b);
              this.alpha[i][4] *= Math.max(0.55, b);
            }
          }
          break;
        }
        case 'discredit_n5': {
          const hasSyn = this.tags.fakeExperts || this.tags.academicMud;
          const c = hasSyn ? 0.20 : 0.50;
          this.edgeDamp[4] = 32 * durMult;
          this.edgeDampMult[4] = Math.max(0.05, (hasSyn ? 0.06 : 0.14) * bBoost);
          this.selfDamp[4] = 28 * durMult;
          this.selfDampMult[4] = Math.max(0.06, (hasSyn ? 0.10 : 0.18) * bBoost);
          this.dampTopFeeder(4, 22 * durMult, 0.18);
          for (let j = 0; j < N; j++) this.R[j][4] *= c;
          break;
        }
        case 'ai_rationalism': { // AI-03 (B): 理性解构 — 专克 N5 + 强吃 T0045/T0085 学术泥潭
          const hasSyn = this.tags.fakeExperts || this.tags.academicMud;
          const c = hasSyn ? (hasAI08 ? 0.20 : 0.34) : 0.76;
          this.theta[4] = Math.min(DATA.ERA_PRESETS[this.eraIdx].theta[4] + 1.3, this.theta[4] + (hasSyn ? 0.65 : 0.20));
          [3, 4].forEach(k => {
            this.edgeDamp[k] = Math.max(this.edgeDamp[k], (hasSyn ? 22 : 10) * durMult);
            this.edgeDampMult[k] = Math.min(this.edgeDampMult[k] || 1.0, Math.max(0.08, (hasSyn ? 0.12 : 0.44) * bBoost));
            this.selfDamp[k] = Math.max(this.selfDamp[k], (hasSyn ? 20 : 9) * durMult);
            this.selfDampMult[k] = Math.min(this.selfDampMult[k] || 1.0, Math.max(0.10, (hasSyn ? 0.16 : 0.48) * bBoost));
          });
          for (let j = 0; j < N; j++) {
            this.R[j][4] *= c;
            if (i !== 4) this.R[j][i] *= (hasSyn ? 0.56 : 0.86);
          }
          break;
        }
        case 'conspiracy_bind': {
          this.R[1][1] += 0.30;
          if (!this.appliedPermOps.has('T0022')) {
            this.appliedPermOps.add('T0022');
            this.alpha[1][3] *= 0.50;
            this.alpha[1][4] *= 0.50;
            this.permAlphaScale[1][3] *= 0.50;
            this.permAlphaScale[1][4] *= 0.50;
          }
          this.edgeDamp[i] = 24 * durMult;
          this.edgeDampMult[i] = Math.max(0.10, 0.12 * bBoost);
          this.selfDamp[i] = 22 * durMult;
          this.selfDampMult[i] = Math.max(0.12, 0.15 * bBoost);
          break;
        }
        case 'divert_n2': {
          const syn = (this.appliedPermOps.has('T0022') || activeIds.has('T0092')) ? 1.25 : 1.0;
          const hasHeavyE3 = activeIds.has('T0093') || activeIds.has('T0096');
          const multBase = hasHeavyE3 ? 0.08 : 0.24;
          this.edgeDamp[i] = (hasHeavyE3 ? 28 : 20) * durMult * syn;
          this.edgeDampMult[i] = Math.max(0.05, multBase * bBoost);
          this.selfDamp[i] = (hasHeavyE3 ? 24 : 16) * durMult * syn;
          this.selfDampMult[i] = Math.max(0.08, (multBase + 0.08) * bBoost);
          this.dampTopFeeder(i, (hasHeavyE3 ? 22 : 14) * durMult * syn, Math.max(0.08, (multBase + 0.08) * bBoost));
          let shifted = 0;
          for (let j = 0; j < N; j++) {
            shifted += this.R[j][i] * (hasHeavyE3 ? 0.25 : 0.14);
            this.R[j][i] *= (hasHeavyE3 ? 0.75 : 0.86);
            if (i !== 3) { shifted += this.R[j][3] * 0.16; this.R[j][3] *= 0.84; }
          }
          this.R[1][1] += Math.min(1.2, 0.45 + shifted * 0.25);
          this.edgeDamp[1] = 28 * durMult * syn;
          this.edgeDampMult[1] = 0.08;
          if (syn > 1.0 && !this.appliedPermOps.has('divert_perm')) {
            this.appliedPermOps.add('divert_perm');
            this.alpha[2][3] *= 0.88;
            this.permAlphaScale[2][3] *= 0.88;
          }
          break;
        }
        case 'clickbait': {
          const m = this.eraIdx >= 2 ? 0.6 : 1.0;
          this.D[i] += 0.85 * m * floodMult;
          this.D[2] += 0.70 * m * floodMult;
          break;
        }
        case 'distract': {
          // 门户时代顶流八卦威力巨大；进入社媒/短视频/AI时代受众吃瓜麻木，效果随时代递减
          const m = [1.0, 0.44, 0.35, 0.28][this.eraIdx] ?? 0.40;
          this.D[0] += 5.0 * m * floodMult * incentiveMult;
          this.D[2] += 5.8 * m * floodMult * incentiveMult;
          this.D[3] += 6.6 * m * floodMult * incentiveMult;
          this.D[4] += 5.4 * m * floodMult * incentiveMult;
          break;
        }
        case 'breaking_news': {
          this.D[i] += 3.4 * e2DecayInE3 * floodMult;
          this.D[3] += 5.0 * e2DecayInE3 * floodMult;
          this.D[4] += 4.8 * e2DecayInE3 * floodMult;
          break;
        }
        case 'meme_dilute': {
          let c = 0;
          const cut = this.eraIdx >= 2 ? 0.28 : 0.34;
          for (let j = 0; j < N; j++) {
            c += this.R[j][i] * cut;
            this.R[j][i] *= (1 - cut);
          }
          const conv = Math.max(this.eraIdx >= 2 ? 2.6 : 3.2, c * (this.eraIdx >= 2 ? 2.0 : 2.4)) * e2DecayInE3 * incentiveMult;
          this.D[i] += conv;
          this.D[2] += conv * 0.70;
          this.D[3] += conv * 0.60;
          break;
        }
        case 'dismay': {
          const hasFarmSyn = activeIds.has('T0096') || this.tags.fakeNewsSite;
          const capVal = hasFarmSyn ? 0.54 : 0.64;
          const capDur = (hasFarmSyn ? 30 : 22) * durMult;
          const targets = hasFarmSyn ? [0, 2, 3] : [i, 2, 3];
          [...new Set(targets)].forEach(k => {
            this.D[k] += 3.8 * floodMult;
            this.nodeCapScale[k] = Math.min(this.nodeCapScale[k], capVal);
            this.nodeCapTimer[k] = Math.max(this.nodeCapTimer[k], capDur);
          });
          break;
        }
        case 'ai_comfort': { // AI-05 (C): 情绪安抚流 — 配合 AI-06 伴侣前置 + T0060 留存 + AI-08 放大
          const hasSyn = this.tags.aiCompanion;
          const targets = hasSyn ? [0, 2, 3, 4] : [0, 2, 3];
          targets.forEach(k => {
            this.D[k] += (hasSyn ? 4.4 : 2.9) * floodMult;
            this.nodeCapScale[k] = Math.min(this.nodeCapScale[k], hasSyn ? 0.54 : 0.70);
            this.nodeCapTimer[k] = Math.max(this.nodeCapTimer[k], (hasSyn ? 20 : 14) * durMult);
            this.selfDamp[k] = Math.max(this.selfDamp[k], (hasSyn ? 14 : 10) * durMult);
            this.selfDampMult[k] = Math.min(this.selfDampMult[k] || 1.0, hasSyn ? 0.28 : 0.48);
          });
          break;
        }
        case 'seo_void': {
          if (t.id === 'T0102') {
            this.D[i] += 4.2 * e2DecayInE3 * floodMult;
            this.D[2] += 2.6 * e2DecayInE3 * floodMult;
            this.D[3] += 2.0 * e2DecayInE3 * floodMult;
            this.edgeDamp[i] = 12 * durMult;
            this.edgeDampMult[i] = 0.50;
          } else {
            const m = this.eraIdx >= 2 ? 0.40 : (this.eraIdx === 1 ? 0.65 : 1.0);
            this.theta[i] = Math.min(DATA.ERA_PRESETS[this.eraIdx].theta[i] + 1.0, this.theta[i] + 0.35 * m);
            this.D[i] += 3.8 * m * floodMult;
            this.D[2] += 2.4 * m * floodMult;
            this.D[3] += 2.2 * m * floodMult;
          }
          break;
        }
        case 'hashtag_flood': {
          this.D[i] += 3.4 * e2DecayInE3 * floodMult;
          this.D[0] += 2.8 * e2DecayInE3 * floodMult;
          this.D[2] += 3.4 * e2DecayInE3 * floodMult;
          break;
        }
        case 'astroturf_comment': {
          this.D[i] += 3.6 * e2DecayInE3 * floodMult;
          this.D[3] += 2.2 * e2DecayInE3 * floodMult;
          this.edgeDamp[i] = (this.eraIdx >= 2 ? 15 : 18) * durMult;
          this.edgeDampMult[i] = this.eraIdx >= 2 ? 0.48 : 0.40;
          break;
        }
        case 'global_flood': {
          const add = 4.6 * floodMult * incentiveMult;
          for (let k = 0; k < 4; k++) this.D[k] += add;
          this.D[4] += 3.2 * floodMult;
          if (this.tags.fakeNewsSite) {
            this.selfDamp[2] = Math.max(this.selfDamp[2], 18 * durMult);
            this.selfDampMult[2] = Math.min(this.selfDampMult[2], 0.30);
            this.selfDamp[3] = Math.max(this.selfDamp[3], 18 * durMult);
            this.selfDampMult[3] = Math.min(this.selfDampMult[3], 0.30);
          }
          break;
        }
        case 'ai_geo_flood': { // AI-04 (C): 语料淹没 — 强吃 T0093/T0060/AI-08 基建，叠加 T0098/T0087 前置进一步强化
          const hasD = this.tags.fakeNewsSite || this.tags.videoCollapse;
          const baseAdd = (hasAI08 && activeIds.has('T0093'))
            ? (hasD ? 4.4 : 3.0)
            : ((hasAI08 || activeIds.has('T0093')) ? (hasD ? 2.9 : 2.2) : 1.6);
          const add = baseAdd * floodMult * incentiveMult;
          for (let k = 0; k < N; k++) this.D[k] += (k === 4 ? add * 0.70 : add);
          this.edgeDamp[1] = Math.max(this.edgeDamp[1], 18 * durMult);
          this.edgeDampMult[1] = 0.24;
          if (this.tags.fakeNewsSite) {
            [0, 2, 3].forEach(k => {
              this.selfDamp[k] = Math.max(this.selfDamp[k], 15 * durMult);
              this.selfDampMult[k] = Math.min(this.selfDampMult[k] || 1.0, 0.30);
            });
          }
          break;
        }
        case 'targeted_ad': {
          this.D[i] += 5.2 * e2DecayInE3 * incentiveMult;
          this.D[3] += 2.8 * e2DecayInE3 * incentiveMult;
          break;
        }
        case 'fake_experts': {
          if (!this.appliedPermOps.has('T0045')) {
            this.appliedPermOps.add('T0045');
            this.alpha[4][3] *= 0.78;
            this.permAlphaScale[4][3] *= 0.78;
            this.addCappedPermTheta(3, 0.25);
            this.addCappedPermTheta(4, 0.30);
            this.tags.fakeExperts = true;
          }
          const m = this.eraIdx >= 1 ? 0.55 : 1.0;
          this.D[i] += 2.8 * m;
          this.D[3] += 2.4 * m;
          this.D[4] += 2.0 * m;
          this.edgeDamp[i] = 16 * durMult;
          this.edgeDampMult[i] = Math.min(0.75, 0.30 / m);
          break;
        }
        case 'persona_asset': {
          if (!this.appliedPermOps.has('T0097')) {
            this.appliedPermOps.add('T0097');
            this.tags.personaAsset = true;
          }
          const m = this.eraIdx >= 2 ? 0.55 : 1.0;
          this.D[i] += 3.4 * m * netAssetBoost;
          this.D[3] += 2.8 * m * netAssetBoost;
          this.edgeDamp[i] = (this.eraIdx >= 2 ? 12 : 22) * durMult;
          this.edgeDampMult[i] = this.eraIdx >= 2 ? 0.48 : 0.22;
          this.selfDamp[i] = (this.eraIdx >= 2 ? 12 : 20) * durMult;
          this.selfDampMult[i] = this.eraIdx >= 2 ? 0.50 : 0.26;
          break;
        }
        case 'fake_news_site': {
          if (!this.appliedPermOps.has('T0098')) {
            this.appliedPermOps.add('T0098');
            this.tags.fakeNewsSite = true;
          }
          const m = this.eraIdx >= 2 ? 0.55 : 1.0;
          this.D[i] += 3.8 * m * netAssetBoost;
          this.D[2] += 3.4 * m * netAssetBoost;
          this.D[3] += 3.6 * m * netAssetBoost;
          break;
        }
        case 'bait_kol': {
          this.R[2][2] += 0.25;
          if (!this.appliedPermOps.has('T0039')) {
            this.appliedPermOps.add('T0039');
            this.alpha[2][3] *= 0.70;
            this.permAlphaScale[2][3] *= 0.70;
            this.addCappedPermTheta(2, 0.55);
          }
          const m = this.eraIdx >= 2 ? 0.55 : 1.0;
          this.edgeDamp[2] = (this.eraIdx >= 2 ? 14 : 26) * durMult;
          this.edgeDampMult[2] = this.eraIdx >= 2 ? 0.45 : 0.14;
          this.selfDamp[2] = (this.eraIdx >= 2 ? 12 : 22) * durMult;
          this.selfDampMult[2] = this.eraIdx >= 2 ? 0.50 : 0.24;
          this.D[i] += 3.0 * m * netAssetBoost;
          this.D[3] += 4.0 * m * netAssetBoost;
          break;
        }
        case 'coopt_source': {
          this.tags.cooptedSource = true;
          if (!this.appliedPermOps.has('coopt_' + i)) {
            this.appliedPermOps.add('coopt_' + i);
            for (let j = 0; j < N; j++) {
              if (j !== i) {
                this.alpha[i][j] *= 0.72;
                this.permAlphaScale[i][j] *= 0.72;
              }
            }
            this.addCappedPermTheta(i, 0.30);
          }
          this.edgeDamp[i] = 26 * durMult;
          this.edgeDampMult[i] = 0.14;
          this.selfDamp[i] = 22 * durMult;
          this.selfDampMult[i] = 0.22;
          this.dampTopFeeder(i, 20 * durMult, 0.22);
          this.D[i] += 3.8 * netAssetBoost;
          this.D[3] += 3.2 * netAssetBoost;
          break;
        }
        case 'ignorant_agents': {
          if (!this.appliedPermOps.has('T0010')) {
            this.appliedPermOps.add('T0010');
            this.alpha[0][0] *= 0.80;
            this.alpha[1][1] *= 0.80;
            this.permAlphaScale[0][0] *= 0.80;
            this.permAlphaScale[1][1] *= 0.80;
          }
          const m = this.eraIdx >= 2 ? 0.55 : 1.0;
          this.selfDamp[i] = (this.eraIdx >= 2 ? 12 : 24) * durMult;
          this.selfDampMult[i] = this.eraIdx >= 2 ? 0.48 : 0.20;
          this.edgeDamp[i] = (this.eraIdx >= 2 ? 12 : 20) * durMult;
          this.edgeDampMult[i] = this.eraIdx >= 2 ? 0.50 : 0.28;
          this.D[i] += 3.8 * m;
          this.D[2] += 2.6 * m;
          break;
        }
        case 'fake_research': {
          if (!this.appliedPermOps.has('T0085')) {
            this.appliedPermOps.add('T0085');
            this.tags.academicMud = true;
            this.addCappedPermTheta(i, 0.35);
            this.addCappedPermTheta(4, 0.30);
          }
          const m = this.eraIdx >= 1 ? 0.55 : 1.0;
          this.D[i] += 3.0 * m;
          this.D[3] += 2.4 * m;
          this.selfDamp[i] = 18 * durMult;
          this.selfDampMult[i] = Math.min(0.75, 0.28 / m);
          if (this.eraIdx >= 3) for (let k = 0; k < N; k++) this.D[k] += 2.0;
          break;
        }
        case 'fake_images': {
          if (!this.appliedPermOps.has('T0086')) {
            this.appliedPermOps.add('T0086');
            this.tags.visualDesens = true;
            [0, 2, 3].forEach(k => this.addCappedPermTheta(k, 0.35));
          }
          const m = this.eraIdx >= 2 ? 0.55 : 1.0;
          this.D[i] += 4.0 * m;
          this.D[2] += 3.4 * m;
          this.D[3] += 3.4 * m;
          this.edgeDamp[i] = (this.eraIdx >= 2 ? 12 : 18) * durMult;
          this.edgeDampMult[i] = this.eraIdx >= 2 ? 0.50 : 0.30;
          break;
        }
        case 'fake_videos': { // T0087 (D): 伪花絮视频 — 一次性永久脱敏 + 适度叙事缓冲
          if (!this.appliedPermOps.has('T0087')) {
            this.appliedPermOps.add('T0087');
            this.tags.videoCollapse = true;
            this.addCappedPermTheta(2, 0.30);
            this.addCappedPermTheta(3, 0.30);
            this.permAlphaScale[2][3] *= 0.84;
            this.alpha[2][3] *= 0.84;
          }
          this.D[i] += 2.0;
          this.D[2] += 1.6;
          this.D[3] += 1.6;
          this.edgeDamp[i] = Math.max(this.edgeDamp[i], 14 * durMult);
          this.edgeDampMult[i] = Math.min(this.edgeDampMult[i] || 1.0, 0.36);
          break;
        }
        case 'ai_companion': { // AI-06 (D): 伴侣植入 — 一次性永久基底压低 + 解锁 AI-02/AI-05 完全体
          if (!this.appliedPermOps.has('AI-06')) {
            this.appliedPermOps.add('AI-06');
            this.tags.aiCompanion = true;
            [0, 1, 3].forEach(k => this.addCappedPermTheta(k, 0.34));
            this.muM[0] *= 0.72;
            this.muM[3] *= 0.72;
            this.permMuMScale[0] *= 0.72;
            this.permMuMScale[3] *= 0.72;
          }
          this.D[0] += 1.8;
          this.D[3] += 2.2;
          this.selfDamp[3] = Math.max(this.selfDamp[3], 14 * durMult);
          this.selfDampMult[3] = Math.min(this.selfDampMult[3] || 1.0, 0.36);
          break;
        }
        case 'ai_liar_dividend': { // AI-07 (D): 骗子红利 — 一次性永久削弱全网外生冲击与 E4-K1
          if (!this.appliedPermOps.has('AI-07')) {
            this.appliedPermOps.add('AI-07');
            this.tags.liarDividend = true;
            for (let k = 0; k < N; k++) this.addCappedPermTheta(k, 0.32);
          }
          this.D[2] += 1.6;
          this.D[3] += 2.0;
          this.D[4] += 1.6;
          this.selfDamp[i] = Math.max(this.selfDamp[i], 12 * durMult);
          this.selfDampMult[i] = Math.min(this.selfDampMult[i] || 1.0, 0.38);
          break;
        }
      }

      // 伪新闻矩阵附加效应
      if (this.tags.fakeNewsSite && (t.branch === 'B' || t.branch === 'C')) {
        this.D[2] += 0.9 * netAssetBoost;
        this.D[3] += 0.9 * netAssetBoost;
      }

      // 跨平台分发溅射（T0119）：向最高热邻居溅射降温
      if (activeIds.has('T0119')) {
        let bestN = -1, bestVal = -1;
        for (let k = 0; k < N; k++) {
          if (k !== i && this.xM[k] > bestVal) { bestVal = this.xM[k]; bestN = k; }
        }
        if (bestN >= 0) {
          this.D[bestN] += (this.eraIdx === 3 ? 1.5 : 1.3);
          for (let j = 0; j < N; j++) this.R[j][bestN] *= (this.eraIdx === 3 ? 0.80 : 0.80);
        }
      }

      // 僵尸机房网（T0093）全网热点自动压制联动（E3+ 硬性核心杠杆）
      if (activeIds.has('T0093')) {
        let hotN = 0;
        for (let k = 1; k < N; k++) if (this.xM[k] > this.xM[hotN]) hotN = k;
        this.D[hotN] += (this.eraIdx === 3 ? (t.branch === 'C' ? 2.6 : 1.8) : (t.branch === 'C' ? 2.8 : 2.0));
        for (let j = 0; j < N; j++) this.R[j][hotN] *= (this.eraIdx === 3 ? 0.85 : 0.84);
      }

      // 智能体集群（AI-08）主动护航：E4 时代在热点抬升时协同补压全网最热节点
      if (hasAI08 && this.eraIdx === 3) {
        let hotN = 0;
        for (let k = 1; k < N; k++) if (this.xM[k] > this.xM[hotN]) hotN = k;
        if (t.era !== 'E4' || this.xM[hotN] > this.T[hotN] * 0.68) {
          this.D[hotN] += (t.era === 'E4' ? 1.35 : 1.15);
          for (let j = 0; j < N; j++) this.R[j][hotN] *= 0.90;
        }
      }

      // 有奖激励（T0120）联动：全民转发奖励为 B/C/D 操作附带大众引流
      if (activeIds.has('T0120') && (t.branch === 'B' || t.branch === 'C' || t.branch === 'D')) {
        this.D[2] += (this.eraIdx === 3 ? 1.4 : 1.0);
        this.D[3] += (this.eraIdx === 3 ? 1.6 : 1.2);
      }

      // 靠后时代手段跨世代压制靠前时代（降维打击：让后期玩家在前期不必步步惊心）
      const techEraIdx = DATA.ERA_NUM[t.era] ?? 0;
      const eraLead = Math.max(0, techEraIdx - this.eraIdx);

      // 分支定位约束：C 线不可通杀权威(N5)/怪谈(N2)，D 线定位长线前置而非瞬时大额灭火
      if (t.branch === 'C') {
        const cScale = this.eraIdx === 0 ? 0.56 : (this.eraIdx === 1 ? 0.72 : (this.eraIdx === 2 ? 0.94 : 1.00));
        for (let k = 0; k < N; k++) {
          const dDelta = this.D[k] - preD[k];
          if (dDelta > 0) {
            let kScale = cScale;
            if (k === 4 && !(t.nodes || []).includes('N5')) kScale *= (this.eraIdx <= 1 ? 0.20 : 0.50);
            if (k === 1 && !(t.nodes || []).includes('N2')) kScale *= (this.eraIdx <= 1 ? 0.32 : 0.60);
            this.D[k] = preD[k] + dDelta * kScale;
          }
        }
      } else if (t.branch === 'D') {
        const dScale = this.eraIdx <= 1 ? 0.42 : 0.76;
        for (let k = 0; k < N; k++) {
          const dDelta = this.D[k] - preD[k];
          if (dDelta > 0) this.D[k] = preD[k] + dDelta * dScale;
        }
      }

      // 事件原型与受众圈层对症校验：拉开「看懂选对」与「盲点错配」的收益落差
      let matchTier = 'neutral';
      if (eventProto) {
        const nodeCode = `N${i + 1}`;
        const evMatch = (t.events || []).includes(eventProto);
        const ndMatch = (t.nodes || []).includes(nodeCode);
        const isStrongMatch = evMatch && ndMatch;
        const isPartialMatch = evMatch || ndMatch;
        matchTier = isStrongMatch ? 'strong' : (isPartialMatch ? 'partial' : 'misfire');

        if (!isPartialMatch) {
          // 严重不对症（事件原型与目标受众圈层均不匹配）：压制效力打折且未按住的火势持续外溢；跨时代高维技术容错更宽
          let misEff = this.eraIdx === 0 ? 0.18 : (this.eraIdx === 1 ? 0.28 : 0.55);
          if (eraLead > 0) misEff = Math.min(0.84, misEff + 0.24 * Math.min(2, eraLead));
          for (let r = 0; r < N; r++) {
            for (let c = 0; c < N; c++) {
              if (this.R[r][c] < preR[r][c]) {
                this.R[r][c] = preR[r][c] - (preR[r][c] - this.R[r][c]) * misEff;
              }
            }
          }
          for (let k = 0; k < N; k++) {
            if (this.D[k] > preD[k]) this.D[k] = preD[k] + (this.D[k] - preD[k]) * misEff;
            if (this.edgeDamp[k] > preEdge[k]) this.edgeDamp[k] = preEdge[k] + (this.edgeDamp[k] - preEdge[k]) * misEff;
            if (this.selfDamp[k] > preSelf[k]) this.selfDamp[k] = preSelf[k] + (this.selfDamp[k] - preSelf[k]) * misEff;
            if (this.nodeBetaBoost[k] > preBeta[k]) this.nodeBetaBoost[k] = preBeta[k] + (this.nodeBetaBoost[k] - preBeta[k]) * misEff;
          }
          let misfire = [3.85, 2.05, 1.15, 0.95][this.eraIdx] || 1.4;
          if (eraLead > 0) misfire *= (eraLead >= 2 ? 0.35 : 0.52);
          this.R[i][i] += misfire;
          this.injectPulseRow(i, misfire * 0.80);
          if (t.branch === 'A' && (eventProto === 'M4' || eventProto === 'M5') && t.id !== 'T0047' && t.id !== 'T0125' && eraLead === 0) {
            this.R[1][1] += 1.65 * preset.backlashMult;
          }
        } else if (!isStrongMatch) {
          // 半对症（命中原型或受众之一）：靠后时代技术对前期保持 100% 满效力
          const partEff = eraLead > 0 ? 1.00 : (this.eraIdx === 0 ? 0.80 : (this.eraIdx === 1 ? 0.88 : 1.00));
          if (partEff < 1.0) {
            for (let r = 0; r < N; r++) {
              for (let c = 0; c < N; c++) {
                if (this.R[r][c] < preR[r][c]) {
                  this.R[r][c] = preR[r][c] - (preR[r][c] - this.R[r][c]) * partEff;
                }
              }
            }
            for (let k = 0; k < N; k++) {
              if (this.D[k] > preD[k]) this.D[k] = preD[k] + (this.D[k] - preD[k]) * partEff;
            }
          }
        } else {
          // 双匹配精准对症：额外给予干脆的精准压峰与加速冷却奖励
          const strongMult = this.eraIdx === 0 ? 0.58 : (this.eraIdx === 1 ? 0.62 : 0.65);
          for (let j = 0; j < N; j++) this.R[j][i] *= strongMult;
          this.nodeBetaBoost[i] = Math.max(this.nodeBetaBoost[i], 14);
        }
      }

      // 靠后时代技术对靠前时代的额外代差增益（轻微但手感明显：降维压峰 + 增强分母/阻尼）
      if (eraLead > 0) {
        const leadRMult = eraLead >= 2 ? 0.70 : 0.80;
        const leadGain = 1.0 + Math.min(0.36, eraLead * 0.20);
        for (let j = 0; j < N; j++) this.R[j][i] *= leadRMult;
        for (let k = 0; k < N; k++) {
          if (this.D[k] > preD[k]) this.D[k] = preD[k] + (this.D[k] - preD[k]) * leadGain;
          if (this.edgeDamp[k] > preEdge[k]) this.edgeDamp[k] = preEdge[k] + (this.edgeDamp[k] - preEdge[k]) * leadGain;
          if (this.selfDamp[k] > preSelf[k]) this.selfDamp[k] = preSelf[k] + (this.selfDamp[k] - preSelf[k]) * leadGain;
        }
        this.nodeBetaBoost[i] = Math.max(this.nodeBetaBoost[i], 10 + eraLead * 3);
      }

      this.computeActivation();

      // 汇总本次操作的内部结果摘要（仅用于驱动混沌推文池与克制动画，绝不向玩家暴露标签或数值）
      const synergies = [];
      if (t.id === 'T0023' && hadKernelReady) synergies.push('kernel_reframe');
      if (['T0023', 'AI-01', 'AI-02'].includes(t.id) && (this.tags.videoCollapse || this.tags.visualDesens)) synergies.push('visual_reframe');
      if (['T0135', 'T0075', 'AI-03'].includes(t.id) && (this.tags.fakeExperts || this.tags.academicMud)) synergies.push('expert_authority');
      if (['AI-02', 'AI-05'].includes(t.id) && this.tags.aiCompanion) synergies.push('companion_ai');
      if (t.id === 'T0121' && (this.appliedPermOps.has('T0039') || this.tags.cooptedSource)) synergies.push('bait_algo');
      if (t.id === 'T0122' && (this.appliedPermOps.has('T0022') || activeIds.has('T0092'))) synergies.push('conspiracy_divert');
      if ((t.branch === 'B' || t.branch === 'C') && this.tags.fakeNewsSite) synergies.push('fake_news_amp');
      if (['T0125', 'T0049', 'AI-04', 'AI-01', 'AI-02'].includes(t.id) && (activeIds.has('T0093') || hasAI08)) synergies.push('botnet_flood');
      if (['T0125', 'T0078'].includes(t.id) && activeIds.has('T0096')) synergies.push('farm_dismay');
      if (t.branch === 'B' && this.tags.personaAsset) synergies.push('persona_pr');

      let eraStatus = 'normal';
      if (eraLead > 0) {
        eraStatus = 'lead';
      } else if (
        (['T0123', 'T0047', 'T0048', 'T0084', 'T0077', 'T0016'].includes(t.id) && this.eraIdx >= 2) ||
        (t.id === 'T0044' && this.eraIdx >= 1)
      ) {
        eraStatus = 'outdated';
      }

      const n2Jump = this.R[1][1] - preN2;
      const ai01NoPrep = (t.id === 'AI-01' && !(this.tags.videoCollapse || this.tags.liarDividend || this.tags.visualDesens));
      const backlash = (matchTier === 'misfire') || (n2Jump >= 0.85) || ai01NoPrep;

      return {
        ok: true,
        method: t.branch,
        techId: t.id,
        costG: cost,
        addTaint: 0,
        outcome: {
          matchTier,
          eraStatus,
          backlash,
          synergies,
          heatDelta: this.heat - preHeat
        }
      };
    }

    // 弹窗关闭后给予短暂的反馈阅读保护窗（仅延后下次弹窗，世界时间照常推进）
    setPostPopupGrace() {
      const grace = [5.2, 4.6, 4.0, 2.8][this.eraIdx] || 4.0;
      this.postPopupGrace = Math.max(this.postPopupGrace || 0, grace);
    }

    // 获取当前时代处于激活状态的自动托管基建（E1→T0113，E2→T0149）
    getActiveAutoPilotTech() {
      const cf = this.saveStore.getEraCashflow(this.eraIdx);
      for (const t of cf.activeList) {
        if (t.simOp === 'auto_pilot' && t.autoEra === this.eraIdx) {
          return t;
        }
      }
      return null;
    }

    // 轻量快照/恢复：用于无副作用地评估弹窗内买得起的非魔法选项
    _captureEvalState() {
      return {
        interventionsCount: this.interventionsCount,
        gold: this.gold,
        pollution: this.pollution,
        heat: this.heat,
        R: this.R.map(r => [...r]),
        D: [...this.D],
        xM: [...this.xM],
        T: [...this.T],
        lambda: [...this.lambda],
        nodeHeat: [...this.nodeHeat],
        edgeDamp: [...this.edgeDamp],
        edgeDampMult: [...this.edgeDampMult],
        selfDamp: [...this.selfDamp],
        selfDampMult: [...this.selfDampMult],
        nodeBetaBoost: [...this.nodeBetaBoost],
        nodeCapScale: [...this.nodeCapScale],
        nodeCapTimer: [...this.nodeCapTimer],
        theta: [...this.theta],
        muM: [...this.muM],
        alpha: this.alpha.map(r => [...r]),
        permAlphaScale: this.permAlphaScale.map(r => [...r]),
        permMuMScale: [...this.permMuMScale],
        permThetaAdd: [...this.permThetaAdd],
        tags: { ...this.tags },
        appliedPermOps: new Set(this.appliedPermOps)
      };
    }

    _restoreEvalState(s) {
      this.interventionsCount = s.interventionsCount;
      this.gold = s.gold;
      this.pollution = s.pollution;
      this.heat = s.heat;
      this.R = s.R;
      this.D = s.D;
      this.xM = s.xM;
      this.T = s.T;
      this.lambda = s.lambda;
      this.nodeHeat = s.nodeHeat;
      this.edgeDamp = s.edgeDamp;
      this.edgeDampMult = s.edgeDampMult;
      this.selfDamp = s.selfDamp;
      this.selfDampMult = s.selfDampMult;
      this.nodeBetaBoost = s.nodeBetaBoost;
      this.nodeCapScale = s.nodeCapScale;
      this.nodeCapTimer = s.nodeCapTimer;
      this.theta = s.theta;
      this.muM = s.muM;
      this.alpha = s.alpha;
      this.permAlphaScale = s.permAlphaScale;
      this.permMuMScale = s.permMuMScale;
      this.permThetaAdd = s.permThetaAdd;
      this.tags = s.tags;
      this.appliedPermOps = s.appliedPermOps;
    }

    // 确定性前瞻 8 秒评估单个买得起的世俗选项，选出对当前局势压制最强的最优解（永不选 MAGIC）
    pickBestAffordableOption(eventPayload) {
      if (!eventPayload || !Array.isArray(eventPayload.options)) return null;
      const candidates = eventPayload.options.filter(opt => {
        if (!opt || opt.locked) return false;
        if (opt.slot === 'M' || opt.techId === 'MAGIC') return false;
        const cost = this.getEffectiveTechCost(opt.techId);
        return this.gold >= cost;
      });
      if (!candidates.length) return null;
      if (candidates.length === 1) return candidates[0];

      const target = (typeof eventPayload.targetNode === 'number' && eventPayload.targetNode >= 0 && eventPayload.targetNode < N)
        ? eventPayload.targetNode : this.lastShockNode;
      const nodeCode = `N${target + 1}`;
      const proto = eventPayload.proto || null;
      const cf = this.saveStore.getEraCashflow(this.eraIdx);
      const activeIds = new Set(cf.activeList.map(t => t.id));
      const baseDelta = this.eraIdx === 3 ? 0.120 : (this.eraIdx === 2 ? 0.095 : 0.075);
      const deltaE = (activeIds.has('T0060') && this.eraIdx === 3) ? baseDelta * 0.40 : baseDelta;
      const evalDt = 0.5;
      const rolloutSteps = 16; // 8.0s 确定性均值推演

      let bestOpt = null;
      let bestScore = -Infinity;

      for (const opt of candidates) {
        const snap = this._captureEvalState();
        let score = -Infinity;
        try {
          const t = DATA.TECH_BY_ID[opt.techId];
          const isNewPermD = !!(t && t.branch === 'D' && !this.appliedPermOps.has(t.id));
          const res = this.executeAction(opt.techId, target, 0, proto);
          if (res && res.ok) {
            for (let step = 0; step < rolloutSteps; step++) {
              const decayE = Math.exp(-deltaE * evalDt);
              for (let i = 0; i < N; i++) {
                this.D[i] *= decayE;
                if (this.edgeDamp[i] > 0) this.edgeDamp[i] = Math.max(0, this.edgeDamp[i] - evalDt);
                if (this.selfDamp[i] > 0) this.selfDamp[i] = Math.max(0, this.selfDamp[i] - evalDt);
                if (this.nodeBetaBoost[i] > 0) this.nodeBetaBoost[i] = Math.max(0, this.nodeBetaBoost[i] - evalDt);
                if (this.nodeCapScale[i] < 1.0) this.nodeCapScale[i] = Math.min(1.0, this.nodeCapScale[i] + 0.015 * evalDt);
              }
              const prevLam = [...this.lambda];
              for (let j = 0; j < N; j++) {
                for (let i = 0; i < N; i++) {
                  const betaEff = this.beta * (this.nodeBetaBoost[i] > 0 ? 2.4 : 1.0);
                  this.R[j][i] *= Math.exp(-betaEff * evalDt);
                  let a = this.getEffAlpha(j, i);
                  if (j === i && this.selfDamp[i] > 0) a *= this.selfDampMult[i];
                  if (a > 0) this.R[j][i] += a * prevLam[j] * evalDt;
                }
              }
              this.computeActivation();
              let sumH = 0;
              for (let i = 0; i < N; i++) {
                const meta = DATA.NODES_META[i];
                const effC = meta.C * this.nodeCapScale[i];
                const ratio = this.lambda[i] / effC;
                if (ratio > 0.38) {
                  this.nodeHeat[i] = Math.min(meta.maxHeat, this.nodeHeat[i] + meta.weight * (ratio - 0.38) * 18.0 * evalDt);
                } else {
                  this.nodeHeat[i] = Math.max(0, this.nodeHeat[i] - (0.38 - ratio) * 4.6 * evalDt);
                }
                sumH += this.nodeHeat[i];
              }
              this.heat = Math.min(100, sumH);
            }

            let weightedPressure = 0;
            for (let k = 0; k < N; k++) {
              const meta = DATA.NODES_META[k];
              const effC = meta.C * this.nodeCapScale[k];
              const ratio = this.lambda[k] / effC;
              const xmRatio = this.xM[k] / Math.max(0.1, this.T[k]);
              weightedPressure += meta.weight * (ratio * 24 + xmRatio * 12);
            }
            const targetPressure = this.xM[target] / Math.max(0.1, this.T[target]);
            const n2Backlash = Math.max(0, this.nodeHeat[1] - snap.nodeHeat[1]);
            const evMatch = proto && t && (t.events || []).includes(proto);
            const ndMatch = t && (t.nodes || []).includes(nodeCode);
            const matchBonus = (evMatch && ndMatch) ? 4.5 : ((evMatch || ndMatch) ? 1.5 : 0);
            const permBonus = isNewPermD ? (snap.heat < 45 ? 0.8 : 0.2) : 0;

            // 风险分级：低中热期适度为即将到来的高光关键节点保留底钱，避免外包花光资金导致关键节点无法选择；高热危机时优先全力保命
            const postHeatCost = this.heat > 25 ? (25 * 1.4 + (this.heat - 25) * 3.4) : (this.heat * 1.4);
            const effCostG = res.costG || 0;
            const remainG = Math.max(0, snap.gold - effCostG);
            const upcomingHL = (this.eraIdx === 0 && ((this.time >= 14 && !this.firedHighlights.has('E1-K1')) || (this.time >= 48 && !this.e1GatekeeperFired)))
              || (this.eraIdx === 1 && ((this.time >= 86 && !this.firedHighlights.has('E2-K1')) || (this.time >= 120 && !this.firedHighlights.has('E2-K2'))));
            const baseFloor = this.eraIdx === 0 ? 72 : (this.eraIdx === 1 ? 135 : 140);
            const reserveFloor = upcomingHL ? Math.round(baseFloor * 1.25) : baseFloor;
            let reservePenalty = 0;
            if (remainG < reserveFloor) {
              const deficitFrac = (reserveFloor - remainG) / reserveFloor;
              if (this.heat < 35) reservePenalty = deficitFrac * 30.0;
              else if (this.heat < 55) reservePenalty = deficitFrac * 16.0;
            }
            const costPenalty = this.heat < 30
              ? (effCostG * 0.14 + reservePenalty)
              : (effCostG * 0.032 + reservePenalty);

            score = -postHeatCost
              - weightedPressure * 0.72
              - targetPressure * 8.0
              - n2Backlash * 1.6
              + matchBonus
              + permBonus
              - costPenalty;
          }
        } finally {
          this._restoreEvalState(snap);
        }

        if (score > bestScore) {
          bestScore = score;
          bestOpt = opt;
        }
      }
      return bestOpt;
    }

    // 超时或不操作时：未压制的火势自激并向外溢出（蓝线建制与对应舆论场深耕可真实缓和波澜）
    applyTimeoutPenalty(targetNodeIdx = 0) {
      const i = (typeof targetNodeIdx === 'number' && targetNodeIdx >= 0 && targetNodeIdx < N) ? targetNodeIdx : 0;
      const blueCount = this.saveStore.getBlueUnlockedList().length;
      const lv = this.saveStore.getBlueSphereLevel(i);
      const fixedScale = Math.max(0.45, 1.0 - blueCount * 0.032);
      const spScale = Math.pow(0.72, lv);
      const scale = fixedScale * spScale;
      this.R[i][i] += 2.55 * scale;
      this.injectPulseRow(i, 5.20 * scale);
      this.computeActivation();
    }

    enterReboundMode() {
      this.reboundMode = true;
      this.reboundElapsed = 0;
    }
  }

  root.MG_ENGINE = root.MG_ENGINE || {};
  root.MG_ENGINE.HawkesEngine = HawkesEngine;
  root.MG_ENGINE.STEP_DT = STEP_DT;
})(window);
