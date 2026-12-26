/* 《魔法少女的终结》Galgame 演出编排器（主游戏与文字工作台共用）
 * 统一将 16 段剧本编译为：立绘差分 + 表情切换 + 关键 CG + 克制动画，彻底消除括号占位演出
 */
(function (root) {
  const ASSETS = {
    sprites: {
      protag: {
        guard: 'assets/sprites/protag_guard.png',
        charge: 'assets/sprites/protag_charge.png',
        phone: 'assets/sprites/protag_phone.png',
        silhouette: 'assets/sprites/protag_silhouette.png'
      },
      qb: {
        normal: 'assets/sprites/qb_normal.png',
        confused: 'assets/sprites/qb_confused.png',
        smug: 'assets/sprites/qb_smug.png',
        silhouette: 'assets/sprites/qb_silhouette.png'
      }
    },
    cgs: {
      breakdown_purple: 'assets/cg/cg_breakdown_purple.jpg',
      easter_tear: 'assets/cg/cg_easter_tear.jpg'
    },
    titleBg: {
      day: 'assets/cg/title_bg.jpg',
      night: 'assets/cg/title_bg_night.jpg'
    },
    highlightThumbs: {
      'E1-K1': 'assets/thumbs/thumb_e1_k1_station.jpg',
      'E1-K2': 'assets/thumbs/thumb_e1_k2_tv.jpg',
      'E2-K1': 'assets/thumbs/thumb_dashcam.jpg',
      'E2-K2': 'assets/thumbs/thumb_e2_k2_archive.jpg',
      'E3-K1': 'assets/thumbs/thumb_e3_k1_plaza.jpg',
      'E4-K1': 'assets/thumbs/thumb_e4_k1_subway.jpg',
      'E4-K2': 'assets/thumbs/thumb_e4_k2_haze.jpg'
    }
  };

  function parseRawTextToLines(rawText) {
    return String(rawText || '')
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean)
      .map(line => {
        const m = line.match(/^【([^】]+)】[：:]?\s*(.*)$/);
        if (m) return { kind: 'line', speaker: m[1].trim(), text: m[2].trim() };
        if (/^[（(].*[）)]$/.test(line)) {
          return { kind: 'stage', speaker: '', text: line.replace(/^[（(]|[）)]$/g, '').trim() };
        }
        return { kind: 'note', speaker: '', text: line };
      });
  }

  function extractSpoken(lines) {
    return (lines || []).filter(l => l && l.kind === 'line' && l.text);
  }

  function makeBeat(speaker, text, cfg) {
    return Object.assign({
      kind: 'line',
      speaker: speaker || '',
      text: text || '',
      protag: null,
      qb: null,
      cg: null,
      protagAnim: '',
      qbAnim: '',
      fx: '',
      silentBeat: false,
      waitMs: 0
    }, cfg || {});
  }

  /**
   * 编译任意脚本 ID（tab_sc_01 ~ tab_sc_16）或特化桥段为 Galgame 舞台分镜
   * @param {string} scriptId
   * @param {Array|string} source - 已解析 lines 数组或脚本文本
   * @param {Object} opts - { part: 'all'|'entry'|'leave'|'breakdown', reason: 'manual'|... }
   */
  function compileScript(scriptId, source, opts = {}) {
    const rawLines = Array.isArray(source) ? source : parseRawTextToLines(source);
    const spoken = extractSpoken(rawLines);
    const part = opts.part || 'all';

    // 默认返回结构
    const result = {
      backdrop: 'main', // 'main' (虚化推文界面) | 'tech' (虚化升级界面)
      dateBadge: '',
      choiceText: '继续',
      allowSkip: true,
      beats: []
    };

    if (scriptId === 'breakdown_r1') {
      const txt = typeof source === 'string' && source.trim()
        ? source.trim()
        : '一道紫光冲破云层。你所有的魔力都失控溢了出去——这一刻，整座城市都抬头看见了。';
      result.backdrop = 'main';
      result.dateBadge = opts.dateBadge || '2004年夜空';
      result.choiceText = opts.choiceText || '退回晶壁之外';
      result.beats = [
        makeBeat('旁白', txt, { cg: 'breakdown_purple', fx: 'purple_flash' })
      ];
      return result;
    }

    if (scriptId === 'tab_sc_01') {
      result.backdrop = 'main';
      result.dateBadge = '2004年初夏';
      result.choiceText = opts.choiceText || '拒绝契约';
      result.beats = spoken.map((l, idx) => {
        const t = l.text;
        const sp = l.speaker;
        if (idx === 0) {
          return makeBeat(sp, t, { qb: 'normal', qbAnim: 'enter', fx: 'glitch' });
        }
        if (idx === 1) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'normal', protagAnim: 'enter' });
        }
        if (idx === 2) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'normal' });
        }
        if (/看这里/.test(t)) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'normal', qbAnim: 'nod' });
        }
        if (/签订契约/.test(t)) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'normal' });
        }
        if (/^qb[？?]?$/i.test(t)) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'normal', protagAnim: 'recoil' });
        }
        if (/你认识我/.test(t)) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'confused', qbAnim: 'nod' });
        }
        if (/魔炮展开/.test(t)) {
          return makeBeat(sp, t, { protag: 'charge', qb: 'confused', protagAnim: 'charge_pulse', fx: 'charge_glow' });
        }
        if (/等等/.test(t)) {
          return makeBeat(sp, t, { protag: 'charge', qb: 'confused', qbAnim: 'shake' });
        }
        if (/魔法来自人们/.test(t)) {
          return makeBeat(sp, t, { protag: 'charge', qb: 'confused' });
        }
        if (/多说无益/.test(t)) {
          return makeBeat(sp, t, { protag: 'charge', qb: 'confused', protagAnim: 'charge_pulse', fx: 'charge_glow' });
        }
        if (/先溜了/.test(t)) {
          return makeBeat(sp, t, { protag: 'charge', qb: 'confused', qbAnim: 'portal_out' });
        }
        return makeBeat(sp, t, { protag: 'guard', qb: 'normal' });
      });
      return result;
    }

    if (scriptId === 'tab_sc_02') {
      result.backdrop = 'tech';
      result.dateBadge = '✦ 晶壁之外';
      result.choiceText = part === 'leave' ? '回到 2004 年' : '开始整备';
      const rawText = typeof source === 'string'
        ? source
        : rawLines.map(x => x.text).join('\n');
      const mManual = rawText.match(/若一周目为主动手动重置[^【\n]*【主角】([^\n）]+)/);
      const manualOverride = mManual ? mManual[1].trim() : '一旦魔法少女的存在变成世界常识，世界意识就会诞生。';

      if (part === 'leave') {
        const leaveLine = spoken.find(l => /再来一次/.test(l.text));
        result.beats = [
          makeBeat('主角', leaveLine ? leaveLine.text : '那么，再来一次。', { protag: 'guard', protagAnim: 'enter' })
        ];
        return result;
      }

      const entryLines = (part === 'entry')
        ? spoken.filter(l => !(l.speaker === '主角' && /再来一次/.test(l.text)))
        : spoken;
      result.beats = entryLines.map((l, idx) => {
        let txt = l.text;
        if (opts.reason === 'manual' && /应该是魔法少女的存在变成世界常识/.test(txt)) {
          txt = manualOverride;
        }
        return makeBeat(l.speaker, txt, {
          protag: 'guard',
          protagAnim: idx === 0 ? 'enter' : ''
        });
      });
      return result;
    }

    if (scriptId === 'tab_sc_03') {
      result.backdrop = 'main';
      result.dateBadge = '彩蛋：世界外的祈愿';
      result.choiceText = '~End~ · 返回标题';
      result.allowSkip = false;
      result.beats = spoken.map((l, idx) => {
        const sp = l.speaker;
        const t = l.text;
        if (sp === '主角' || idx === 0) {
          return makeBeat(sp, t, { cg: 'easter_tear', fx: 'tear_shake' });
        }
        if (sp.toLowerCase() === 'qb') {
          return makeBeat(sp, t, { cg: 'easter_tear', qb: 'confused', qbAnim: 'shake' });
        }
        return makeBeat('旁白', t, { cg: null, protag: null, qb: null, fx: 'whiteout_beam' });
      });
      return result;
    }

    if (scriptId === 'tab_sc_04') {
      result.backdrop = 'main';
      result.dateBadge = '2004年初夏';
      result.choiceText = '低头点亮手机屏幕';
      result.beats = spoken.map((l, idx) => {
        const t = l.text;
        if (idx === 0) {
          return makeBeat(l.speaker, t, { protag: 'phone', qb: 'normal', protagAnim: 'enter', qbAnim: 'enter' });
        }
        if (/这个世界需要你/.test(t)) {
          return makeBeat(l.speaker, t, { protag: 'phone', qb: 'confused', protagAnim: 'phone_glint', qbAnim: 'nod' });
        }
        if (/Hello|Bonjour|看得到我吗/i.test(t)) {
          return makeBeat(l.speaker, t, { protag: 'phone', qb: 'confused', qbAnim: 'shake' });
        }
        if (idx === spoken.length - 1) {
          return makeBeat(l.speaker, t, { protag: 'phone', qb: 'confused', protagAnim: 'phone_glint', qbAnim: 'drift_out' });
        }
        return makeBeat(l.speaker, t, { protag: 'phone', qb: 'confused' });
      });
      return result;
    }

    if (scriptId === 'tab_sc_05') {
      result.backdrop = 'tech';
      result.dateBadge = '✦ 晶壁之外';
      if (part === 'leave') {
        const leaveLine = spoken.find(l => /再来一次/.test(l.text));
        result.choiceText = '回到 2004 年';
        result.beats = [
          makeBeat('主角', leaveLine ? leaveLine.text : '那么，再来一次。', { protag: 'guard', protagAnim: 'enter' })
        ];
        return result;
      }
      const list = part === 'entry'
        ? spoken.filter(l => !/再来一次/.test(l.text))
        : spoken;
      result.choiceText = '开始整备';
      result.beats = list.map((l, idx) => makeBeat(l.speaker, l.text, {
        protag: 'guard',
        protagAnim: idx === 0 ? 'enter' : ''
      }));
      return result;
    }

    if (scriptId === 'tab_sc_06') {
      result.backdrop = 'main';
      result.dateBadge = '2004年初夏';
      result.choiceText = '低头点亮手机屏幕';
      result.beats = spoken.map((l, idx) => {
        const t = l.text;
        const sp = l.speaker;
        if (idx === 0) {
          return makeBeat(sp, t, { protag: 'phone', qb: 'normal', protagAnim: 'enter', qbAnim: 'enter' });
        }
        if (idx === 1) {
          return makeBeat(sp, t, { protag: 'phone', qb: 'normal', protagAnim: 'phone_glint' });
        }
        if (idx === 2) {
          return makeBeat(sp, t, { protag: 'phone', qb: 'confused', qbAnim: 'nod' });
        }
        if (idx === spoken.length - 1) {
          // 主角说完 skip 后淡出，右上留 QB 疑惑微晃
          return makeBeat(sp, t, { protag: 'phone', qb: 'confused', protagAnim: 'fade_out', qbAnim: 'shake' });
        }
        return makeBeat(sp, t, { protag: 'phone', qb: 'confused' });
      });
      return result;
    }

    if (scriptId === 'tab_sc_07') {
      if (part === 'leave') {
        result.backdrop = 'tech';
        result.dateBadge = '✦ 晶壁之外';
        result.choiceText = '回到 2004 年';
        const line = spoken[0];
        result.beats = [
          makeBeat('主角', line ? line.text : '再来一次。', { protag: 'guard', protagAnim: 'enter' })
        ];
        return result;
      }
      // 开始新周目：QB 沉默出现、沉默消失（纯默片无对话框无括号）
      result.backdrop = 'main';
      result.dateBadge = '2004年初夏';
      result.choiceText = '点亮手机屏幕';
      result.beats = [
        makeBeat('', '', { qb: 'normal', qbAnim: 'silent_visit', silentBeat: true, waitMs: 1850 })
      ];
      return result;
    }

    if (scriptId === 'tab_sc_08') {
      result.backdrop = 'tech';
      result.dateBadge = '✦ 晶壁之外';
      result.choiceText = '整理记忆与工具';
      result.beats = spoken.map((l, idx) => makeBeat(l.speaker, l.text, {
        protag: idx === 1 ? 'phone' : 'guard',
        protagAnim: idx === 0 ? 'enter' : 'phone_glint'
      }));
      return result;
    }

    if (scriptId === 'tab_sc_10') {
      result.backdrop = 'main';
      result.dateBadge = '第三幕：弥天大谎';
      result.choiceText = '低头点亮手机屏幕';
      result.beats = spoken.map((l, idx) => {
        const sp = l.speaker;
        const t = l.text;
        const isLast = idx === spoken.length - 1;
        if (idx === 0) {
          return makeBeat(sp, t, { protag: 'phone', qb: 'smug', protagAnim: 'enter', qbAnim: 'enter' });
        }
        if (sp === '主角') {
          return makeBeat(sp, t, { protag: 'phone', qb: 'smug', protagAnim: 'phone_glint' });
        }
        if (isLast) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'smug', qbAnim: 'portal_out' });
        }
        if (/必要之物/.test(t)) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'smug', qbAnim: 'nod' });
        }
        return makeBeat(sp, t, { protag: 'phone', qb: 'smug' });
      });
      return result;
    }

    if (scriptId === 'tab_sc_12') {
      result.backdrop = 'tech';
      if (part === 'leave') {
        const leaveLine = spoken.find(l => l.speaker === '主角' && /再来一次/.test(l.text));
        result.dateBadge = '✦ 晶壁之外';
        result.choiceText = '回到 2004 年';
        result.beats = [
          makeBeat('主角', leaveLine ? leaveLine.text : '再来一次。', { protag: 'silhouette', protagAnim: 'enter' })
        ];
        return result;
      }
      result.dateBadge = '✦ 2032年 晶壁之外';
      result.choiceText = '或许，还有另一条路？';
      const entryLines = part === 'entry'
        ? spoken.filter(l => !(l.speaker === '主角' && /^再来一次/.test(l.text)))
        : spoken;
      result.beats = entryLines.map((l, idx) => {
        const isLast = idx === entryLines.length - 1;
        if (l.speaker === '主角' && /^再来一次/.test(l.text)) {
          return makeBeat(l.speaker, l.text, { protag: 'silhouette', qb: null, protagAnim: 'enter' });
        }
        if (idx === 0) {
          return makeBeat(l.speaker, l.text, { protag: 'guard', qb: 'smug', protagAnim: 'recoil', qbAnim: 'enter' });
        }
        if (/你已经死了/.test(l.text) || (isLast && l.speaker.toLowerCase() === 'qb')) {
          return makeBeat(l.speaker, l.text, { protag: 'guard', qb: 'smug', qbAnim: 'portal_out' });
        }
        return makeBeat(l.speaker, l.text, { protag: 'guard', qb: 'smug', qbAnim: idx === 2 ? 'nod' : '' });
      });
      return result;
    }

    if (scriptId === 'tab_sc_13') {
      result.backdrop = 'main';
      result.dateBadge = '第四幕：天气：霾';
      result.choiceText = '继续';
      const beats = [];
      let qbIsSil = false;
      rawLines.forEach((l) => {
        if (l.kind === 'stage') {
          if (/主角剪影沉默/.test(l.text)) {
            beats.push(makeBeat('主角', '……', { protag: 'silhouette', qb: 'smug', protagAnim: 'nod' }));
          } else if (/qb剪影/.test(l.text)) {
            qbIsSil = true;
          }
          return;
        }
        if (l.kind !== 'line') return;
        const first = beats.length === 0;
        if (qbIsSil) {
          beats.push(makeBeat(l.speaker, l.text, {
            protag: 'silhouette',
            qb: 'silhouette',
            qbAnim: 'enter'
          }));
        } else {
          beats.push(makeBeat(l.speaker, l.text, {
            protag: 'silhouette',
            qb: 'smug',
            protagAnim: first ? 'enter' : '',
            qbAnim: first ? 'enter' : (/有一首诗/.test(l.text) ? 'nod' : '')
          }));
        }
      });
      result.beats = beats;
      return result;
    }

    if (scriptId === 'tab_sc_14') {
      result.backdrop = 'main';
      result.dateBadge = '✦ 终幕：风起于青萍之末';
      result.choiceText = '~Fin~';
      result.allowSkip = false;
      result.beats = spoken.map((l, idx) => makeBeat(l.speaker, l.text, {
        protag: null,
        qb: null,
        fx: idx === spoken.length - 1 ? 'starlight_soft' : ''
      }));
      return result;
    }

    if (scriptId === 'tab_sc_15') {
      result.backdrop = 'tech';
      result.dateBadge = '✦ 晶壁之外';
      result.choiceText = '整理记忆与工具';
      result.beats = spoken.map((l, idx) => {
        const sp = l.speaker;
        const t = l.text;
        if (idx === 0) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'normal', protagAnim: 'enter', qbAnim: 'nod' });
        }
        if (idx === 1) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'normal', protagAnim: 'recoil' });
        }
        if (/魔物们的救世主/.test(t)) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'confused', qbAnim: 'shake' });
        }
        if (/碗还没刷/.test(t) || idx === spoken.length - 1) {
          return makeBeat(sp, t, { protag: 'guard', qb: 'confused', qbAnim: 'drift_out' });
        }
        return makeBeat(sp, t, { protag: 'guard', qb: 'normal' });
      });
      return result;
    }

    if (scriptId === 'tab_sc_16') {
      result.backdrop = 'tech';
      result.dateBadge = '✦ 晶壁之外';
      result.choiceText = '整理记忆与工具';
      result.beats = spoken.map((l, idx) => {
        const sp = l.speaker;
        const isLast = idx === spoken.length - 1;
        if (idx === 0) {
          return makeBeat(sp, l.text, { protag: 'guard', qb: 'smug', protagAnim: 'enter', qbAnim: 'enter' });
        }
        if (sp === '主角') {
          return makeBeat(sp, l.text, { protag: 'guard', qb: 'smug', protagAnim: 'recoil' });
        }
        if (isLast) {
          return makeBeat(sp, l.text, { protag: 'guard', qb: 'smug', qbAnim: 'fade_out' });
        }
        return makeBeat(sp, l.text, { protag: 'guard', qb: 'smug' });
      });
      return result;
    }

    // 兜底：未知文稿直接转对话拍（过滤掉括号）
    result.beats = spoken.map((l, idx) => makeBeat(l.speaker, l.text, {
      protag: 'guard',
      qb: l.speaker.toLowerCase() === 'qb' ? 'normal' : null,
      protagAnim: idx === 0 ? 'enter' : ''
    }));
    return result;
  }

  root.MG_CHOREO = {
    ASSETS,
    parseRawTextToLines,
    compileScript,
    makeBeat
  };
})(window);
