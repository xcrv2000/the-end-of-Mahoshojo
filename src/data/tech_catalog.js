/* 《魔法少女的终结》核心技术图谱（73 项红蓝双阶段）+ 5 分钟时代经济与霍克斯参数表 */
(function (root) {
  root.MG_DATA = root.MG_DATA || {};

  // 时代时间分布（5 分钟 = 300 秒：80 / 80 / 80 / 60s；2004.06.01 → 2026.12.31）
  const ERA_TIMELINE = [
    { idx: 0, code: 'E1', name: '门户与论坛时代',   startSec: 0,   endSec: 80,  startYear: 2004, startMonth: 6, startDay: 1,  endYear: 2009, endMonth: 12, endDay: 31 },
    { idx: 1, code: 'E2', name: '移动社交时代',     startSec: 80,  endSec: 160, startYear: 2010, startMonth: 1, startDay: 1,  endYear: 2015, endMonth: 12, endDay: 31 },
    { idx: 2, code: 'E3', name: '短视频与算法时代', startSec: 160, endSec: 240, startYear: 2016, startMonth: 1, startDay: 1,  endYear: 2021, endMonth: 12, endDay: 31 },
    { idx: 3, code: 'E4', name: '生成式 AI 时代',   startSec: 240, endSec: 300, startYear: 2022, startMonth: 1, startDay: 1,  endYear: 2026, endMonth: 12, endDay: 31 }
  ];
  const RUN_DURATION_SEC = 300;

  // 8 段时代情报曲线（6-12-20-30-42-56-76-90，对齐 80/80/80/60s 半程与终点）
  const INTEL_SEGMENTS = [
    { label: 'E1前', start: 0,   end: 40,  gain: 6,  flavor: '你记住了明天的彩票开奖号与几支短线异动。' },
    { label: 'E1后', start: 40,  end: 80,  gain: 12, flavor: '你记住了老城区动迁地段与早期抢手域名。' },
    { label: 'E2前', start: 80,  end: 120, gain: 20, flavor: '你记住了今后三年的股市起伏与移动风口。' },
    { label: 'E2后', start: 120, end: 160, gain: 30, flavor: '你记住了几家即将改变社交格局的初创公司。' },
    { label: 'E3前', start: 160, end: 200, gain: 42, flavor: '你记住了未来五年的监管与平台流量大潮。' },
    { label: 'E3后', start: 200, end: 240, gain: 56, flavor: '你记住了短视频消费周期与舆论变现密码。' },
    { label: 'E4前', start: 240, end: 270, gain: 76, flavor: '你记住了算力与大模型爆发前夜的关键押注。' },
    { label: 'E4后', start: 270, end: 300, gain: 90, flavor: '你把整整一代人的时代脉搏尽数刻进了记忆。' }
  ];

  // 第四幕（天气：霾 · 蓝线解锁后）专属 8 段「带回的未来情报」文案
  const ACT4_INTEL_SEGMENTS = [
    { label: 'E1前', start: 0,   end: 40,  flavor: '你记住了老街巷口每一盏坏掉的路灯，和放学路上总爱多看两眼天空的学生。' },
    { label: 'E1后', start: 40,  end: 80,  flavor: '你记住了晚报总编室熬夜校稿的灯光，和那些愿意把事情问清楚的普通读者。' },
    { label: 'E2前', start: 80,  end: 120, flavor: '你记住了暴雨夜里拼车回家的人群，和楼下那家总留着一盏灯的面馆。' },
    { label: 'E2后', start: 120, end: 160, flavor: '你记住了广场上随手转发前犹豫的那三秒，和几份认真核对过时间的旧笔记。' },
    { label: 'E3前', start: 160, end: 200, flavor: '你记住了短视频狂欢背后很快散去的热度，和公园里安静散步的街坊。' },
    { label: 'E3后', start: 200, end: 240, flavor: '你记住了算法停转之后依然留在生活里的声音，和那些肯替陌生人撑一把伞的人。' },
    { label: 'E4前', start: 240, end: 270, flavor: '你记住了灰霾笼罩的城市里，依然有人在草地市集、旧书摊和夜风中认真生活。' },
    { label: 'E4后', start: 270, end: 300, flavor: '走完一整代人的二十二年，你终于记住了比遮掩更长久的东西。' }
  ];

  // 四时代自动资金盘（收紧跨时代资金流，迫使玩家结合性价比与 E 线维持费进行预算管理）
  const ERA_ECON_CONFIG = [
    { idx: 0, code: 'E1', name: '门户时代',     baseInit: 55,  stepInit: 12, baseRate: 3.00, stepRate: 0.52, maxLv: 5 },
    { idx: 1, code: 'E2', name: '移动社媒',     baseInit: 105, stepInit: 20, baseRate: 11.2, stepRate: 0.75, maxLv: 5 },
    { idx: 2, code: 'E3', name: '短视频与算法', baseInit: 155, stepInit: 30, baseRate: 22.2, stepRate: 1.50, maxLv: 5 },
    { idx: 3, code: 'E4', name: '生成式 AI',    baseInit: 210, stepInit: 40, baseRate: 34.8, stepRate: 2.30, maxLv: 5 }
  ];

  const ERA_NUM = { E1: 0, E2: 1, E3: 2, E4: 3, Act3: 4 };

  // 5 社群幕后参数（永不向玩家展示任何名称或数值）
  const NODES_META = [
    { id: 0, code: 'N1', weight: 0.14, maxHeat: 22, C: 2.2 },
    { id: 1, code: 'N2', weight: 0.03, maxHeat: 12, C: 2.4 },
    { id: 2, code: 'N3', weight: 0.20, maxHeat: 30, C: 2.8 },
    { id: 3, code: 'N4', weight: 0.30, maxHeat: 55, C: 3.2 },
    { id: 4, code: 'N5', weight: 0.45, maxHeat: 60, C: 2.6 }
  ];

  // 四时代霍克斯基准参数（E1 已完成双稳态与四通道校准；E2~E4 beta 单调顺延待后续逐时代精调）
  const ERA_PRESETS = [
    {
      eraCode: 'E1', backlashMult: 1.0, beta: 0.135, p: 2.8,
      muM: [0.43, 0.30, 0.13, 0.07, 0.022],
      muE: [1.15, 0.90, 1.45, 1.95, 2.30],
      theta: [1.18, 1.13, 1.60, 2.10, 2.90],
      alpha: [
        [0.34, 0.22, 0.30, 0.16, 0.01],
        [0.04, 0.38, 0.08, 0.01, 0.00],
        [0.09, 0.08, 0.26, 0.44, 0.16],
        [0.07, 0.05, 0.12, 0.22, 0.14],
        [0.10, 0.05, 0.20, 0.36, 0.24]
      ]
    },
    {
      eraCode: 'E2', backlashMult: 1.8, beta: 0.132, p: 2.55,
      muM: [0.48, 0.34, 0.23, 0.15, 0.038],
      muE: [1.10, 0.90, 1.38, 1.84, 2.30],
      theta: [1.13, 1.09, 1.47, 1.97, 2.75],
      alpha: [
        [0.38, 0.27, 0.37, 0.20, 0.04],
        [0.06, 0.43, 0.14, 0.03, 0.01],
        [0.16, 0.12, 0.36, 0.50, 0.26],
        [0.14, 0.09, 0.24, 0.32, 0.22],
        [0.17, 0.08, 0.30, 0.48, 0.30]
      ]
    },
    {
      eraCode: 'E3', backlashMult: 2.3, beta: 0.124, p: 2.47,
      muM: [0.58, 0.42, 0.34, 0.25, 0.07],
      muE: [1.08, 0.88, 1.30, 1.74, 2.22],
      theta: [1.06, 1.06, 1.34, 1.82, 2.60],
      alpha: [
        [0.53, 0.33, 0.47, 0.27, 0.06],
        [0.07, 0.51, 0.21, 0.05, 0.02],
        [0.25, 0.17, 0.51, 0.62, 0.36],
        [0.20, 0.12, 0.34, 0.43, 0.31],
        [0.21, 0.09, 0.35, 0.55, 0.37]
      ]
    },
    {
      eraCode: 'E4', backlashMult: 2.8, beta: 0.104, p: 2.30,
      muM: [0.80, 0.58, 0.54, 0.42, 0.15],
      muE: [1.08, 0.88, 1.24, 1.64, 2.08],
      theta: [0.96, 0.96, 1.18, 1.60, 2.36],
      alpha: [
        [0.60, 0.40, 0.54, 0.34, 0.10],
        [0.08, 0.58, 0.28, 0.08, 0.03],
        [0.32, 0.22, 0.60, 0.76, 0.48],
        [0.26, 0.16, 0.42, 0.54, 0.40],
        [0.28, 0.13, 0.44, 0.68, 0.48]
      ]
    }
  ];

  // 73 项红蓝双阶段技术总表（含纯玩家视角的瘟疫公司风描述，严禁泄露任何公式或节点编号）
  const TECHS = [
    // ==================== 红方 A 线：删控工具 (7) ====================
    {
      id: 'T0123', name: '硬删帖', branch: 'A', era: 'E1', intel: 2, costG: 55, upkeep: 0,
      prev: [], next: ['T0047', 'T0048', 'T0124'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3'], events: ['M1', 'M2'], simOp: 'censor',
      playerDesc: '直接抹除刚冒头的目击原帖。在门户与千吧年代立竿见影，但在人人爱截图存证的时代，越删越像心里有鬼。',
      playerHint: '早期高效，中后期易引发好事者截图反扑'
    },
    {
      id: 'T0047', name: '强力封控', branch: 'A', era: 'E1', intel: 4, costG: 90, upkeep: 0,
      prev: ['T0123'], next: [], synFrom: [], synTo: [],
      nodes: ['N3', 'N4', 'N5'], events: ['M3', 'M5'], simOp: 'heavy_censor',
      playerDesc: '以版块维护或应急核查名义成片清扫讨论与撤播。能强行按住大场面，却会留下最刺眼的空白。',
      playerHint: '开销高昂，容易在隐秘角落滋生持久阴谋论'
    },
    {
      id: 'T0048', name: '施压逼删', branch: 'A', era: 'E1', intel: 3, costG: 60, upkeep: 0,
      prev: ['T0123'], next: [], synFrom: [], synTo: [],
      nodes: ['N1', 'N4'], events: ['M1'], simOp: 'self_cut',
      playerDesc: '发函警告或私下劝删，让目击者自己关掉原帖。在短视频时代若被当事人反拍挂网，反而会引来更大围观。',
      playerHint: '直击发帖源头，后期存在被反挂风险'
    },
    {
      id: 'T0124', name: '规则举报', branch: 'A', era: 'E2', minDrawEra: 0, intel: 6, costG: 55, upkeep: 0,
      prev: ['T0123'], next: ['T0125'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3'], events: ['M1', 'M2', 'M4'], simOp: 'soft_censor',
      playerDesc: '借用社区公约与侵权条款让原帖体面下架。看起来像平台正常执法，大大缓解围观者的逆反心理。',
      playerHint: '更温和低廉的删帖升级，反扑明显减轻'
    },
    {
      id: 'T0125', name: '阴影过滤', branch: 'A', era: 'E3', intel: 44, costG: 255, upkeep: 0,
      prev: ['T0124'], next: ['T0121'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3'], events: ['M2', 'M4'], simOp: 'shadowban',
      playerDesc: '不再留下刺眼的 404——发帖者以为一切照常，但那条画面永远不会再被推送到陌生人的屏幕前。',
      playerHint: '零删帖痕迹，令热度迅速自然冷却'
    },
    {
      id: 'T0121', name: '算法降权', branch: 'A', era: 'E3', intel: 66, costG: 335, upkeep: 0,
      prev: ['T0125'], next: ['AI-01'], synFrom: [], synTo: [],
      nodes: ['N3'], events: ['M2', 'M3'], simOp: 'algo_down',
      playerDesc: '悄悄掐断热榜与推荐流的分发阀，让爆款切片困在极小流量池里无声腐烂。',
      playerHint: '克制短视频与营销号搬运的主力手段'
    },
    {
      id: 'AI-01', name: '语义篡改', branch: 'A', era: 'E4', intel: 94, costG: 500, upkeep: 0,
      prev: ['T0121'], next: [], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M1', 'M2', 'M3'], simOp: 'ai_semantic_rewrite',
      playerDesc: '在视频上传转码的一瞬间静默润色画面与字幕，把夜空里的粉光无痕改写成商场霓虹或防汛探照灯。',
      playerHint: '需配合智能体集群与假图/假花絮脱敏前置方能不露破绽'
    },

    // ==================== 红方 B 线：公关话术 (12) ====================
    {
      id: 'T0084', name: '旧图嫁接', branch: 'B', era: 'E1', intel: 2, costG: 15, upkeep: 0,
      prev: [], next: ['T0044'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3'], events: ['M1', 'M2'], simOp: 'cut_light',
      playerDesc: '找几张几年前的片场或灯展旧照混进评论区，宣称“这图早就辟谣过”。成本极低，但后期极易被识图工具戳穿。',
      playerHint: '极低开销，短视频时代后容易被打假反噬'
    },
    {
      id: 'T0044', name: '提前歪曲', branch: 'B', era: 'E1', intel: 3, costG: 26, upkeep: 0,
      prev: ['T0084'], next: ['T0023'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2'], events: ['M1'], simOp: 'cut_edge',
      playerDesc: '趁传言还没成形，抢先放出几个真假参半的添油加醋版本，让路人一眼觉得整件事荒诞不可信。',
      playerHint: '适合在风波刚起时先手降温'
    },
    {
      id: 'T0023', name: '商业认领', branch: 'B', era: 'E2', minDrawEra: 0, intel: 8, costG: 205, upkeep: 0,
      prev: ['T0044'], next: ['T0042'], synFrom: ['T0086', 'T0087', 'T0042'], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M1', 'M3'], simOp: 'reframe',
      playerDesc: '买通手游官博、商圈或剧组顺水推舟认领特效宣发。只要看起来像商业广告，普通人看一眼就会划走。',
      playerHint: '商业合作费高昂，与假图/假花絮配合时可几乎彻底截断外溢'
    },
    {
      id: 'T0042', name: '一粒真话', branch: 'B', era: 'E2', minDrawEra: 0, intel: 12, costG: 152, upkeep: 0,
      prev: ['T0023'], next: ['AI-02'], synFrom: [], synTo: ['T0023'],
      nodes: ['N4', 'N5'], events: ['M3', 'M5'], simOp: 'kernel_truth',
      playerDesc: '大方承认“当时确实有异常闪光”，再顺理成章归因于电路故障或演出测试，为下一次公关铺就极高可信度。',
      playerHint: '能让下一次公关定性的压制效果翻倍持久'
    },
    {
      id: 'AI-02', name: '定制辟谣', branch: 'B', era: 'E4', intel: 116, costG: 390, upkeep: 0,
      prev: ['T0042'], next: [], synFrom: ['AI-06', 'T0086'], synTo: [],
      nodes: ['N1', 'N3', 'N4', 'N5'], events: ['M2', 'M3', 'M5'], simOp: 'ai_personalized',
      playerDesc: '按每个人的兴趣画像生成量身定做的辟谣理由，让不同圈层的人各自心满意足地不再追问。',
      playerHint: '强力阻断跨圈扩散，高度依赖虚拟伴侣/假花絮前置与智能体集群'
    },
    {
      id: 'T0040', name: '苛求实证', branch: 'B', era: 'E1', intel: 2, costG: 18, upkeep: 0,
      prev: [], next: ['T0079'], synFrom: [], synTo: [],
      nodes: ['N2', 'N4', 'N5'], events: ['M1', 'M2'], simOp: 'raise_theta',
      playerDesc: '在评论区反复追问“清晰原图在哪、气象记录在哪”，用极苛刻的举证门槛把围观者劝回观望态。',
      playerHint: '早期低成本抬高怀疑门槛，面对高清多机位会吃力'
    },
    {
      id: 'T0079', name: '分化内耗', branch: 'B', era: 'E2', minDrawEra: 0, intel: 7, costG: 45, upkeep: 0,
      prev: ['T0040'], next: ['T0135'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3'], events: ['M2', 'M4'], simOp: 'cut_edge',
      playerDesc: '故意把评论区引向无关的阵营争吵与互相挑刺。只要圈内忙着互喷，就没人有空把消息往外扩散。',
      playerHint: '极低开销，以圈内争吵换取外部风平浪静'
    },
    {
      id: 'T0135', name: '抹黑发声者', branch: 'B', era: 'E2', minDrawEra: 0, intel: 10, costG: 132, upkeep: 0,
      prev: ['T0079'], next: ['T0075'], synFrom: ['T0045'], synTo: [],
      nodes: ['N3', 'N5'], events: ['M3', 'M5'], simOp: 'smear',
      playerDesc: '挑出发声大号或博主的旧黑料与蹭流量动机，让公众的注意力从“有没有光”转向“这人是不是想红”。',
      playerHint: '专攻意见领袖，若早年铺过假专家则威力大增'
    },
    {
      id: 'T0075', name: '群嘲权威', branch: 'B', era: 'E2', minDrawEra: 0, intel: 12, costG: 240, upkeep: 0,
      prev: ['T0135'], next: ['AI-03'], synFrom: ['T0045', 'T0085'], synTo: [],
      nodes: ['N5'], events: ['M5'], simOp: 'discredit_n5',
      playerDesc: '当正经学者或权威媒体下场时，顺势把严肃调查引导成“砖家又来博眼球”。',
      playerHint: '公关开销高昂，若曾动用过假专家或假研究则触发毁灭性连携'
    },
    {
      id: 'AI-03', name: '理性解构', branch: 'B', era: 'E4', intel: 128, costG: 420, upkeep: 0,
      prev: ['T0075', 'T0122'], next: [], synFrom: ['T0045', 'T0085'], synTo: [],
      nodes: ['N4', 'N5'], events: ['M5'], simOp: 'ai_rationalism',
      playerDesc: '数秒内合成滴水不漏的物理模拟视频与证伪长文，用压倒性的“科学体面”令严肃质疑无功而返。',
      playerHint: '专克后期权威实锤，高度依赖假专家/假研究前置连携'
    },
    {
      id: 'T0022', name: '捆绑怪谈', branch: 'B', era: 'E1', intel: 4, costG: 30, upkeep: 0,
      prev: [], next: ['T0122'], synFrom: [], synTo: [],
      nodes: ['N2'], events: ['M2', 'M4'], simOp: 'conspiracy_bind',
      playerDesc: '把真实目击故意和地心人、外星基地绑在同一个帖子里，让普通市民一听就当成荒诞猎奇一笑置之。',
      playerHint: '本局持久隔绝怪谈圈向外破圈，代价是怪谈区更热闹'
    },
    {
      id: 'T0122', name: '引流孤岛', branch: 'B', era: 'E3', minDrawEra: 1, intel: 46, costG: 160, upkeep: 0,
      prev: ['T0022'], next: ['AI-03'], synFrom: [], synTo: [],
      nodes: ['N3', 'N4', 'N2'], events: ['M3', 'M4'], simOp: 'divert_n2',
      playerDesc: '把追问真相的较真网友悄悄导流进冷门小站与加密小群，让他们关起门来彼此印证，不再打扰大街上的普通人。',
      playerHint: '将大众热度安全收纳进低影响力的封闭小圈子'
    },

    // ==================== 红方 C 线：引流泛洪 (13) ====================
    {
      id: 'T0016', name: '震惊标题党', branch: 'C', era: 'E1', intel: 2, costG: 20, upkeep: 0,
      prev: [], next: ['T0077'], synFrom: [], synTo: [],
      nodes: ['N3', 'N4'], events: ['M2', 'M3'], simOp: 'clickbait',
      playerDesc: '撒出一批夸张猎奇的生活八卦和养生标题，快速抢走门户首页的点击注意力。',
      playerHint: '前期便宜顺手，后期读者看腻后效果打折'
    },
    {
      id: 'T0077', name: '顶流八卦', branch: 'C', era: 'E1', intel: 3, costG: 68, upkeep: 0,
      prev: ['T0016'], next: ['T0068'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M3', 'M4'], simOp: 'distract',
      playerDesc: '买通热榜放出一桩劲爆娱乐恋情或绯闻，瞬间拉走全网目光——至少在大家把瓜吃完之前。',
      playerHint: '买瓜压榜成本不菲，见效极快但退潮后旧事容易翻红'
    },
    {
      id: 'T0068', name: '借势热点', branch: 'C', era: 'E2', minDrawEra: 0, intel: 9, costG: 100, upkeep: 0,
      prev: ['T0077'], next: ['T0115'], synFrom: [], synTo: [],
      nodes: ['N4', 'N5'], events: ['M5', 'M6'], simOp: 'breaking_news',
      playerDesc: '顺着当天真实的财经、体育或民生大新闻推波助澜，用更贴近钱包与日常的话题自然覆盖奇闻。',
      playerHint: '性价比极高，能顺带冲淡严肃媒体的追问'
    },
    {
      id: 'T0115', name: '玩梗稀释', branch: 'C', era: 'E2', minDrawEra: 0, intel: 9, costG: 62, upkeep: 0,
      prev: ['T0068'], next: ['T0078'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M1', 'M2', 'M4'], simOp: 'meme_dilute',
      playerDesc: '把紧张的目击视频迅速剪成鬼畜、表情包与搞笑二创。当一件事变得好笑时，就没人愿意认真相信它了。',
      playerHint: '轻量低成本，将危险热度直接转化为无害的娱乐欢笑'
    },
    {
      id: 'T0078', name: '制造倦怠', branch: 'C', era: 'E3', minDrawEra: 1, intel: 52, costG: 205, upkeep: 0,
      prev: ['T0115'], next: ['AI-05'], synFrom: [], synTo: [],
      nodes: ['N3', 'N4'], events: ['M4', 'M6'], simOp: 'dismay',
      playerDesc: '铺天盖地灌入同质化的反转吵架与信息噪音，让人刷到麻木、只想关掉屏幕去睡觉。',
      playerHint: '强行压低大众讨论精力，但氛围颇为压抑'
    },
    {
      id: 'AI-05', name: '多巴胺投喂', branch: 'C', era: 'E4', intel: 98, costG: 350, upkeep: 0,
      prev: ['T0078'], next: [], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M4', 'M6'], simOp: 'ai_comfort',
      playerDesc: '顺着每个人的疲惫与弱点，用算法精准灌入低门槛爽剧、猎奇切片与即时刺激，把多余的焦虑和好奇心一起麻痹在刷不完的推荐流里。',
      playerHint: '专克后期集体许愿与焦虑蔓延，配合伴侣植入与全天候运维威力翻倍'
    },
    {
      id: 'T0046', name: '搜索占坑', branch: 'C', era: 'E1', intel: 3, costG: 48, upkeep: 0,
      prev: [], next: ['T0015'], synFrom: [], synTo: [],
      nodes: ['N2', 'N3', 'N4'], events: ['M2', 'M3'], simOp: 'seo_void',
      playerDesc: '用大量旅游攻略与商演广告词条占满地名搜索结果首页，让好奇搜索的人什么也翻不到。',
      playerHint: '稳定抬高搜寻门槛，后期演进为检索投毒'
    },
    {
      id: 'T0015', name: '劫持词条', branch: 'C', era: 'E2', intel: 6, costG: 92, upkeep: 0,
      prev: ['T0046'], next: ['T0102'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3'], events: ['M2', 'M3'], simOp: 'hashtag_flood',
      playerDesc: '把正在升温的话题标签里塞满抽奖、探店和宠物打卡，点进去根本看不见原本的目击图。',
      playerHint: '精准洗广场，阻断热搜冲榜'
    },
    {
      id: 'T0102', name: '抢占真空', branch: 'C', era: 'E2', minDrawEra: 0, intel: 8, costG: 70, upkeep: 0,
      prev: ['T0015'], next: ['T0116'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3'], events: ['M1'], simOp: 'seo_void',
      playerDesc: '在冷门新词刚冒头的那几分钟内抢先把全网百科与问答填满平淡解释，不留一点想象空间。',
      playerHint: '在突发目击初期抢占先机效果最佳'
    },
    {
      id: 'T0116', name: '热评控评', branch: 'C', era: 'E2', intel: 9, costG: 112, upkeep: 0,
      prev: ['T0102'], next: ['T0049'], synFrom: ['T0039'], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M1', 'M2', 'M3'], simOp: 'astroturf_comment',
      playerDesc: '第一时间把前排高赞评论铺满“路过看个乐”“明显是广告”，给所有新点进来的路人先入为主定调。',
      playerHint: '兼顾洗刷视线与压制转发欲望'
    },
    {
      id: 'T0049', name: '全域泛洪', branch: 'C', era: 'E3', intel: 70, costG: 470, upkeep: 0,
      prev: ['T0116', 'T0018'], next: ['AI-04'], synFrom: ['T0098'], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M3', 'M4', 'M6'], simOp: 'global_flood',
      playerDesc: '砸下重金向全平台倾泻铺天盖地的美食、宠物与搞笑内容，把危险画面埋进信息洪流最底层。',
      playerHint: '极烧钱的全域灭火器，配合机器人网威力倍增'
    },
    {
      id: 'AI-04', name: '语料淹没', branch: 'C', era: 'E4', intel: 110, costG: 240, upkeep: 0,
      prev: ['T0049'], next: [], synFrom: ['T0098'], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M3', 'M4', 'M6'], simOp: 'ai_geo_flood',
      playerDesc: '秒级生成百万篇荒诞续写与伪科普并灌入检索源，把唯一一段真实原片淹死在无边无际的合成海洋里。',
      playerHint: '生成式时代高性价比批量泛洪，需依托伪新闻矩阵与机房/智能体基建发挥全力'
    },
    {
      id: 'T0018', name: '定向广告', branch: 'C', era: 'E2', intel: 8, costG: 220, upkeep: 0,
      prev: [], next: ['T0049'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M1', 'M2', 'M3', 'M4'], simOp: 'targeted_ad',
      playerDesc: '干脆利落花钱买断正在发烫那块圈层的开屏与信息流广告位，没有任何副作用。',
      playerHint: '硬广买断造价不菲，但稳定可靠零反噬'
    },

    // ==================== 红方 D 线：长线布局 (11) ====================
    {
      id: 'T0045', name: '假专家', branch: 'D', era: 'E1', intel: 4, costG: 58, upkeep: 0,
      prev: [], next: ['T0097'], synFrom: [], synTo: ['T0075', 'T0135', 'AI-03'],
      nodes: ['N4', 'N5'], events: ['M2', 'M5'], simOp: 'fake_experts',
      playerDesc: '请几个满嘴跑火车的所谓专家上台胡说八道。观众越讨厌专家，日后真学者站出来说话就越没人信。',
      playerHint: '长线埋雷：为日后瓦解权威发声埋下伏笔'
    },
    {
      id: 'T0097', name: '权威人设', branch: 'D', era: 'E2', minDrawEra: 0, intel: 10, costG: 178, upkeep: 0,
      prev: ['T0045'], next: ['T0098', 'T0039', 'T0010'], synFrom: [], synTo: ['T0023', 'T0075'],
      nodes: ['N3', 'N4', 'N5'], events: ['M2', 'M3'], simOp: 'persona_asset',
      playerDesc: '平时认认真真做气象和摄影科普、攒足路人缘的大号，关键时刻只要发一句“这是光学误判”就能顶千军万马。',
      playerHint: '前期投入高，本局持久大幅降低后续所有公关话术开销'
    },
    {
      id: 'T0039', name: '钓鱼翻车', branch: 'D', era: 'E2', minDrawEra: 0, intel: 13, costG: 142, upkeep: 0,
      prev: ['T0097'], next: ['T0100'], synFrom: [], synTo: ['T0116'],
      nodes: ['N3'], events: ['M2', 'M3'], simOp: 'bait_kol',
      playerDesc: '故意给猎奇营销号喂一份带破绽的假目击料，等他们高调转发后再当众打假，彻底砸碎这批账号的公信力。',
      playerHint: '短痛换长治：本局永久削弱营销号的煽动能力'
    },
    {
      id: 'T0100', name: '收编信源', branch: 'D', era: 'E3', minDrawEra: 1, intel: 60, costG: 395, upkeep: 0,
      prev: ['T0039'], next: ['AI-06'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4', 'N5'], events: ['M3', 'M5'], simOp: 'coopt_source',
      playerDesc: '用商业合作与长期赞助悄然收编本地最有公信力的真实账号与频道，让它们在关键时刻主动把风波压成小事。',
      playerHint: '赞助费高昂，本局永久削弱该圈层向外扩散的传播力度'
    },
    {
      id: 'AI-06', name: '伴侣植入', branch: 'D', era: 'E4', intel: 140, costG: 560, upkeep: 0,
      prev: ['T0100', 'T0010'], next: [], synFrom: [], synTo: ['AI-02'],
      nodes: ['N1', 'N2', 'N4'], events: ['M2', 'M4'], simOp: 'ai_companion',
      playerDesc: '向主流 AI 陪伴应用的底层对话权重里写入隐蔽偏置：一旦用户在深夜聊起怪谈或发光传闻，回复便顺着对方情绪把话题轻巧带回日常琐事。',
      playerHint: '高昂的战略前置投资：持久压低基底并解锁定制辟谣/多巴胺投喂完全体'
    },
    {
      id: 'T0098', name: '伪新闻矩阵', branch: 'D', era: 'E2', intel: 14, costG: 192, upkeep: 0,
      prev: ['T0097'], next: [], synFrom: [], synTo: ['T0023', 'T0049', 'AI-04'],
      nodes: ['N3', 'N4'], events: ['M2', 'M3'], simOp: 'fake_news_site',
      playerDesc: '铺设一批像模像样的本地民生资讯号与聚合站。往后每次公关或引流，它们都会自动齐刷刷帮你造势。',
      playerHint: '本局持久生效：后续公关与泛洪免费附带额外分流'
    },
    {
      id: 'T0010', name: '义务打假侠', branch: 'D', era: 'E2', intel: 12, costG: 78, upkeep: 0,
      prev: ['T0097'], next: ['AI-06'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2'], events: ['M1', 'M2'], simOp: 'ignorant_agents',
      playerDesc: '把一批热衷显摆理性的普通网民培养成逢奇闻必冲锋的志愿打假党，不用你花一分钱他们就会主动替你浇水。',
      playerHint: '低成本长线资产：本局永久降低校园与怪谈圈的内部发酵速度'
    },
    {
      id: 'T0085', name: '假研究文本', branch: 'D', era: 'E1', intel: 5, costG: 68, upkeep: 0,
      prev: [], next: ['T0086'], synFrom: [], synTo: ['T0075', 'AI-03'],
      nodes: ['N2', 'N4', 'N5'], events: ['M2', 'M4', 'M5'], simOp: 'fake_research',
      playerDesc: '炮制满篇术语却似是而非的勘误表、论文与白皮书，把真假探讨拖进没人有耐心读完的学术泥潭。',
      playerHint: '为群嘲权威与理性解构提供强力弹药，后期批量生效'
    },
    {
      id: 'T0086', name: '假图脱敏', branch: 'D', era: 'E2', minDrawEra: 0, intel: 10, costG: 118, upkeep: 0,
      prev: ['T0085'], next: ['T0087'], synFrom: [], synTo: ['T0023', 'AI-02'],
      nodes: ['N1', 'N3', 'N4'], events: ['M1', 'M2'], simOp: 'fake_images',
      playerDesc: '主动往网上撒一批漏洞百出的假目击图和片场花絮，把全网网友训练成逢图必喊“一眼假”的条件反射。',
      playerHint: '本局持久抬升大众怀疑心态，大幅强化商业认领'
    },
    {
      id: 'T0087', name: '伪花絮视频', branch: 'D', era: 'E4', minDrawEra: 2, intel: 90, costG: 210, upkeep: 0,
      prev: ['T0086'], next: ['AI-07'], synFrom: [], synTo: ['T0023'],
      nodes: ['N3', 'N4'], events: ['M1', 'M3'], simOp: 'fake_videos',
      playerDesc: '专门克制高清现场直拍：火速放出真假难辨的绿幕威亚花絮与同场景科幻二创，让围观者自己说服自己全是演戏。',
      playerHint: 'AI 生成降本前置：令大众对视频丧失信任，大幅强化篡改/辟谣与抗直拍能力'
    },
    {
      id: 'AI-07', name: '骗子红利', branch: 'D', era: 'E4', intel: 134, costG: 275, upkeep: 0,
      prev: ['T0087'], next: [], synFrom: [], synTo: [],
      nodes: ['N3', 'N4', 'N5'], events: ['M1', 'M3'], simOp: 'ai_liar_dividend',
      playerDesc: '推动整个社会迈入“画面越清晰越像 AI 合成”的终极怀疑态。从此往后，哪怕奇迹就发生在眼前也没人敢信。',
      playerHint: '关键前置布局：本局持久大幅削弱 AI 时代突发目击与直拍冲击力'
    },

    // ==================== 红方 E 线：长期自动渠道 (15) ====================
    {
      id: 'T0091', name: '水军外包', branch: 'E', era: 'E1', eraSpan: '门户~社媒自动运转', activeStart: 0, activeEnd: 1,
      intel: 2, costG: 0, upkeep: 0.6, prev: [], next: ['T0092'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M1', 'M2', 'M3'], simOp: 'toggle_infra',
      playerDesc: '在门户与早期社交年代雇佣人工网络推手团队，降低控评与公关开销；进入短视频时代后自动退场停扣费用。',
      playerHint: '自动渠道 · 门户~社媒期运转 (-0.6 G/s)'
    },
    {
      id: 'T0092', name: '自建传播网', branch: 'E', era: 'E2', eraSpan: '社媒~短视频自动运转', activeStart: 1, activeEnd: 2,
      intel: 7, costG: 0, upkeep: 1.8, prev: ['T0091'], next: ['T0093'], synFrom: [], synTo: [],
      nodes: ['N2', 'N3'], events: ['M2', 'M4'], simOp: 'toggle_infra',
      playerDesc: '搭建自有兴趣社区与长线孵化大号网络，增强人设与分流孤岛的效力；进入生成式 AI 时代后自动退场。',
      playerHint: '自动渠道 · 社媒~短视频期运转 (-1.8 G/s)'
    },
    {
      id: 'T0093', name: '僵尸机房网', branch: 'E', era: 'E3', eraSpan: '短视频~AI 自动运转', activeStart: 2, activeEnd: 3,
      intel: 56, costG: 0, upkeep: 7.0, prev: ['T0092'], next: ['AI-08'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M3', 'M4', 'M6'], simOp: 'toggle_infra',
      playerDesc: '人工推手已跟不上信息爆炸的速度。租下自动化机房群控，让每一次刷屏与泛洪声势成倍放大。',
      playerHint: '自动渠道 · 短视频起自动接棒 (-7.0 G/s)'
    },
    {
      id: 'AI-08', name: '智能体集群', branch: 'E', era: 'E4', eraSpan: 'AI 时代专属运转', activeStart: 3, activeEnd: 3,
      intel: 122, costG: 0, upkeep: 7.5, prev: ['T0093', 'T0096'], next: [], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M2', 'M3', 'M4', 'M6'], simOp: 'toggle_infra',
      playerDesc: '万级具独立人设、能看图辩论与写段子的智能体全天候巡航全网，无需你下令便持续抚平过热波澜。',
      playerHint: '自动渠道 · AI 时代终极护航 (-7.5 G/s)'
    },
    {
      id: 'T0094', name: '渗透社群', branch: 'E', era: 'E1', eraSpan: '门户~社媒自动运转', activeStart: 0, activeEnd: 1,
      intel: 3, costG: 0, upkeep: 0.6, prev: [], next: ['T0117'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N4'], events: ['M1', 'M2'], simOp: 'toggle_infra',
      playerDesc: '在千吧与群组里提前安插温和的版务和群管，大幅减轻硬删帖带来的逆反刺痛；进入算法时代后自然退场。',
      playerHint: '自动渠道 · 门户~社媒期运转 (-0.6 G/s)'
    },
    {
      id: 'T0117', name: '打通主流媒体', branch: 'E', era: 'E1', eraSpan: '全时代常青渠道', activeStart: 0, activeEnd: 3,
      intel: 5, costG: 0, upkeep: 1.6, prev: ['T0094'], next: ['T0095'], synFrom: [], synTo: [],
      nodes: ['N5'], events: ['M5'], simOp: 'toggle_infra',
      playerDesc: '结识本地报社、电视台与融媒总编室的人脉通道。纵使风波闹上严肃新闻，你也总能提前递得上话。',
      playerHint: '自动渠道 · 全时代常驻 (-1.6 G/s)'
    },
    {
      id: 'T0095', name: '自有媒体资产', branch: 'E', era: 'E2', eraSpan: '社媒~AI 自动运转', activeStart: 1, activeEnd: 3,
      intel: 7, costG: 0, upkeep: 0.8, prev: ['T0117'], next: ['T0096'], synFrom: [], synTo: [],
      nodes: ['N3', 'N4'], events: ['M2', 'M3'], simOp: 'toggle_infra',
      playerDesc: '孵化一批能接商单的同城生活号与自媒体矩阵。不仅能随时帮你发声，还能通过商业广告反哺资金。',
      playerHint: '自动渠道 · 全局被动进账 +25% (-0.8 G/s)'
    },
    {
      id: 'T0096', name: '内容农场', branch: 'E', era: 'E3', eraSpan: '短视频~AI 自动运转', activeStart: 2, activeEnd: 3,
      intel: 62, costG: 0, upkeep: 6.0, prev: ['T0095'], next: ['AI-08'], synFrom: [], synTo: [],
      nodes: ['N3', 'N4'], events: ['M3', 'M4', 'M6'], simOp: 'toggle_infra',
      playerDesc: '全天候批量生产无害娱乐、美食与爽剧内容填满推荐流，同时大幅压低造假与生成类手段的开销。',
      playerHint: '自动渠道 · 短视频起运转 (-6.0 G/s)'
    },
    {
      id: 'T0101', name: '本土化适配', branch: 'E', era: 'E2', eraSpan: '社媒~AI 自动运转', activeStart: 1, activeEnd: 3,
      intel: 8, costG: 0, upkeep: 1.2, prev: [], next: ['T0118'], synFrom: [], synTo: [],
      nodes: ['N4'], events: ['M1', 'M3'], simOp: 'toggle_infra',
      playerDesc: '学会用家长群与街坊口吻做接地气的辟谣与转移，让针对普通市民的公关和安抚效力显著提升。',
      playerHint: '自动渠道 · 社媒起常驻 (-1.2 G/s)'
    },
    {
      id: 'T0118', name: '叙事放大', branch: 'E', era: 'E2', eraSpan: '社媒~短视频自动运转', activeStart: 1, activeEnd: 2,
      intel: 9, costG: 0, upkeep: 1.8, prev: ['T0101'], next: ['T0119'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M2', 'M3', 'M4'], simOp: 'toggle_infra',
      playerDesc: '借助转发链与热榜助推，令每一次公关定性与降权的降温时间额外延长四分之一。',
      playerHint: '自动渠道 · 社媒~短视频期运转 (-1.8 G/s)'
    },
    {
      id: 'T0119', name: '跨平台分发', branch: 'E', era: 'E2', eraSpan: '社媒~AI 自动运转', activeStart: 1, activeEnd: 3,
      intel: 14, costG: 0, upkeep: 2.4, prev: ['T0118'], next: ['T0120'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M3', 'M4'], simOp: 'toggle_infra',
      playerDesc: '多端同步联动发声，每次平息一个圈层的波澜时，顺带安抚旁边蠢蠢欲动的其他讨论区。',
      playerHint: '自动渠道 · 社媒起常驻 (-2.4 G/s)'
    },
    {
      id: 'T0120', name: '有奖激励', branch: 'E', era: 'E3', eraSpan: '短视频~AI 自动运转', activeStart: 2, activeEnd: 3,
      intel: 50, costG: 0, upkeep: 4.5, prev: ['T0119'], next: ['T0060'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M2', 'M3'], simOp: 'toggle_infra',
      playerDesc: '用抽奖、免单券与转发红包激励素人自发传播娱乐与商业认领帖，让泛洪扩散效果再上一个台阶。',
      playerHint: '自动渠道 · 短视频起运转 (-4.5 G/s)'
    },
    {
      id: 'T0060', name: '全天候运维', branch: 'E', era: 'E4', eraSpan: 'AI 时代专属运转', activeStart: 3, activeEnd: 3,
      intel: 104, costG: 0, upkeep: 6.0, prev: ['T0120'], next: [], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M6'], simOp: 'toggle_infra',
      playerDesc: '全自动 24 小时续命娱乐与日常话题热度，大幅拖延热点退潮速度，严防旧事在安静下来后死灰复燃。',
      playerHint: '自动渠道 · AI 时代专属 (-6.0 G/s)'
    },
    {
      id: 'T0113', name: '商业公关外包', branch: 'E', era: 'E2', eraSpan: '门户期自动托管', activeStart: 0, activeEnd: 0,
      autoEra: 0, intel: 12, costG: 0, upkeep: 1.2, prev: [], next: ['T0149'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'], simOp: 'auto_pilot',
      playerDesc: '把移动社交时代见识过的商业舆情与危机公关外包提前引入门户年代。第一世代常规事件弹出后，外包团队会自动挑出当前买得起的最优世俗方案代为出手，代价是不菲的顾问维持费。',
      playerHint: '自动托管 · 仅门户期运转 · 3s 自动择优 (-1.2 G/s)'
    },
    {
      id: 'T0149', name: '云端舆情中枢', branch: 'E', era: 'E3', eraSpan: '社媒期自动托管', activeStart: 1, activeEnd: 1,
      autoEra: 1, intel: 54, costG: 0, upkeep: 4.8, prev: ['T0113'], next: [], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'], simOp: 'auto_pilot',
      playerDesc: '将短视频时代成熟的云端监控与程序化调度中枢前移至移动社交年代。第二世代常规事件弹出后，系统会自动挑出当前买得起的最优世俗方案代为善后。持续的云端调度费将消耗一定收入。',
      playerHint: '自动托管 · 仅社媒期运转 · 3s 自动择优 (-4.8 G/s)'
    },

    // ==================== 终章 DISARM Blue 蓝方制度与日常生态 (15 项交织建制 · 0 维持费) ====================
    // Tier 1~5 三线跨列交织，汇流至 Tier 6「日常价值塑造」
    // B1: 教育与认知免疫
    {
      id: 'C00062', name: '普及基础教育', branch: 'B1', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 140, costG: 0, upkeep: 0, prev: [], next: ['C00073', 'C00142'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M1', 'M2'], simOp: 'blue_basic_ed',
      playerDesc: '以跨代基金资助免费图书馆与基础科普教育。当孩子从小习惯追问原理，轻信奇谈的土壤就会慢慢变薄。',
      playerHint: '永久建制 · 支撑媒介通识与平台科普填充 · 0 维持费'
    },
    {
      id: 'C00073', name: '媒介素养通识', branch: 'B1', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 175, costG: 0, upkeep: 0, prev: ['C00062', 'C00008'], next: ['C00125', 'C00024'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M2', 'M3'], simOp: 'blue_media_lit',
      playerDesc: '依托公共核查案例库将信息甄别与理性讨论写进通识课堂，让普通人面对耸人听闻的标题时本能多停三秒、多查一眼。',
      playerHint: '永久建制 · 需基础教育与核查档案双前置 · 0 维持费'
    },
    {
      id: 'C00125', name: '科学预接种', branch: 'B1', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 220, costG: 0, upkeep: 0, prev: ['C00073', 'C00142'], next: ['C00109'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M1'], simOp: 'blue_prebunk',
      playerDesc: '结合通识课堂与平台遇事即时科普，提前向公众普及大气光学、镜头炫光与群体错觉常识——见过原理的人很难被亮光卷走。',
      playerHint: '永久大幅削弱一切突发目击的冲击力 · 0 维持费'
    },
    {
      id: 'C00109', name: '情绪降噪缓冲', branch: 'B1', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 270, costG: 0, upkeep: 0, prev: ['C00125', 'C00024'], next: ['C00022', 'C00174'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M4'], simOp: 'blue_dampen_emo',
      playerDesc: '在科学祛魅与温和日常叙事的基础上普及心理支持热线与克制讨论规范，消解面对未知时的集体亢奋与回声室狂热。',
      playerHint: '永久建制 · 压低圈内自激回声室 · 0 维持费'
    },
    {
      id: 'C00022', name: '心理安全托底', branch: 'B1', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 330, costG: 0, upkeep: 0, prev: ['C00109', 'C00212'], next: ['C00080'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M4', 'M6'], simOp: 'blue_safety',
      playerDesc: '以情绪缓冲与社区互助为底座完善公共医疗、应急救助与社会保障。心里踏实、有所依靠的普通人，不再祈求天降救世主。',
      playerHint: '汇流向「日常价值塑造」 · 0 维持费'
    },

    // B2: 平台治理与传播摩擦
    {
      id: 'C00008', name: '公共核查档案', branch: 'B2', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 155, costG: 0, upkeep: 0, prev: [], next: ['C00142', 'C00073'], synFrom: [], synTo: [],
      nodes: ['N2', 'N3', 'N5'], events: ['M3', 'M5'], simOp: 'blue_factdb',
      playerDesc: '建立跨平台气象、监控与影像公开溯源档案库，任何疑问都能坦荡查证，不留黑箱猜测。',
      playerHint: '永久建制 · 支撑媒介通识与平台提示 · 0 维持费'
    },
    {
      id: 'C00142', name: '冷静提示填充', branch: 'B2', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 185, costG: 0, upkeep: 0, prev: ['C00008', 'C00062'], next: ['C00101', 'C00125'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M2', 'M3'], simOp: 'blue_friction_void',
      playerDesc: '借力开放档案与基础科普库，在转发未核实奇闻前弹出温和冷静提示，并用平实科普填满冷门词条。',
      playerHint: '永久建制 · 需核查档案与基础教育双前置 · 0 维持费'
    },
    {
      id: 'C00101', name: '传播限速摩擦', branch: 'B2', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 235, costG: 0, upkeep: 0, prev: ['C00142', 'C00021'], next: ['C00147', 'C00212'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M3'], simOp: 'blue_ratelimit',
      playerDesc: '当线下生活足以承接注意力时，顺势推动平台引入异常热度限速机制，给失控的信息浪潮装上一道温和的减速阀。',
      playerHint: '永久大幅缓和跨圈失控蔓延 · 0 维持费'
    },
    {
      id: 'C00147', name: '热点过期算法', branch: 'B2', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 280, costG: 0, upkeep: 0, prev: ['C00101', 'C00024'], next: ['C00174'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M4', 'M6'], simOp: 'blue_expire',
      playerDesc: '以温和日常内容池替换陈年猎奇旧帖，在推荐算法中内置自然衰减权重，不再反复挖坟翻炒，让喧嚣顺应规律安静过期。',
      playerHint: '永久加速一切喧嚣自然消散 · 0 维持费'
    },
    {
      id: 'C00174', name: '健康公共新闻', branch: 'B2', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 340, costG: 0, upkeep: 0, prev: ['C00147', 'C00109'], next: ['C00080'], synFrom: [], synTo: [],
      nodes: ['N5'], events: ['M5'], simOp: 'blue_news',
      playerDesc: '热点不再被算法强行续命、公众情绪亦趋于平和，主流媒体得以回归真实民生与专业核实，不再为流量追捧奇谈。',
      playerHint: '汇流向「日常价值塑造」 · 0 维持费'
    },

    // B3: 社区连接与日常叙事
    {
      id: 'C00017', name: '修复社区连接', branch: 'B3', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 165, costG: 0, upkeep: 0, prev: [], next: ['C00021'], synFrom: [], synTo: [],
      nodes: ['N1', 'N4'], events: ['M1', 'M4'], simOp: 'blue_connect',
      playerDesc: '投资社区图书角、公共客厅与邻里互助站。当楼下有人递来一把伞、一碗热汤，屏幕里的神话就不那么诱人。',
      playerHint: '永久建制 · 0 维持费'
    },
    {
      id: 'C00021', name: '鼓励线下相聚', branch: 'B3', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 195, costG: 0, upkeep: 0, prev: ['C00017'], next: ['C00024', 'C00101'], synFrom: [], synTo: [],
      nodes: ['N1', 'N3', 'N4'], events: ['M4', 'M6'], simOp: 'blue_offline',
      playerDesc: '支持周末市集、草地音乐会、公园夜跑与旧书交换，把疲惫的目光从发光屏幕里拉回真实的晚风。',
      playerHint: '永久建制 · 支撑温和叙事与平台限速 · 0 维持费'
    },
    {
      id: 'C00024', name: '温和日常叙事', branch: 'B3', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 235, costG: 0, upkeep: 0, prev: ['C00021', 'C00073'], next: ['C00212', 'C00109', 'C00147'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4'], events: ['M2', 'M4'], simOp: 'blue_healthy_nar',
      playerDesc: '扶持普通人的生活记录、小巷烟火与安静科普。明天的天气、午休的便当和楼下橘猫，本就值得占满心头。',
      playerHint: '永久建制 · 支撑情绪降噪与热点过期算法 · 0 维持费'
    },
    {
      id: 'C00212', name: '公民社会韧性', branch: 'B3', era: 'Act3', eraSpan: '长远建制 · 零维持费',
      intel: 285, costG: 0, upkeep: 0, prev: ['C00024', 'C00101'], next: ['C00022', 'C00080'], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M1', 'M4', 'M5'], simOp: 'blue_resilience',
      playerDesc: '赋能民间志愿互助、业余科研与社区自治。当暴雨里伸出援手的是身边的普通市民，世界便有了自己的脊梁。',
      playerHint: '永久建制 · 支撑心理托底与日常价值塑造 · 0 维持费'
    },
    {
      id: 'C00080', name: '日常价值塑造', branch: 'B3', era: 'Act3', eraSpan: '终幕稳态 · 零维持费',
      intel: 520, costG: 0, upkeep: 0, prev: ['C00022', 'C00174', 'C00212'], next: [], synFrom: [], synTo: [],
      nodes: ['N1', 'N2', 'N3', 'N4', 'N5'], events: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'], simOp: 'blue_true_end',
      playerDesc: '富强、民主、文明、和谐、自由、平等、公正、法治、爱国、敬业、诚信、友善',
      playerHint: '三线汇流 · 奠定社会稳态基座，配合舆论场定向深耕即可彻底松手'
    }
  ];

  // 终章五大舆论场定向深耕（对应 N1~N5 舆论场，零维持费，可不断投入深化）
  const BLUE_SPHERES = [
    {
      id: 'BS_N1', nodeIdx: 0, name: '校园科普资助', shortField: '校园讨论圈',
      playerDesc: '持续资助校园天文社、开放实验课与青少年科普读物，让好奇心长出追问原理的习惯，校园晚自习不再轻易被流言点燃。',
      playerHint: '定向安抚校园舆论场 · 永久生效 · 0 维持费'
    },
    {
      id: 'BS_N2', nodeIdx: 1, name: '开放档案查证', shortField: '考据与怪谈圈',
      playerDesc: '持续扩充公开气象雷达、夜间灯光施工与航迹溯源库，把“神秘黑箱”变成随时可查的透明档案，瓦解小众回声室发酵。',
      playerHint: '定向安抚考据与怪谈舆论场 · 永久生效 · 0 维持费'
    },
    {
      id: 'BS_N3', nodeIdx: 2, name: '清朗榜单治理', shortField: '热榜与短视频圈',
      playerDesc: '持续优化热搜与推荐流权重，抑制营销号标题党搬运，扶持优质生活记录与科普创作者占据流量中枢。',
      playerHint: '定向安抚热榜与短视频舆论场 · 永久生效 · 0 维持费'
    },
    {
      id: 'BS_N4', nodeIdx: 3, name: '街区民生互助', shortField: '市民街坊与广场',
      playerDesc: '持续投入社区便民驿站、夜间市政照明、街坊市集与生活互助网络，让普通人的日常足够充实踏实，不再仰望虚幻救世主。',
      playerHint: '定向安抚普通市民舆论场 · 永久生效 · 0 维持费'
    },
    {
      id: 'BS_N5', nodeIdx: 4, name: '联合辟谣机制', shortField: '主流媒体与学界',
      playerDesc: '持续完善气象、高校科研与主流媒体的协同核实与联合辟谣通道，第一时间用扎实的专业事实托底，杜绝流言倒灌权威信源。',
      playerHint: '定向安抚主流媒体与权威舆论场 · 永久生效 · 0 维持费'
    }
  ];
  const BLUE_SPHERE_COSTS = [160, 230, 320, 440, 580];

  // 历史抵达最远时代对应的每周目情报倍率（E1:1.0 / E2:1.1 / E3:1.2 / E4及终章:1.5）
  const FARTHEST_ERA_INTEL_MULTS = [1.0, 1.1, 1.2, 1.5];

  // 终章（进入第四幕后）分段情报递增倍率（已相对 1.5× 时代倍率同步折算下调，维持原终章满通关 ~1,102 点节奏）
  const ACT4_INTEL_MULTS = [0.80, 0.93, 1.20, 1.47, 1.73, 2.00, 2.13, 2.27];
  const ACT4_FULL_CLEAR_BONUS = 150;

  const TECH_BY_ID = Object.fromEntries(TECHS.map(t => [t.id, t]));
  const IS_BLUE = (b) => b === 'B1' || b === 'B2' || b === 'B3';

  root.MG_DATA.ERA_TIMELINE = ERA_TIMELINE;
  root.MG_DATA.RUN_DURATION_SEC = RUN_DURATION_SEC;
  root.MG_DATA.INTEL_SEGMENTS = INTEL_SEGMENTS;
  root.MG_DATA.ACT4_INTEL_SEGMENTS = ACT4_INTEL_SEGMENTS;
  root.MG_DATA.FARTHEST_ERA_INTEL_MULTS = FARTHEST_ERA_INTEL_MULTS;
  root.MG_DATA.ACT4_INTEL_MULTS = ACT4_INTEL_MULTS;
  root.MG_DATA.ACT4_FULL_CLEAR_BONUS = ACT4_FULL_CLEAR_BONUS;
  root.MG_DATA.ERA_ECON_CONFIG = ERA_ECON_CONFIG;
  root.MG_DATA.ERA_NUM = ERA_NUM;
  root.MG_DATA.NODES_META = NODES_META;
  root.MG_DATA.ERA_PRESETS = ERA_PRESETS;
  root.MG_DATA.TECHS = TECHS;
  root.MG_DATA.TECH_BY_ID = TECH_BY_ID;
  root.MG_DATA.BLUE_SPHERES = BLUE_SPHERES;
  root.MG_DATA.BLUE_SPHERE_COSTS = BLUE_SPHERE_COSTS;
  root.MG_DATA.IS_BLUE = IS_BLUE;
})(window);
