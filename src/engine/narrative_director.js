/* 《魔法少女的终结》叙事演出导演引擎
 * 负责将霍克斯底层状态映射为：
 * 1) 81 常规事件 + 8 高光事件 + ABCD 锁态隐匿与双门控槽位替换
 * 2) 7 维隐形公众情绪晴雨表
 * 3) 盲听水温预警（L0~L3 + 集群锁 + 8帖防重 + 3层已结案余震 + L3快讯劫持）
 * 4) 日常底噪 + 57 节点网状话题图 + 4 位跨 20 年路人暗线 + 5 档滚动快讯
 */
(function (root) {
  const DATA = root.MG_DATA;
  const COMM_CODES = ['N1', 'N2', 'N3', 'N4', 'N5'];
  // D 线一次性永久标签资产映射（局内已激活后大幅降低重复抽取权重）
  const ONE_TIME_TAG_BY_TECH = {
    T0045: 'fakeExperts',
    T0097: 'personaAsset',
    T0098: 'fakeNewsSite',
    T0085: 'academicMud',
    T0086: 'visualDesens',
    T0087: 'videoCollapse',
    T0100: 'cooptedSource',
    'AI-06': 'aiCompanion',
    'AI-07': 'liarDividend'
  };
  // 中后期存在显著过时反噬或大幅衰减的早期技术（E3+ 智能抽牌自动降权，无需玩家手工禁用）
  const LEGACY_BACKLASH_TECHS = new Set(['T0123', 'T0047', 'T0048', 'T0084', 'T0016']);

  // ==================== 事件标题与描述联动随机池（同一次抽取严格共享槽位，避免标题重复与文不对题） ====================
  const EVENT_PLATFORM_POOLS = {
    E1: [
      ['三中贴吧', '校园BBS', '中学匿名板', '同城学生论坛'],
      ['灵异吧', '神秘学BBS', '同城考据贴吧', '旧闻讨论区'],
      ['地方门户热帖榜', '杂谈大站首页', '同城热点版块', '本地奇闻频道'],
      ['本市生活论坛', '同城热线社区', '市民杂谈区', '本地小区论坛'],
      ['交通广播晚间热线', '本地都市晚报', '市民新闻网', '地方早间电台']
    ],
    E2: [
      ['大学城微博同城页', '高校超话', '校园表白墙', '本地学生微博圈'],
      ['豆瓣灵异小组', '深夜考据超话', '微博长图整理帖', '小众档案豆列'],
      ['微博热门视频榜', '秒拍同城精选', '娱乐营销号矩阵', '实时热搜尾端'],
      ['同城微博广场', '本地微信朋友圈', '小区业主微信群', '本地通勤聊天群'],
      ['都市晨报蓝V官博', '本地气象局官微', '主流新闻客户端', '本地实名科普大V']
    ],
    E3: [
      ['高校短视频合拍区', '校园打卡挑战榜', '大学生同城页', '宿舍直播回放区'],
      ['B站技术考据区', '怪谈拉片评论区', '逐帧验真合集', '开源时间线帖子'],
      ['同城短视频热榜', 'MCN切片搬运矩阵', '全网推荐流首页', '爆款竖屏评论区'],
      ['本地微信家族群', '小区业主与通勤群', '同城生活推荐页', '居民阳台直拍榜'],
      ['头部新闻客户端', '政务与官媒短视频号', '高校科研科普官号', '市应急与气象联播']
    ],
    E4: [
      ['高校实名论坛', '大学生社交圈', '校园测绘开源群', '青年夜聊话题区'],
      ['开源取证社区', '去中心化档案站', '多节点哈希验真库', '独立影像分析群'],
      ['全网AI资讯热榜', '硬件防伪验真专区', '虚拟主播播报间', '主流AI问答首页'],
      ['早间AI新闻简报', '同城业主与通勤群', '家用安防共享贴', '本地市民讨论区'],
      ['主流融媒直播间', '权威期刊与新闻端', '历史档案公开听证会', '省级深度调查栏目']
    ]
  };

  const EVENT_MEDIA_POOLS = {
    E1: [
      { short: '偷拍图', full: '五张手机偷拍图' },
      { short: '彩信抓拍', full: '数张模糊彩信抓拍' },
      { short: '翻拍糊图', full: '多张低清翻拍糊图' },
      { short: '原帖截图', full: '多条带时间戳的原帖截图' }
    ],
    E2: [
      { short: '九宫格', full: '多组高清九宫格实拍' },
      { short: '秒拍短片', full: '数条15秒秒拍小视频' },
      { short: '行车截图', full: '多张行车记录仪清晰截图' },
      { short: '实拍长图', full: '多组微博实拍长图' }
    ],
    E3: [
      { short: '竖屏直拍', full: '数十条15秒竖屏直拍' },
      { short: '现场原片', full: '多机位同角度现场原片' },
      { short: '慢放切片', full: '多段逐帧慢放验真切片' },
      { short: '直播录屏', full: '数段无滤镜直播回放录屏' }
    ],
    E4: [
      { short: '4K原片', full: '多段4K原始测绘片段' },
      { short: '离线原档', full: '多份离线存储卡直导原档' },
      { short: '防伪Live图', full: '大批带原厂防伪水印的原生Live图' },
      { short: '哈希原片', full: '多份通过哈希校验的无压缩原片' }
    ]
  };

  const EVENT_ANOMALY_POOLS = [
    '粉色光柱', '发光人影', '刺眼粉光', '悬空粉影', '亮粉光束'
  ];
  const EVENT_TIMEWIN_POOLS = [
    '不到二十分钟', '半小时内', '一小时内', '短短十几分钟内', '深夜突发'
  ];
  const EVENT_SCALE_POOLS = [
    '迅速刷屏', '短时点击飙升', '转发量翻倍', '讨论热度激增', '接连顶上热排'
  ];

  // 为每类常规事件提供紧凑的地点/场景锚点，与操作选项保持语义统一
  const EVENT_SPOT_BY_ID = {
    'E1-M1-N1': '三中操场', 'E1-M1-N4': '302路末班车沿线',
    'E1-M2-N1': '市区多所中学', 'E1-M2-N2': '高架桥夜班路段', 'E1-M2-N3': '城南夜空', 'E1-M2-N4': '老城区夜空',
    'E1-M3-N1N2': '三中操场', 'E1-M3-N1N3': '中学晚自习楼顶', 'E1-M3-N2N3': '城南高空', 'E1-M3-N3N4': '本市夜空', 'E1-M3-N4N5': '城南路段',
    'E1-M4-N1': '三中操场', 'E1-M4-N2': '旧目击画面', 'E1-M4-N3': '城南粉光旧图', 'E1-M4-N4': '同城夜空',
    'E1-M5-Media': '晚高峰高架路段', 'E1-M5-Acad': '市民夜空投稿',
    'E1-M6-Fade': '上周操场', 'E1-M6-Backlash': '此前被删原帖',
    'E2-M1-N1': '大学城体育馆', 'E2-M1-N4': '城南老街夜市',
    'E2-M2-N1': '大学城操场', 'E2-M2-N2': '多地夜空目击', 'E2-M2-N3': '老街商业区', 'E2-M2-N4': '市区多处街区',
    'E2-M3-N1N2': '大学城体育馆', 'E2-M3-N1N3': '高校夜跑操场', 'E2-M3-N2N3': '跨年考据时间线', 'E2-M3-N3N4': '商业街夜空', 'E2-M3-N4N5': '市区夜空',
    'E2-M4-N1': '校园周边夜空', 'E2-M4-N2': '全城目击拼接档', 'E2-M4-N3': '夜市停电原片', 'E2-M4-N4': '同城夜空',
    'E2-M5-Media': '老街夜市现场', 'E2-M5-Acad': '近期高空观测', 'E2-M5-Gov': '监测站异常夜空',
    'E2-M6-Fade': '夜市停电现场', 'E2-M6-Backlash': '商业灯展场地',
    'E3-M1-N1': '高校排练楼天台', 'E3-M1-N4': '演唱会散场广场', 'E3-M1-N3': '滨江高楼上空',
    'E3-M2-N1': '多所高校天台', 'E3-M2-N2': '近年高空直拍', 'E3-M2-N3': '市中心夜空', 'E3-M2-N4': '多个居民小区窗外',
    'E3-M3-N1N2': '高校天台', 'E3-M3-N1N3': '校园排练现场', 'E3-M3-N2N3': '技术区验真长片', 'E3-M3-N3N4': '演唱会散场夜空', 'E3-M3-N4N5': '多地市民阳台',
    'E3-M4-N1': '高校操场', 'E3-M4-N2': '全国目击坐标', 'E3-M4-N3': '滨江夜空原片', 'E3-M4-N4': '本地夜空',
    'E3-M5-Acad': '异常光谱观测点', 'E3-M5-Media': '五年异象现场', 'E3-M5-Gov': '近期异常影像',
    'E3-M6-Fade': '散场广场原声片', 'E3-M6-Backlash': '滨江夜空直拍',
    'E4-M1-N1': '高校操场上空', 'E4-M1-N4': '停电夜老城区', 'E4-M1-N3': '跨江大桥江面',
    'E4-M2-N1': '高校实拍现场', 'E4-M2-N2': '多地离线原档', 'E4-M2-N3': '跨江大桥夜空', 'E4-M2-N4': '同夜小区窗外',
    'E4-M3-N1N2': '高校测绘现场', 'E4-M3-N1N3': '校园实况画面', 'E4-M3-N2N3': '开源档案词条', 'E4-M3-N3N4': '江面与老城异象', 'E4-M3-N4N5': '二十年历史影像',
    'E4-M4-N1': '校园夜空', 'E4-M4-N2': '二十年影像时间轴', 'E4-M4-N3': '江面与高空实拍', 'E4-M4-N4': '深夜小区阳台',
    'E4-M5-Gov': '历史异常档案', 'E4-M5-Acad': '多国联合观测点', 'E4-M5-Media': '二十年亲历现场',
    'E4-M6-Fade': '江面与老城旧档', 'E4-M6-Backlash': '江面光效实拍'
  };

  const EVENT_VARIANT_PAIRS = {
    M1: [
      {
        title: '{platform}刷出{spot}{anomaly}{mediaShort}',
        desc: '{timeWin}，{platform}浮出{mediaFull}，多名目击者称{spot}上空出现明显{anomaly}。'
      },
      {
        title: '{spot}突发{anomaly}，{platform}多条{mediaShort}热传',
        desc: '{platform}{timeWin}接连冒出{mediaFull}，画面均对准{spot}一带闪过的{anomaly}。'
      },
      {
        title: '{platform}冒出{spot}{mediaShort}称拍到{anomaly}',
        desc: '{timeWin}，{platform}里{mediaFull}{scale}，不少网友均指认{spot}附近现身{anomaly}。'
      }
    ],
    M2: [
      {
        title: '{platform}涌现大批{spot}{anomaly}目击贴',
        desc: '{timeWin}，{platform}连续冒出大量{mediaFull}，越来越多潜水网友跟帖印证{spot}的{anomaly}。'
      },
      {
        title: '{spot}{anomaly}在{platform}{scale}',
        desc: '{platform}围绕{spot}的讨论{timeWin}迅速升温，{mediaFull}被反复转发，引发同圈层集体核对。'
      },
      {
        title: '{platform}连夜盖楼核对{spot}{mediaShort}',
        desc: '{timeWin}，{platform}前排已被{spot}相关帖子占满，网友纷纷晒出各自的{mediaFull}印证{anomaly}。'
      }
    ],
    M3: [
      {
        title: '{srcPlatform}{spot}{mediaShort}被搬进{platform}',
        desc: '原本只在{srcPlatform}流传的{spot}{mediaFull}，{timeWin}已被大量搬运进{platform}并{scale}。'
      },
      {
        title: '{platform}大举转发{srcPlatform}{anomaly}原帖',
        desc: '{timeWin}，{srcPlatform}关于{spot}{anomaly}的{mediaFull}涌入{platform}，围观讨论迅速跨圈扩散。'
      },
      {
        title: '{spot}{anomaly}从{srcPlatform}烧到{platform}',
        desc: '{srcPlatform}流出的{mediaFull}在{platform}被二次打包传播，{timeWin}引发更大范围追问{anomaly}。'
      }
    ],
    M4: [
      {
        title: '{platform}围绕{spot}{anomaly}连日刷屏不退',
        desc: '连续多日，{platform}仍在高频接龙讨论{spot}的{anomaly}，新的{mediaFull}不断把旧话题重新顶回前排。'
      },
      {
        title: '{spot}{anomaly}成{platform}常驻热议长帖',
        desc: '{platform}内关于{spot}{anomaly}的合集与{mediaFull}越攒越多，围观热度居高不下、迟迟没有消散迹象。'
      },
      {
        title: '{platform}持续接龙打卡{spot}{anomaly}',
        desc: '不少网友在{platform}连夜接龙晒出{mediaFull}，围绕{spot}{anomaly}的讨论热度持续粘连。'
      }
    ],
    M5: [
      {
        title: '{platform}公开发声关注{spot}{anomaly}',
        desc: '{timeWin}，{platform}针对近来热传的{spot}{mediaFull}正式发声，称{anomaly}尚无法用常见现象解释。'
      },
      {
        title: '{platform}刊出{spot}{anomaly}核实进展引热议',
        desc: '{platform}就{spot}流传的{mediaFull}发布专题追踪，围绕{anomaly}的追问正迅速推向全城公共视野。'
      }
    ],
    M6: [
      {
        title: '热潮退去后{platform}前排再度追问{spot}{anomaly}',
        desc: '此前压场的娱乐热潮刚一散去，{platform}评论区高赞便重新翻出{spot}的{mediaFull}，质疑声再度抬头。'
      },
      {
        title: '{spot}{anomaly}旧档在{platform}重新刷屏',
        desc: '曾经被压下去的{spot}{mediaFull}{timeWin}在{platform}以备份合集重现，网友对{anomaly}的怀疑更深了。'
      }
    ]
  };

  // 终章世界向好·渐进信息流池（完全以普通市民与日常视角展现社会变暖，绝不出现幕后术语）
  const BLUE_WARM_POSTS = {
    N1: [
      '@高二天文社阿林：今晚晚自习后学校开放了楼顶望远镜，物理老师带大家拍了月晕，比什么都市传说都好看。',
      '@三中图书馆常客：学校新开的免费科普阅览室宽敞又安静，刚跟同桌一起看完光学折射那章，以前好多怪事一下就懂了。',
      '@大学城社团招新：周末开放实验室和户外天文观测报名满啦！大家现在放学都爱往操场和社团跑，挺热闹的。',
      '@初三小陈：今天媒介素养选修课老师带我们拆了几个离谱标题党，全班笑翻了，以后刷到惊悚贴先查一查再说。'
    ],
    N2: [
      '@夜航船考据组：刚在公开气象与航迹档案库查到了昨晚城南的光斑记录——高空测绘激光配低云散射，数据全对得上，踏实了。',
      '@匿名存档员：以前总觉得网上的异常记录藏着黑箱，现在原始监控、气象图和灯光报备全公开可查，反而没啥好焦虑的。',
      '@像素考据狂：顺手拿公开光学档案验证了那张糊图，果然是雨滴折射加镜头炫光，发在组里大家都很心平气和。',
      '@老帖整理员：怪谈区最近安静了好多，大家现在更爱分享城市老建筑摄影和正经天文科普了。'
    ],
    N3: [
      '@午休刷手机：最近热榜清爽了不少，刷十分钟全是大排档探店、气象科普和手工记录，没有那些一惊一乍的搬运号了。',
      '@热搜路人甲：刚才差点顺手转一条耸人听闻的旧视频，页面弹出温和提示附上核查链接，瞬间冷静下来，这功能挺好。',
      '@短视频创作者小周：现在平台给踏实拍日常和科普的账号流量很友好，大家不用靠编怪谈也能被看见。',
      '@吃瓜群众退群了：奇怪，以前总爱半夜刷反转吵架，最近刷着刷着觉得楼下晚风更舒服，十点半就放下手机睡了。'
    ],
    N4: [
      '@早起赶地铁的小周：周末社区旧书市集人好多呀，换到一本绝版菜谱，还跟楼下阿姨聊了半小时养花心得。',
      '@城东老周：晚饭后去河滨公园散步，草地音乐会唱着老歌，小孩子们追着泡泡跑，这阵子天也比往年晴朗。',
      '@三单元402：昨天暴雨停电半小时，社区互助群里一呼百应，邻居大姐直接端来热姜茶和充电宝，心里暖烘烘的。',
      '@杂货铺阿莲：今天天蓝得像洗过一样，街坊几个坐店门口喝茶唠家常，没人提什么玄乎传言，都在约周末去郊游。'
    ],
    N5: [
      '@本市气象联合科普：关于昨晚城区高空粉色云隙光，本台已联合高校大气物理团队放出实测频谱与雷达回波，请市民安心。',
      '@都市晚报民生版：回归扎实采访的第三年，今天头版留给了老城区社区食堂和雨夜热心修车的普通师傅。',
      '@科学辟谣联合站：针对网传「发光异象」旧片段，多地气象与影像核实通道已同步放出完整原始时间线，谣言不攻自破。',
      '@交通广播早高峰：今晨能见度极佳，微风晴朗。顺祝各位通勤顺利，下班记得抬头看看今天的晚霞。'
    ],
    GLOBAL: [
      '@雨后青叶：仔细想想，最近好像很久没在朋友圈刷到让人心里发毛的怪谈了，日子过得平平淡淡却特别安心。',
      '@南区咖啡续命：推开窗看到久违的透亮蓝天，楼下早餐铺飘来豆浆香味——好好活着这件事本身就很不错呀。',
      '@骑车回家的风：曾经总觉得世界乱糟糟的想盼点奇迹，现在才发现，下班赶上绿灯、回家有热汤喝就已经是奇迹了。',
      '@城市漫步者：空气里那股说不清的灰蒙蒙的感觉散了，晚上街头都是遛狗散步和逛夜市的人，真好。'
    ]
  };

  function randPick(arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function parseLineTweet(rawLine) {
    const s = String(rawLine || '').trim();
    const m = s.match(/^@([^：:]+)[：:]([\s\S]+)$/);
    if (m) return { name: m[1].trim(), text: m[2].trim() };
    return { name: '城市路人', text: s };
  }

  class NarrativeDirector {
    constructor(saveStore, engine) {
      this.saveStore = saveStore;
      this.engine = engine;
      this.resetRun();
    }

    resetRun() {
      // 7 维隐藏公众情绪权重（键名严格对齐 ERA_MOOD_POOLS，绝不暴露任何数值给玩家）
      this.moodWeights = {
        chaos: 1.0,
        irony: 0.0,   // ② 被堵嘴·串子横行（A 审查）
        cynic: 0.0,   // ③ 被骗麻·满屏嘲讽（B 认领 / D 假专家）
        hostile: 0.0, // ④ 戾气·互喷站队（B2 分化/抹黑 + 僵尸网）
        fatigue: 0.0, // ⑤ 过载·倦怠麻木（C 泛洪）
        uncanny: 0.0, // ⑥ 违和·记忆既视感（M 超现实 / 高污染）
        blue: this.saveStore.isBlueModeActive() ? 2.4 : 0.0
      };

      // 网民集体记忆沉淀基线（每次动用手段都会轻微抬升对应情绪底色，体现“互联网没有记忆，但网民有”）
      this.moodBaselines = {
        irony: 0.0,
        cynic: 0.0,
        hostile: 0.0,
        fatigue: 0.0,
        uncanny: 0.0
      };

      // 本局已触发的常规事件防重
      this.usedRegularEventIds = new Set();

      // 已结案传播学事件余震队列（最多保留 8 条）
      this.resolvedEvents = [];

      // 盲听预警状态（防重与意象集群锁）
      this.recentWarnTexts = [];
      this.clusterLock = { comm: null, tier: null, untilSec: 0 };

      // 日常底噪与网状话题图状态
      this.recentNoise = [];
      this.topicState = {
        active: [], // { topic, idx }
        completed: new Set(),
        unlocked: new Set(),
        cooldowns: {} // topicId -> remaining topics before repeat
      };

      // 4 位跨 20 年路人暗线状态
      this.citizenProgress = {};
      this.citizenLastPostSeq = {};
      for (const arc of DATA.CITIZEN_ARCS) {
        this.citizenProgress[arc.id] = 0;
        this.citizenLastPostSeq[arc.id] = -99;
      }
      this.totalAmbientPosts = 0;

      // 快讯防重 & 各支线最近抽牌记录（用于防连续复读）
      this.recentTickers = [];
      this.recentEventTitles = [];
      this.lastPickedByBranch = { A: null, B: null, C: null, D: null };
    }

    // 根据账号名稳定分配头像（确保同一路人 20 年间视觉一致）
    pickAvatar(name, hintComm = null) {
      const h = hashStr(name || 'anon');
      let commNum = 4;
      if (hintComm && /^N[1-5]$/.test(hintComm)) {
        commNum = Number(hintComm[1]);
      } else {
        const s = String(name || '');
        if (/中学|三中|一中|晚自习|学生|教室|课代表|校园|寝室|同桌|MP3/.test(s)) commNum = 1;
        else if (/匿名|404|考据|夜航|灵异|怪谈|开源|取证|存档|拉片/.test(s)) commNum = 2;
        else if (/吃瓜|热榜|直播|速递|大喇叭|八卦|营销|观察|娱乐|探店|剧团|官博/.test(s)) commNum = 3;
        else if (/报|台|官方|气象|交警|市政|教授|新闻|通报|热线|科协|广电|档案库/.test(s)) commNum = 5;
        else commNum = 4;
      }
      const idx = (h % 3) + 1;
      return `assets/avatars/n${commNum}_${idx}.png`;
    }

    isVerifiedAccount(name) {
      return /官方|通报|气象|交警|市政|晚报|晨报|官微|官博|广播|剧团|查证站|档案库/.test(String(name || ''));
    }

    pickEventThumb(ev) {
      if (!ev) return 'assets/thumbs/thumb_dashcam.jpg';
      const hlMap = (root.MG_CHOREO && root.MG_CHOREO.ASSETS && root.MG_CHOREO.ASSETS.highlightThumbs) || {
        'E1-K1': 'assets/thumbs/thumb_e1_k1_station.jpg',
        'E1-K2': 'assets/thumbs/thumb_e1_k2_tv.jpg',
        'E2-K1': 'assets/thumbs/thumb_dashcam.jpg',
        'E2-K2': 'assets/thumbs/thumb_e2_k2_archive.jpg',
        'E3-K1': 'assets/thumbs/thumb_e3_k1_plaza.jpg',
        'E4-K1': 'assets/thumbs/thumb_e4_k1_subway.jpg',
        'E4-K2': 'assets/thumbs/thumb_e4_k2_haze.jpg'
      };
      if (ev.id && hlMap[ev.id]) return hlMap[ev.id];
      const txt = `${ev.id} ${ev.title} ${ev.desc}`;
      if (/操场|学校|中学|晚自习|教室|校园|体育馆|天台/.test(txt)) return 'assets/thumbs/thumb_campus_beam.jpg';
      if (/AI|合成|算法|矩阵|数字|大模型|测绘|开源/.test(txt)) return 'assets/thumbs/thumb_ai_city.jpg';
      if (/八卦|娱乐|奶茶|直播|热搜|吃瓜|演唱会|营销/.test(txt)) return 'assets/thumbs/thumb_gossip_tea.jpg';
      if (/便当|早饭|夜市|食堂|菜场|大排档|美食/.test(txt)) return 'assets/thumbs/thumb_bento.jpg';
      if (/晴|公园|街区|小区|阳台|居民/.test(txt)) return 'assets/thumbs/thumb_sunny_street.jpg';
      return 'assets/thumbs/thumb_dashcam.jpg';
    }

    // 更新 7 维公众情绪晴雨表（瞬间情绪脉冲 + 轻微永久抬升对应情绪的网民记忆基线）
    recordPlayerActionMood(method, techId) {
      const cap = 5.0;
      const bumpBaseline = (key, step, baseCap = 0.45) => {
        const cur = this.moodBaselines[key] || 0;
        if (cur >= baseCap) return;
        // 边际柔和递减并严格封顶：留下持久底色（最多约占日常情绪 20%~30%），绝不让单一情绪锁死高位
        const delta = step * Math.max(0.15, 1.0 - cur / baseCap);
        this.moodBaselines[key] = Math.min(baseCap, cur + delta);
      };

      if (method === 'A') {
        this.moodWeights.irony = Math.min(cap, this.moodWeights.irony + 1.65);
        bumpBaseline('irony', 0.08, 0.45);
      } else if (method === 'B') {
        if (['T0079', 'T0135', 'T0075'].includes(techId)) {
          this.moodWeights.hostile = Math.min(cap, this.moodWeights.hostile + 1.55);
          bumpBaseline('hostile', 0.075, 0.45);
        } else {
          this.moodWeights.cynic = Math.min(cap, this.moodWeights.cynic + 1.35);
          bumpBaseline('cynic', 0.07, 0.45);
        }
      } else if (method === 'C') {
        this.moodWeights.fatigue = Math.min(cap, this.moodWeights.fatigue + 1.65);
        bumpBaseline('fatigue', 0.075, 0.45);
      } else if (method === 'D') {
        this.moodWeights.cynic = Math.min(cap, this.moodWeights.cynic + 1.45);
        bumpBaseline('cynic', 0.08, 0.45);
      } else if (method === 'M') {
        this.moodWeights.uncanny = Math.min(cap, this.moodWeights.uncanny + 1.90);
        bumpBaseline('uncanny', 0.14, 0.55);
      }
    }

    // 情绪消退函数（高情绪快退、低情绪慢退的加速指数衰减，渐近落回网民记忆沉淀基线而非归零）
    decayMoods(dt) {
      const eraIdx = this.engine.eraIdx || 0;
      // 低余波时以较慢速率绵长消退；高情绪峰值时衰减率显著加快（风头过得飞快，余味却久久不散）
      const baseRate = 0.022 + eraIdx * 0.006;
      const highAccel = 0.032 + eraIdx * 0.008;

      const cf = this.saveStore.getEraCashflow(eraIdx);
      const envFloors = {
        irony: 0,
        cynic: 0,
        hostile: cf.activeList.some(t => t.id === 'T0093') ? 0.25 : 0,
        fatigue: 0,
        uncanny: this.engine.pollution >= 50 ? Math.min(0.60, (this.engine.pollution - 50) / 85) : 0
      };

      for (const m of ['irony', 'cynic', 'hostile', 'fatigue', 'uncanny']) {
        const memBase = (this.moodBaselines && this.moodBaselines[m]) || 0;
        const floor = Math.max(memBase, envFloors[m]);
        const cur = this.moodWeights[m];
        if (cur > floor) {
          const excess = cur - floor;
          const effRate = baseRate + highAccel * excess;
          const nextExcess = excess * Math.exp(-effRate * dt);
          this.moodWeights[m] = floor + (nextExcess < 0.003 ? 0 : nextExcess);
        } else if (cur < floor) {
          this.moodWeights[m] = Math.min(floor, cur + 0.06 * dt);
        }
      }
      const bp = this.saveStore.getBlueProgress ? this.saveStore.getBlueProgress() : 0;
      this.moodWeights.blue = this.saveStore.isBlueModeActive()
        ? (0.6 + bp * 3.4)
        : 0;
    }

    samplePublicMood() {
      const entries = Object.entries(this.moodWeights).filter(([, w]) => w > 0.05);
      const total = entries.reduce((s, [, w]) => s + w, 0);
      let r = Math.random() * total;
      for (const [key, w] of entries) {
        r -= w;
        if (r <= 0) return key;
      }
      return 'chaos';
    }

    // 匹配常规事件（按 era + proto + targetNode / sourceNode 精确命中）
    resolveEventPayload(detected) {
      const era = this.engine.getEraCode();

      if (detected.highlightId && DATA.HIGHLIGHT_EVENTS[detected.highlightId]) {
        const hl = DATA.HIGHLIGHT_EVENTS[detected.highlightId];
        return {
          ...hl,
          isHighlight: true,
          targetNode: detected.targetNode,
          sourceNode: detected.sourceNode,
          thumb: this.pickEventThumb(hl),
          options: this.buildHighlightOptions(hl)
        };
      }

      const eraList = DATA.REGULAR_EVENTS[era] || [];
      let candidates = eraList.filter(e => e.proto === detected.proto);
      if (!candidates.length) candidates = eraList;

      // 优先精确匹配有向边 (M3) 或目标节点
      let exact = [];
      if (detected.proto === 'M3' && detected.sourceNode !== null && detected.targetNode !== null) {
        exact = candidates.filter(e => e.sourceNode === detected.sourceNode && e.targetNode === detected.targetNode);
      }
      if (!exact.length && detected.targetNode !== null) {
        exact = candidates.filter(e => e.targetNode === detected.targetNode);
      }
      const pool = exact.length ? exact : candidates;
      const fresh = pool.filter(e => !this.usedRegularEventIds.has(e.id));
      const picked = randPick(fresh.length ? fresh : pool) || eraList[0];
      if (picked) this.usedRegularEventIds.add(picked.id);

      const tNode = detected.targetNode ?? picked.targetNode ?? 0;
      const sNode = detected.sourceNode ?? picked.sourceNode;
      const copy = this.synthesizeEventCopy(picked, era, tNode, sNode);

      return {
        ...picked,
        isHighlight: false,
        title: copy.title,
        desc: copy.desc,
        targetNode: tNode,
        sourceNode: sNode,
        thumb: this.pickEventThumb(picked),
        options: this.buildRegularOptions(picked, era)
      };
    }

    // 双门控替换操作选项槽位（eras + requiresTech + 局内 D 标签）
    fillActionSlots(text, era) {
      const unlocked = this.saveStore.getUnlockedSet();
      if (this.engine.tags.fakeExperts) unlocked.add('T0045');
      if (this.engine.tags.academicMud) unlocked.add('T0085');
      if (this.engine.tags.visualDesens) unlocked.add('T0086');
      if (this.engine.tags.videoCollapse) unlocked.add('T0087');

      return String(text || '').replace(/\{([^}]+)\}/g, (full, slotName) => {
        const list = DATA.ACTION_SLOT_POOLS[slotName];
        if (!list || !list.length) return full;
        let valid = list.filter(item =>
          (!item.eras || !item.eras.length || item.eras.includes(era)) &&
          (!item.req || !item.req.length || item.req.every(r => unlocked.has(r)))
        );
        if (!valid.length) {
          valid = list.filter(item => !item.req || !item.req.length);
        }
        const pick = randPick(valid.length ? valid : list);
        return pick ? pick.text : full;
      });
    }

    // 双门控替换路人反馈槽位（严守路人视角，物理隔离幕后词）
    fillFeedbackSlots(text, era) {
      const unlocked = this.saveStore.getUnlockedSet();
      return String(text || '').replace(/\{([^}]+)\}/g, (full, slotName) => {
        const list = DATA.FEEDBACK_SLOT_POOLS[slotName];
        if (!list || !list.length) return full;
        let valid = list.filter(item =>
          (!item.eras || !item.eras.length || item.eras.includes(era)) &&
          (!item.req || !item.req.length || item.req.every(r => unlocked.has(r)))
        );
        if (!valid.length) {
          valid = list.filter(item => !item.req || !item.req.length);
        }
        const pick = randPick(valid.length ? valid : list);
        return pick ? pick.text : full;
      });
    }

    // 高光事件定制选项（作为叙事进度锁例外）：严格校验指定技术编号是否已解锁；未解锁一律只显示 `🔒 编号`
    buildHighlightOptions(hl) {
      const opts = [];
      for (const br of ['A', 'B', 'C', 'D']) {
        const custom = hl.customOptions[br];
        if (!custom) continue;
        const code = custom.code;
        const unlocked = this.saveStore.isUnlocked(code);
        const costG = this.engine.getEffectiveTechCost(code);
        opts.push({
          slot: br,
          techId: code,
          locked: !unlocked,
          label: unlocked ? custom.label : `🔒 ${code}`,
          costG,
          canAfford: unlocked && this.engine.gold >= costG,
          customFeedback: custom.feedback || []
        });
      }
      const magicCustom = hl.customOptions.M;
      const addTaint = this.engine.getMagicTaintCost();
      opts.push({
        slot: 'M',
        techId: 'MAGIC',
        locked: false,
        label: magicCustom ? `✦ ${magicCustom.label}` : `✦ ${DATA.MAGIC_ERA_LABELS[hl.era] || '释放柔和认知迷雾'}`,
        costG: 0,
        addTaint,
        canAfford: true,
        customFeedback: magicCustom ? (magicCustom.feedback || []) : []
      });
      return opts;
    }

    // 智能抽牌：替玩家从同支线已启用技术中筛选最契合当前局势的较优选项
    // 让玩家在科技树中的「禁用」回归个人偏好，不再是影响强度的必做功课
    pickSmartBranchTech(branch, candidates, ev, eraCap) {
      if (!candidates || !candidates.length) return null;
      if (candidates.length === 1) {
        this.lastPickedByBranch[branch] = candidates[0].id;
        return candidates[0];
      }

      const targetComm = COMM_CODES[ev.targetNode ?? 0] || 'N1';
      const gold = this.engine.gold;
      const cf = this.saveStore.getEraCashflow(this.engine.eraIdx);
      const netPos = Math.max(0, cf.net);
      const tags = this.engine.tags || {};
      const prevPicked = this.lastPickedByBranch[branch];

      const scored = candidates.map(t => {
        let score = 0;
        const tEra = DATA.ERA_NUM[t.era] ?? 0;
        const cost = this.engine.getEffectiveTechCost(t.id);

        // 1. 节点精准匹配（避免 N5 专属技能刷在 N1/N2，或 N2 专属刷在 N4）
        if (t.nodes && t.nodes.includes(targetComm)) {
          score += 36;
        } else if (t.nodes && t.nodes.length === 1 && t.nodes[0] === 'N5' && targetComm !== 'N5') {
          score -= 65;
        } else if (t.nodes && t.nodes.length === 1 && t.nodes[0] === 'N2' && targetComm !== 'N2') {
          score -= 30;
        }

        // 2. 事件原型匹配 (M1~M6)
        if (t.events && t.events.includes(ev.proto)) {
          score += 24;
        }

        // 3. 时代自然迭代（允许携带已解锁的靠后时代技术回打前期，可负担时优先推荐，自动规避过时高反噬旧卡）
        const eraDiff = eraCap - tEra;
        if (eraDiff < 0) {
          const lead = -eraDiff;
          if (gold >= cost) score += 24 + Math.min(12, lead * 6);
          else if (gold + netPos * 8 >= cost) score += 8;
          else score -= 24;
        } else if (eraDiff === 0) {
          score += 28;
        } else if (eraDiff === 1) {
          score += 12;
        }
        if (eraCap >= 2 && LEGACY_BACKLASH_TECHS.has(t.id)) {
          score -= 28;
        }

        // 4. 资金可负担性（优先推玩家当前或 10s 弹窗内能买得起的技术）
        if (gold >= cost) {
          score += 30;
        } else if (gold + netPos * 8 >= cost) {
          score += 12;
        } else {
          score -= 26;
        }

        // 5. D 线一次性永久标签防重：尚未点亮的加权，已点亮的退让给其他技术
        const oneTimeTag = ONE_TIME_TAG_BY_TECH[t.id];
        const applied = this.engine.appliedPermOps || new Set();
        if (oneTimeTag) {
          if (tags[oneTimeTag]) score -= 58;
          else score += 24;
        } else if (t.id === 'T0039' || t.id === 'T0010') {
          if (applied.has(t.id)) score -= 58;
          else score += 20;
        }

        // 6. 跨时间与 E 线基建连携加权（放大已铺垫的战术组合）
        const activeE = new Set(cf.activeList.map(x => x.id));
        if (tags.kernelReady && t.id === 'T0023') score += 35;
        if ((tags.fakeExperts || tags.academicMud) && ['T0135', 'T0075', 'AI-03'].includes(t.id)) score += 20;
        if ((tags.visualDesens || tags.videoCollapse) && ['T0023', 'AI-02', 'AI-01'].includes(t.id)) score += 18;
        if (tags.aiCompanion && ['AI-02', 'AI-05'].includes(t.id)) score += 20;
        if ((tags.cooptedSource || applied.has('T0039')) && t.id === 'T0121') score += 20;
        if (activeE.has('T0093') && ['T0125', 'T0049', 'AI-04'].includes(t.id)) score += 16;
        if (activeE.has('T0096') && ['T0125', 'T0078', 'AI-01'].includes(t.id)) score += 16;
        if (activeE.has('AI-08') && ['AI-01', 'AI-02', 'AI-04', 'AI-05'].includes(t.id)) score += 18;
        if (activeE.has('T0060') && ['AI-04', 'AI-05'].includes(t.id)) score += 14;
        if (tags.fakeNewsSite && ['T0049', 'AI-04'].includes(t.id)) score += 16;

        // 7. 轻微防连续复读，保留局内策略新鲜感
        if (t.id === prevPicked) score -= 8;

        return { tech: t, score };
      });

      scored.sort((a, b) => b.score - a.score);
      const maxScore = scored[0].score;
      // 仅在最优梯队（距最高分 12 分以内）中做平滑加权抽样，避免抽到明显错配/废牌
      const topTier = scored.filter(x => x.score >= maxScore - 12);
      const weights = topTier.map(x => Math.exp((x.score - maxScore) / 6));
      const totalW = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * totalW;
      let picked = topTier[0].tech;
      for (let idx = 0; idx < topTier.length; idx++) {
        r -= weights[idx];
        if (r <= 0) {
          picked = topTier[idx].tech;
          break;
        }
      }
      this.lastPickedByBranch[branch] = picked.id;
      return picked;
    }

    // 常规事件 ABCD 4 池抽取（智能择优各抽 1 项 + M 位；未解锁项严格只显示 `🔒 编号`）
    buildRegularOptions(ev, era) {
      const eraCap = DATA.ERA_NUM[era] ?? 0;
      const opts = [];

      for (const br of ['A', 'B', 'C', 'D']) {
        const allBranchTechs = DATA.TECHS.filter(t => t.branch === br);
        const eraBranchTechs = allBranchTechs.filter(t => (DATA.ERA_NUM[t.era] ?? 0) <= eraCap);
        // 仅允许「纯认知/方法论超前且不依赖跨时代硬件基建」的已解锁技术提前进入早期随机池（由 minDrawEra 显式约束）
        const enabledUnlocked = allBranchTechs.filter(t => {
          if (!this.saveStore.isEnabled(t.id)) return false;
          const minEra = (typeof t.minDrawEra === 'number') ? t.minDrawEra : (DATA.ERA_NUM[t.era] ?? 0);
          return minEra <= eraCap;
        });
        const lockedEra = eraBranchTechs.filter(t => !this.saveStore.isUnlocked(t.id));

        let chosen = null;
        let isLocked = false;

        if (enabledUnlocked.length > 0) {
          chosen = this.pickSmartBranchTech(br, enabledUnlocked, ev, eraCap);
          isLocked = false;
        } else if (lockedEra.length > 0) {
          // 本支线尚未解锁任何当前时代技术 → 抽取一个锁态技术作为成长预告（严格仅显 🔒 编号）
          const starter = lockedEra.filter(t => t.prev.length === 0);
          chosen = randPick(starter.length ? starter : lockedEra);
          isLocked = true;
        } else if (eraBranchTechs.length > 0) {
          // 玩家把已解锁的全部禁用了 → 跳过该槽位
          continue;
        }

        if (!chosen) continue;

        const tbl = DATA.ACTION_OPTIONS[br] && DATA.ACTION_OPTIONS[br][ev.id];
        const rawText = (tbl && tbl[chosen.id]) ? tbl[chosen.id] : `${chosen.name}`;
        const label = isLocked ? `🔒 ${chosen.id}` : this.fillActionSlots(rawText, era);
        const costG = this.engine.getEffectiveTechCost(chosen.id);

        opts.push({
          slot: br,
          techId: chosen.id,
          locked: isLocked,
          label,
          costG,
          canAfford: !isLocked && this.engine.gold >= costG,
          customFeedback: null
        });
      }

      const addTaint = this.engine.getMagicTaintCost();
      opts.push({
        slot: 'M',
        techId: 'MAGIC',
        locked: false,
        label: DATA.MAGIC_ERA_LABELS[era] || '✦ 释放柔和认知迷雾',
        costG: 0,
        addTaint,
        canAfford: true,
        customFeedback: null
      });
      return opts;
    }

    // 构造弹窗期间 30% 减速混播队列（混沌讨论 + 7维情绪晴雨表 + 日常底噪）
    buildPopupBuzzQueue(evPayload) {
      const era = this.engine.getEraCode();
      const buzz = [...(evPayload.buzzPool || [])].sort(() => Math.random() - 0.5);
      const moodKey = this.samplePublicMood();
      const eraMoodMap = DATA.ERA_MOOD_POOLS[era] || DATA.ERA_MOOD_POOLS.E1;
      const moodList = [...(eraMoodMap[moodKey] || eraMoodMap.chaos || [])].sort(() => Math.random() - 0.5);

      const q = [];
      if (buzz[0]) q.push({ raw: buzz[0], isMagicHint: false });
      if (moodList[0]) q.push({ raw: moodList[0], isMagicHint: false });
      const n1 = this.generateDailyNoiseTweet(era);
      if (n1) q.push({ raw: n1, isMagicHint: false });
      if (buzz[1]) q.push({ raw: buzz[1], isMagicHint: false });
      if (moodList[1]) q.push({ raw: moodList[1], isMagicHint: false });
      if (buzz[2]) q.push({ raw: buzz[2], isMagicHint: false });
      return q;
    }

    // 玩家执行操作后生成 2 条路人反馈推文，并静默写入已结案余震队列
    onEventResolved(evPayload, opt, method) {
      const era = this.engine.getEraCode();
      this.recordPlayerActionMood(method, opt.techId);

      // 写入已结案余震记忆（最近 8 条）
      this.resolvedEvents.unshift({
        eventId: evPayload.id,
        proto: evPayload.proto || 'M1',
        method,
        landmark: evPayload.landmark || '城南路口',
        community: COMM_CODES[evPayload.targetNode] || 'N4'
      });
      if (this.resolvedEvents.length > 8) this.resolvedEvents.pop();

      // 优先高光定制反馈
      if (opt.customFeedback && opt.customFeedback.length) {
        return opt.customFeedback.map(raw => {
          const p = parseLineTweet(raw);
          return this.makePostObject(p.name, p.text, false, null);
        });
      }

      // 超现实干预 M 反馈
      if (method === 'M') {
        const pool = DATA.MAGIC_FEEDBACK_POOLS[era] || DATA.MAGIC_FEEDBACK_POOLS.E1 || [];
        const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 2);
        return shuffled.map(tpl => {
          const p = parseLineTweet(this.fillFeedbackSlots(tpl, era));
          return this.makePostObject(p.name, p.text, false, null);
        });
      }

      // 43 项常规 DISARM 技术反馈
      const pool = DATA.TECH_FEEDBACK_POOLS[opt.techId] || [];
      const eraValid = pool.filter(it => !it.eras || !it.eras.length || it.eras.includes(era));
      const src = eraValid.length ? eraValid : pool;
      const picked = [...src].sort(() => Math.random() - 0.5).slice(0, 2);
      if (picked.length) {
        return picked.map(it => {
          const p = parseLineTweet(this.fillFeedbackSlots(it.text, era));
          return this.makePostObject(p.name, p.text, false, null);
        });
      }
      return [];
    }

    // 超时或不操作后的推文（蓝线真稳态下出蓝线对照消解，否则出超时发酵）
    onEventIgnored(evPayload) {
      // 未进行人为干预时，舆论中的人为操作负面情绪略有回落
      for (const m of ['irony', 'cynic', 'hostile', 'fatigue', 'uncanny']) {
        this.moodWeights[m] *= 0.85;
      }
      if (this.saveStore.hasBlueTrueEndKey() && evPayload.bluePool && evPayload.bluePool.length) {
        return evPayload.bluePool.slice(0, 3).map(raw => {
          const p = parseLineTweet(raw);
          return this.makePostObject(p.name, p.text, false, null);
        });
      }
      const list = evPayload.ignorePool || [];
      return list.slice(0, 2).map(raw => {
        const p = parseLineTweet(raw);
        return this.makePostObject(p.name, p.text, true, null);
      });
    }

    // =========================================================================
    // 盲听预警池 + 3 层已结案余震回声（严禁带粉边高亮，外观与普通推文一致）
    // =========================================================================
    tryEmitBlindWarning(era, nowSec) {
      const temps = this.engine.getRelativeTemperatures();
      // 找出当前水温最高的社群
      let bestIdx = 0;
      let bestR = temps[0];
      for (let i = 1; i < temps.length; i++) {
        if (temps[i] > bestR) { bestR = temps[i]; bestIdx = i; }
      }

      let tier = 'L0';
      if (bestR >= 0.85) tier = 'L3';
      else if (bestR >= 0.55) tier = 'L2';
      else if (bestR >= 0.25) tier = 'L1';

      const cfg = DATA.BLIND_TIER_CONFIG[tier];
      if (!cfg || cfg.prob <= 0) return null;
      if (Math.random() > cfg.prob) return null;

      // 意象集群锁（L2/L3 连续 25s 锁住发烫社群，制造真实“满屏都在绕着说”体感）
      let commCode = COMM_CODES[bestIdx];
      const lockProb = cfg.lockProb || 0;
      if (this.clusterLock.comm && nowSec < this.clusterLock.untilSec && Math.random() < lockProb) {
        commCode = this.clusterLock.comm;
      } else if (lockProb > 0 && Math.random() < lockProb) {
        this.clusterLock = { comm: commCode, tier, untilSec: nowSec + 25 };
      }

      let chosenRaw = null;
      const echoRate = cfg.echoShare || (tier === 'L3' ? 0.42 : (tier === 'L2' ? 0.38 : 0.25));

      if (this.resolvedEvents.length > 0 && Math.random() < echoRate) {
        const evMem = randPick(this.resolvedEvents);
        const roll = Math.random();
        if (roll < 0.30 && DATA.BLIND_ECHO_LANDMARK[era]) {
          const tpl = this.pickNonRepeating(DATA.BLIND_ECHO_LANDMARK[era], this.recentWarnTexts, 8);
          chosenRaw = tpl ? tpl.replace(/\{事件地标\}/g, evMem.landmark) : null;
        } else if (roll < 0.65 && DATA.BLIND_ECHO_METHOD[evMem.method] && DATA.BLIND_ECHO_METHOD[evMem.method][era]) {
          chosenRaw = this.pickNonRepeating(DATA.BLIND_ECHO_METHOD[evMem.method][era], this.recentWarnTexts, 8);
        } else if (DATA.BLIND_ECHO_PROTO[evMem.proto] && DATA.BLIND_ECHO_PROTO[evMem.proto][era]) {
          chosenRaw = this.pickNonRepeating(DATA.BLIND_ECHO_PROTO[evMem.proto][era], this.recentWarnTexts, 8);
        }
      }

      if (!chosenRaw) {
        const eraObj = DATA.BLIND_WARNING_POOL[era] || DATA.BLIND_WARNING_POOL.E1;
        const commObj = eraObj && eraObj[commCode];
        const tierList = (commObj && commObj[tier]) || [];
        chosenRaw = this.pickNonRepeating(tierList, this.recentWarnTexts, 8);
      }

      if (!chosenRaw) return null;

      // L3 滚烫档：35% 同步劫持顶部滚动快讯
      let tickerAlert = null;
      const tickerProb = cfg.tickerProb || 0;
      if (tickerProb > 0 && Math.random() < tickerProb) {
        const eraObj = DATA.BLIND_WARNING_POOL[era] || DATA.BLIND_WARNING_POOL.E1;
        const tList = eraObj && eraObj[commCode] && eraObj[commCode].tickers;
        if (tList && tList.length) tickerAlert = randPick(tList);
      }

      const parsed = parseLineTweet(chosenRaw);
      return {
        post: this.makePostObject(parsed.name, parsed.text, false, commCode),
        tickerAlert
      };
    }

    pickNonRepeating(pool, recentList, maxWindow) {
      if (!pool || !pool.length) return null;
      const fresh = pool.filter(x => !recentList.includes(x));
      const pick = randPick(fresh.length ? fresh : pool);
      if (pick) {
        recentList.push(pick);
        if (recentList.length > maxWindow) recentList.shift();
      }
      return pick;
    }

    // =========================================================================
    // 日常底噪 + 57 节点网状话题图 + 4 位跨 20 年路人暗线（零数值影响；终章随蓝线进度逐局转晴）
    // =========================================================================
    getCurrentMonth() {
      const idx = Math.min(3, Math.max(0, this.engine.eraIdx || 0));
      const tl = DATA.ERA_TIMELINE[idx];
      if (!tl) return 5;
      const frac = Math.min(1, Math.max(0, ((this.engine.time || 0) - tl.startSec) / Math.max(1, tl.endSec - tl.startSec)));
      const startMs = Date.UTC(tl.startYear, (tl.startMonth || 1) - 1, tl.startDay || 1);
      const endMs = Date.UTC(tl.endYear, (tl.endMonth || 12) - 1, tl.endDay || 31);
      const cur = new Date(startMs + Math.round((endMs - startMs) * frac));
      return cur.getUTCMonth() + 1;
    }

    getCurrentSeason() {
      const m = this.getCurrentMonth();
      if (m >= 3 && m <= 5) return 'spring';
      if (m >= 6 && m <= 8) return 'summer';
      if (m >= 9 && m <= 11) return 'autumn';
      return 'winter';
    }

    matchSeasonGate(seasons, curSeason) {
      if (!seasons || !seasons.length) return true;
      return seasons.includes(curSeason);
    }

    // 联动抽取事件标题与描述：同一次弹窗共享同一组槽位，确保标题与描述严格一致且多周目/同局不易眼熟
    synthesizeEventCopy(ev, era, targetNode, sourceNode) {
      if (!ev) return { title: '', desc: '' };
      const proto = ev.proto || 'M1';
      const pairs = EVENT_VARIANT_PAIRS[proto];
      if (!pairs || !pairs.length) return { title: ev.title, desc: ev.desc };

      const useOriginal = !this.recentEventTitles.includes(ev.title) && Math.random() < 0.25;
      if (useOriginal) {
        this.recentEventTitles.push(ev.title);
        if (this.recentEventTitles.length > 18) this.recentEventTitles.shift();
        return { title: ev.title, desc: ev.desc };
      }

      const eraPlatforms = EVENT_PLATFORM_POOLS[era] || EVENT_PLATFORM_POOLS.E1;
      const tIdx = Math.min(4, Math.max(0, (typeof targetNode === 'number' ? targetNode : (ev.targetNode ?? 0))));
      const sIdx = Math.min(4, Math.max(0, (typeof sourceNode === 'number' ? sourceNode : (ev.sourceNode ?? (tIdx > 0 ? tIdx - 1 : 0)))));
      const tPool = eraPlatforms[tIdx] || eraPlatforms[0];
      const sPool = eraPlatforms[sIdx] || eraPlatforms[0];
      const mediaPool = EVENT_MEDIA_POOLS[era] || EVENT_MEDIA_POOLS.E1;
      const spot = EVENT_SPOT_BY_ID[ev.id] || '同城夜空';

      let best = { title: ev.title, desc: ev.desc };
      for (let attempt = 0; attempt < 6; attempt++) {
        const media = randPick(mediaPool) || mediaPool[0];
        const slots = {
          platform: randPick(tPool),
          srcPlatform: randPick(sPool),
          spot,
          anomaly: randPick(EVENT_ANOMALY_POOLS),
          mediaShort: media.short,
          mediaFull: media.full,
          timeWin: randPick(EVENT_TIMEWIN_POOLS),
          scale: randPick(EVENT_SCALE_POOLS)
        };
        const pair = randPick(pairs);
        const fill = (tpl) => tpl.replace(/\{([a-zA-Z]+)\}/g, (_, k) => slots[k] || '');
        const title = fill(pair.title);
        const desc = fill(pair.desc);
        best = { title, desc };
        if (!this.recentEventTitles.includes(title)) break;
      }

      this.recentEventTitles.push(best.title);
      if (this.recentEventTitles.length > 18) this.recentEventTitles.shift();
      return best;
    }

    getCurrentWeatherTag() {
      const s = this.saveStore.data;
      const h = this.engine.heat;
      if (s.redFirstCleared) {
        const bp = this.saveStore.getBlueProgress ? this.saveStore.getBlueProgress() : 0;
        if (h >= 72) return 'crisis';
        if (h >= 46) return 'rain';
        if (bp >= 0.78) return 'sunny';
        if (bp >= 0.50) return (this.engine.eraIdx <= 1 && h < 28) ? 'sunny' : 'partly';
        if (bp >= 0.22) return (this.engine.eraIdx === 3 && h >= 22) ? 'haze' : 'mist';
        // 刚进入第四幕（0~22% 进度）：灰霾弥漫
        return h >= 36 ? 'rain' : 'haze';
      }
      if (h >= 70) return 'crisis';
      if (h >= 36) return 'rain';
      return 'sunny';
    }

    matchWeatherGate(gate, city) {
      if (!gate || gate === '任意') return true;
      if (gate.includes('蓝线') && this.saveStore.isBlueModeActive()) return true;
      if (gate.includes('晴') && (city === 'sunny' || city === 'partly')) return true;
      if (gate.includes('雨') && (city === 'rain' || city === 'crisis')) return true;
      if (gate.includes('危机') && city === 'crisis') return true;
      if (gate.includes('霾') && (city === 'haze' || city === 'mist')) return true;
      return false;
    }

    // 终章专属：根据已点亮的蓝线建制与舆论场深耕等级，在信息流中自然浮现「世界变好」的温暖推文
    tryEmitBlueWarmPost() {
      if (!this.saveStore.isBlueModeActive()) return null;
      const bp = this.saveStore.getBlueProgress ? this.saveStore.getBlueProgress() : 0;
      // 随蓝线总进度平滑提升温暖推文出现概率（12% → 52%）
      const chance = 0.12 + bp * 0.40;
      if (Math.random() > chance) return null;

      const unlocked = this.saveStore.getUnlockedSet();
      const warmSrc = (DATA.BLUE_WARM_POSTS && Object.keys(DATA.BLUE_WARM_POSTS).length)
        ? DATA.BLUE_WARM_POSTS
        : BLUE_WARM_POSTS;
      const pools = [];
      const addPool = (key, weight) => {
        const list = warmSrc[key];
        if (list && list.length && weight > 0) pools.push({ key, list, weight });
      };

      const lv0 = this.saveStore.getBlueSphereLevel(0);
      const lv1 = this.saveStore.getBlueSphereLevel(1);
      const lv2 = this.saveStore.getBlueSphereLevel(2);
      const lv3 = this.saveStore.getBlueSphereLevel(3);
      const lv4 = this.saveStore.getBlueSphereLevel(4);

      if (lv0 > 0 || unlocked.has('C00062') || unlocked.has('C00073')) addPool('N1', 1 + lv0 * 0.8);
      if (lv1 > 0 || unlocked.has('C00008') || unlocked.has('C00125')) addPool('N2', 1 + lv1 * 0.8);
      if (lv2 > 0 || unlocked.has('C00142') || unlocked.has('C00101') || unlocked.has('C00147')) addPool('N3', 1 + lv2 * 0.8);
      if (lv3 > 0 || unlocked.has('C00017') || unlocked.has('C00021') || unlocked.has('C00024') || unlocked.has('C00212')) addPool('N4', 1.2 + lv3 * 0.8);
      if (lv4 > 0 || unlocked.has('C00174')) addPool('N5', 1 + lv4 * 0.8);
      if (bp >= 0.35 || unlocked.has('C00080') || unlocked.has('C00022')) addPool('GLOBAL', 1.2 + bp * 2.0);

      if (!pools.length) return null;
      const totW = pools.reduce((s, p) => s + p.weight, 0);
      let r = Math.random() * totW;
      let chosen = pools[0];
      for (const p of pools) {
        r -= p.weight;
        if (r <= 0) { chosen = p; break; }
      }
      const raw = this.pickNonRepeating(chosen.list, this.recentNoise, 16);
      if (!raw) return null;
      const parsed = parseLineTweet(raw);
      const commHint = /^N[1-5]$/.test(chosen.key) ? chosen.key : null;
      return this.makePostObject(parsed.name, parsed.text, false, commHint);
    }

    fillDailyNoiseSlots(text, era, city) {
      const season = this.getCurrentSeason();
      return String(text || '').replace(/\{([^}]+)\}/g, (full, slotName) => {
        const list = DATA.DAILY_NOISE_SLOTS[slotName];
        if (!list || !list.length) return full;
        let valid = list.filter(it =>
          (!it.eras || !it.eras.length || it.eras.includes(era)) &&
          this.matchWeatherGate(it.weather, city) &&
          this.matchSeasonGate(it.seasons, season)
        );
        if (!valid.length) {
          valid = list.filter(it =>
            (!it.eras || !it.eras.length || it.eras.includes(era)) &&
            this.matchSeasonGate(it.seasons, season)
          );
        }
        if (!valid.length) valid = list.filter(it => !it.eras || it.eras.includes(era));
        const pick = randPick(valid.length ? valid : list);
        return pick ? pick.text : full;
      });
    }

    generateDailyNoiseTweet(era) {
      const city = this.getCurrentWeatherTag();
      const candidates = [];
      for (const dim of DATA.DAILY_NOISE_DIMS) {
        for (const tpl of dim.templates) {
          const eraOk = !tpl.eras || !tpl.eras.length || tpl.eras.includes(era);
          const wxOk = this.matchWeatherGate(tpl.weather, city);
          if (eraOk && wxOk) candidates.push(tpl.text);
        }
      }
      if (!candidates.length) return null;
      let picked = '';
      for (let k = 0; k < 5; k++) {
        const raw = randPick(candidates);
        const filled = this.fillDailyNoiseSlots(raw, era, city);
        if (!this.recentNoise.includes(filled)) { picked = filled; break; }
        picked = filled;
      }
      this.recentNoise.push(picked);
      if (this.recentNoise.length > 14) this.recentNoise.shift();
      return picked;
    }

    trySparkRandomTopic(era) {
      const city = this.getCurrentWeatherTag();
      const season = this.getCurrentSeason();
      if (this.topicState.active.length >= 2) return;

      const activeIds = new Set(this.topicState.active.map(a => a.topic.id));
      const suppressedIds = new Set();
      const boostedIds = new Set();
      for (const a of this.topicState.active) {
        (a.topic.suppresses || []).forEach(id => suppressedIds.add(id));
        (a.topic.activates || []).forEach(id => boostedIds.add(id));
      }

      const weighted = [];
      for (const t of DATA.DAILY_TOPICS) {
        if (activeIds.has(t.id)) continue;
        if (suppressedIds.has(t.id)) continue;
        if (!t.repeatable && this.topicState.completed.has(t.id)) continue;
        if (t.repeatable && (this.topicState.cooldowns[t.id] || 0) > 0) continue;
        if (t.locked && !this.topicState.unlocked.has(t.id)) continue;
        if (!this.matchSeasonGate(t.seasons, season)) continue;
        const eraOk = t.eras.includes(era) || (this.saveStore.isBlueModeActive() && t.eras.includes('蓝线'));
        if (!eraOk) continue;

        let w = t.repeatable ? 0.65 : 1.0;
        if (boostedIds.has(t.id)) w *= 4.0;
        if (t.weatherBias && this.matchWeatherGate(t.weatherBias, city)) w *= 1.8;
        weighted.push({ topic: t, w });
      }
      if (!weighted.length) return;
      const total = weighted.reduce((s, x) => s + x.w, 0);
      let r = Math.random() * total;
      let chosen = weighted[0].topic;
      for (const x of weighted) {
        r -= x.w;
        if (r <= 0) { chosen = x.topic; break; }
      }

      // 抑制冲突中的活跃话题
      if (chosen.suppresses && chosen.suppresses.length) {
        this.topicState.active = this.topicState.active.filter(a => !chosen.suppresses.includes(a.topic.id));
      }
      this.topicState.active.push({ topic: chosen, idx: 0 });
    }

    completeTopicSlot(slot) {
      const t = slot.topic;
      this.topicState.active = this.topicState.active.filter(a => a !== slot);
      if (t.repeatable) {
        this.topicState.cooldowns[t.id] = 6;
      } else {
        this.topicState.completed.add(t.id);
      }
      for (const k of Object.keys(this.topicState.cooldowns)) {
        if (k !== t.id && this.topicState.cooldowns[k] > 0) this.topicState.cooldowns[k] -= 1;
      }
      (t.unlocks || []).forEach(id => this.topicState.unlocked.add(id));
    }

    // 4 位跨 20 年路人暗线（无粉边、最小间隔 8 帖、与关联话题同步触发 ×5 权重）
    tryEmitCitizenArcPost(era) {
      const activeTopicIds = new Set(this.topicState.active.map(a => a.topic.id));
      const isAct3Blue = this.saveStore.isBlueModeActive();
      const candidates = [];

      for (const arc of DATA.CITIZEN_ARCS) {
        const nodes = arc.nodes || [];
        const idx = this.citizenProgress[arc.id] || 0;
        if (idx >= nodes.length) continue;
        // 终幕无操作通关路线中，保留每位暗线路人的最后一个谢幕节点（C*-16）到 2026.12.31 终幕统一登场
        if (isAct3Blue && this.engine.interventionsCount === 0 && idx === nodes.length - 1) continue;
        if (this.totalAmbientPosts - (this.citizenLastPostSeq[arc.id] || -99) < 8) continue;

        const nextNode = nodes[idx];
        const postEra = nextNode.era;
        const eraMatch = postEra === era || (isAct3Blue && era === 'E4' && (postEra === 'Act3' || postEra === '蓝线'));
        if (!eraMatch) continue;

        let w = 1.0;
        const hooks = nextNode.hooks || [];
        if (hooks.some(h => activeTopicIds.has(h))) w *= 5.0;
        candidates.push({ arc, node: nextNode, w });
      }

      if (!candidates.length) return null;
      const baseChance = candidates.some(c => c.w > 1) ? 0.22 : 0.10;
      if (Math.random() > baseChance) return null;

      const total = candidates.reduce((s, c) => s + c.w, 0);
      let r = Math.random() * total;
      let picked = candidates[0];
      for (const c of candidates) {
        r -= c.w;
        if (r <= 0) { picked = c; break; }
      }

      this.citizenProgress[picked.arc.id] += 1;
      this.citizenLastPostSeq[picked.arc.id] = this.totalAmbientPosts;
      const handle = String(picked.node.handle || '@城市路人').replace(/^@/, '').trim();
      const commMatch = String(picked.arc.traj || '').match(/N[1-5]/);
      return this.makePostObject(handle, picked.node.text, false, commMatch ? commMatch[0] : null);
    }

    // 生成一条常规生态推文（盲听预警 > 路人暗线 > 网状热议话题 > 日常底噪）
    emitOneEcoPost(nowSec) {
      const era = this.engine.getEraCode();
      this.totalAmbientPosts += 1;

      // 1. 盲听水温预警 + 余震
      const blindHit = this.tryEmitBlindWarning(era, nowSec);
      if (blindHit) return blindHit;

      // 2. 4 位跨 20 年路人暗线
      const citizenPost = this.tryEmitCitizenArcPost(era);
      if (citizenPost) return { post: citizenPost, tickerAlert: null };

      // 2.5 终章蓝线温暖生态推文（随蓝线建制与舆论场深耕进度逐局增多，让玩家亲眼看到世界变好）
      const blueWarm = this.tryEmitBlueWarmPost();
      if (blueWarm) return { post: blueWarm, tickerAlert: null };

      // 3. 57 节点网状话题图
      if (this.topicState.active.length === 0 || (this.topicState.active.length === 1 && Math.random() < 0.28)) {
        this.trySparkRandomTopic(era);
      }
      if (this.topicState.active.length > 0 && Math.random() < 0.42) {
        const slot = randPick(this.topicState.active);
        const raw = slot.topic.tweets[slot.idx++];
        if (slot.idx >= slot.topic.tweets.length) {
          this.completeTopicSlot(slot);
        }
        if (raw) {
          const parsed = parseLineTweet(raw);
          return { post: this.makePostObject(parsed.name, parsed.text, false, null), tickerAlert: null };
        }
      }

      // 4. 日常生活底噪
      const noiseRaw = this.generateDailyNoiseTweet(era);
      if (noiseRaw) {
        const parsed = parseLineTweet(noiseRaw);
        return { post: this.makePostObject(parsed.name, parsed.text, false, null), tickerAlert: null };
      }
      return null;
    }

    // =========================================================================
    // 顶部滚动快讯池（55% 官方废话 / 20% 挂钩 / 24% 冷笑话 / 1% Meta 彩蛋）
    // =========================================================================
    generateProceduralTicker(era) {
      const tpl = randPick(DATA.NEWS_TICKER_TEMPLATES);
      if (!tpl) return '';
      return tpl.replace(/\{([^}]+)\}/g, (full, slotName) => {
        const list = DATA.NEWS_TICKER_SLOTS[slotName] || [];
        const valid = list.filter(it => !it.eras || it.eras.includes(era));
        const pick = randPick(valid.length ? valid : list);
        return pick ? pick.text : full;
      });
    }

    rollNewsTicker() {
      const era = this.engine.getEraCode();
      const fixed = DATA.NEWS_TICKER_FIXED || {};
      const getList = (cat) => (fixed[cat] && fixed[cat][era]) || [];
      const r = Math.random();
      let text = '';
      if (r < 0.01) {
        const metaPool = [...getList('meta')];
        if (this.saveStore && this.saveStore.data && this.saveStore.data.redFirstCleared) {
          metaPool.push('系统设置：你知道吗，你可以以五倍速加速游戏。');
        }
        if (metaPool.length) {
          text = this.pickNonRepeating(metaPool, this.recentTickers, 12);
        }
      } else if (r < 0.25 && getList('joke').length) {
        text = this.pickNonRepeating(getList('joke'), this.recentTickers, 12);
      } else if (r < 0.45 && getList('hook').length) {
        text = this.pickNonRepeating(getList('hook'), this.recentTickers, 12);
      } else {
        if (Math.random() < 0.45) {
          text = this.generateProceduralTicker(era);
        } else {
          text = this.pickNonRepeating(getList('official'), this.recentTickers, 12);
        }
      }
      return text || '本地气象提示：今日城区多云间晴，早晚温差较大，市民出行请注意增减衣物';
    }

    makePostObject(name, text, isMagicHint = false, hintComm = null) {
      const era = this.engine.getEraCode();
      const baseEngagement = era === 'E1' ? 1 : (era === 'E2' ? 4 : (era === 'E3' ? 14 : 20));
      const c = Math.max(1, Math.floor((Math.random() * 14 + 1) * baseEngagement));
      const r = Math.max(0, Math.floor((Math.random() * 18) * baseEngagement));
      const l = Math.max(2, Math.floor((Math.random() * 46 + 4) * baseEngagement));
      const fmtNum = (n) => (n >= 10000 ? (n / 10000).toFixed(1) + 'w' : String(n));
      return {
        av: this.pickAvatar(name, hintComm),
        name,
        verify: this.isVerifiedAccount(name),
        ai: era === 'E4' && /AI|赛博|智能|快讯引擎/.test(name),
        time: '刚刚',
        text,
        magic: !!isMagicHint,
        c: fmtNum(c),
        r: fmtNum(r),
        l: fmtNum(l)
      };
    }
  }

  root.MG_ENGINE = root.MG_ENGINE || {};
  root.MG_ENGINE.NarrativeDirector = NarrativeDirector;
  root.MG_ENGINE.parseLineTweet = parseLineTweet;
})(window);
