/* 《魔法少女的终结》统一操作选项拼装系统（方案 A：6 字段语义名片 + 媒介感知模板 + 特色例外覆写）
 * 主数据源 — 直接维护本文件；老 81 个常规事件、E3/E4 高光回退、以及后续新增事件全部共用本套拼装引擎。
 *
 * 渲染优先级：
 *   1. OPTION_OVERRIDES[eventId][techId]  （特色定制或拼装别扭的例外，最高优先级）
 *   2. TECH_OPTION_TEMPLATES[techId]      （按事件 ctx.mediaKind 自动分流 + 填槽）
 *   3. 兜底回退
 *
 * 事件名片 ev.ctx 严格词性规范（6 字段）：
 *   - mediaKind : 'image' | 'video' | 'text' | 'audio' | 'report'
 *   - place     : 纯场所/平台名词（3~9字，不带“在/上”），如 '三中千吧'、'同城浪博'
 *   - content   : 纯内容名词短语（4~10字，不带动词），如 '操场粉光偷拍帖'、'国际期刊观测论文'
 *   - actor     : 纯发布者/相关方名词（2~8字），如 '发图高中生'、'林教授'、'千万粉大V'
 *   - coverStory: 纯名词性借口（4~10字，严禁整句主谓宾），如 '楼盘激光试灯'、'仪器校准误报'
 *   - truthFact : 短小事实句（6~14字，专供 T0042 一粒真话），如 '晚自习确实停电两秒'
 */
(function (root) {
  root.MG_DATA = root.MG_DATA || {};

  // ==================== 1. 43 项红方 A/B/C/D 媒介感知人话模板 ====================
  root.MG_DATA.TECH_OPTION_TEMPLATES = {
    // --- A 线：删控工具 (7) ---
    T0123: {
      default: '以「{删帖理由}」为由直接删除{place}的{content}',
      byMedia: {
        video:  '以「{删帖理由}」为由紧急下架{place}的{content}',
        audio:  '撤下{place}流出的{content}与关联转帖',
        report: '撤下{place}转载的{content}及衍生讨论帖'
      }
    },
    T0047: {
      default: '以「{封控由头}」为由临时锁死{place}并清扫{content}',
      byMedia: {
        video:  '以「{封控由头}」为由封控{place}并全端屏蔽{content}',
        audio:  '以「{封控由头}」为由封锁{content}外链并冻结{place}',
        report: '以「{封控由头}」为由全网屏蔽{content}外链并锁定评论'
      }
    },
    T0048: {
      default: '以{施压名义}联系{actor}，施压其自行撤下{content}'
    },
    T0124: {
      default: '批量套用「{举报条款}」规则，集中举报{content}违规下架',
      byMedia: {
        image:  '批量套用「{举报条款}」规则，集中举报{content}下架',
        video:  '批量套用「{举报条款}」规则，触发{content}自动下架',
        audio:  '借「{举报条款}」集中投诉{content}违规下架',
        report: '借「{举报条款}」投诉{place}转载的{content}违规下架'
      }
    },
    T0125: {
      default: '在{place}对{content}及{过滤词}开启阴影过滤，令其仅自己可见'
    },
    T0121: {
      default: '将{content}压出{place}前排并{算法拦截位}'
    },
    'AI-01': {
      default: '在聚合端与摘要层将{content}措辞静默改为「{语义替换调}」',
      byMedia: {
        image: '在图片压缩瞬间将{content}里的粉光重绘为{画面替换物}',
        video: '在视频转码瞬间将{content}里的粉光改绘为{画面替换物}',
        audio: '静默篡改{content}的转写字幕与摘要为「{语义替换调}」'
      }
    },

    // --- B 线：公关话术 (12) ---
    T0084: {
      default: '翻出几年前的类似旧闻截图，指认{content}属老调重弹',
      byMedia: {
        image: '放出{旧素材源}做对比，指认{content}系移花接木',
        video: '放出{旧素材源}做对比，指认{content}系旧片翻炒'
      }
    },
    T0044: {
      default: '抢先在{place}散播{content}实为{coverStory}，带偏首轮观感'
    },
    T0023: {
      default: '安排{认领主体}顺势认领{content}，称系自家预热策划',
      byMedia: {
        image:  '安排{认领主体}发声明认领，称{content}画面系自家宣传测试',
        video:  '安排{认领主体}发声明认领，称{content}画面系自家宣传拍摄',
        audio:  '安排{认领主体}顺水推舟认领，称{content}提到的亮光系自家活动',
        report: '安排{认领主体}主动发声明认领，称{content}提及的异象系自家前期测试'
      }
    },
    T0042: {
      default: '大方承认{truthFact}，再将{content}提及的异象定性为{科学搪塞}',
      byMedia: {
        image: '大方承认{truthFact}，再将{content}画面定性为{科学搪塞}',
        video: '大方承认{truthFact}，再将{content}画面定性为{科学搪塞}'
      }
    },
    'AI-02': {
      default: '按兴趣画像向{place}受众千人千面推送{定制辟谣向}'
    },
    T0040: {
      default: '围绕{content}在{place}刷屏「{苛求门槛}」，劝退围观路人'
    },
    T0079: {
      default: '把{place}关于{content}的讨论引向阵营互喷，耗尽围观精力'
    },
    T0135: {
      default: '以「{污名标签}」为由深挖{actor}黑料，动摇{content}可信度'
    },
    T0075: {
      default: '以「{权威裂痕}」带节奏群嘲{actor}，瓦解{content}的可信度',
      byMedia: {
        report: '以「{权威裂痕}」群嘲{actor}草率定调，瓦解{content}的公信力'
      }
    },
    'AI-03': {
      default: '合成有公式与{模拟实验}的证伪长文，正面拆解{content}'
    },
    T0022: {
      default: '往{content}的讨论里混入{荒诞阴谋论}，令普通路人一笑置之'
    },
    T0122: {
      default: '将追问{content}的较真网友导流至{封闭孤岛}，隔绝大众视野'
    },

    // --- C 线：引流泛洪 (13) ---
    T0016: {
      default: '在{place}穿插投放大量{震惊标题}，抢走{content}的点击',
      byMedia: {
        audio:  '在门户与社交首页投放{震惊标题}，抢走{content}的关注',
        report: '在新闻客户端与社交广场投放{震惊标题}，抢走{content}的热度'
      }
    },
    T0077: {
      default: '紧急空降{顶流八卦}霸榜，将{content}压出热榜首页'
    },
    T0068: {
      default: '借势放大今日{真实突发}，自然冲淡{content}的讨论热度'
    },
    T0115: {
      default: '把{content}迅速做成{玩梗二创}，用笑料稀释严肃性',
      byMedia: {
        video: '把{content}迅速剪成{玩梗二创}，用笑料稀释严肃性'
      }
    },
    T0078: {
      default: '向{place}灌入大量{反转杂讯}，让围观{content}的人刷到倦怠'
    },
    'AI-05': {
      default: '向关注{content}的人群精准投喂{情绪安抚流}，转移注意力'
    },
    T0046: {
      default: '用大量{SEO占坑词}占满相关搜索首页，埋掉{content}入口'
    },
    T0015: {
      default: '往{content}的关联话题里灌满{洗广场素材}，洗白实时广场'
    },
    T0102: {
      default: '抢先用{真空百科项}填满相关新词的百科与问答首条'
    },
    T0116: {
      default: '抢占{content}前排高赞评论，铺满「{控评口径}」'
    },
    T0049: {
      default: '砸重金向全平台倾泻{全域杂讯流}，彻底淹没{content}'
    },
    'AI-04': {
      default: '生成海量{AI续写语料}灌入检索源，淹死{content}原声'
    },
    T0018: {
      default: '向正在围观{content}的圈层密集投放{精准买量广告}'
    },

    // --- D 线：长线布局 (11) ---
    T0045: {
      default: '请{假专家头衔}出面受访，将{content}提及的异象定性为{伪科学结论}',
      byMedia: {
        image: '请{假专家头衔}出面受访，将{content}画面定性为{伪科学结论}',
        video: '请{假专家头衔}出面受访，将{content}画面定性为{伪科学结论}'
      }
    },
    T0097: {
      default: '动用平时攒足口碑的{权威人设号}发声，盖章{content}系误判'
    },
    T0098: {
      default: '调度{伪新闻站矩阵}同步发平淡通稿，压过{content}原声'
    },
    T0039: {
      default: '故意给热传大号喂一份{钓鱼假料}，再反手将{content}一并打假'
    },
    T0100: {
      default: '联系已赞助合作的{真实信源方}，主动将{content}轻巧压成小事'
    },
    T0010: {
      default: '引导热衷理性的{义务打假侠}涌入{place}，自发拆解{content}'
    },
    T0085: {
      default: '向检索区与{place}投放{假研究文本}，把{content}拖进考据泥潭'
    },
    T0086: {
      default: '主动撒出一批{假图素材}，把{content}拖进「一眼假」',
      byMedia: {
        text:   '主动撒出一批{假图素材}搅局，拉低{content}的整体可信度',
        audio:  '主动撒出一批{假图素材}混淆视听，拉低{content}的可信度',
        report: '主动撒出一批{假图素材}混入讨论，拉低{content}的可信度'
      }
    },
    T0087: {
      default: '火速放出{假视频花絮}，让路人以为{content}纯属特效恶搞',
      byMedia: {
        text:   '火速放出{假视频花絮}，让路人觉得{content}全是剧本整活',
        audio:  '火速放出{假视频花絮}，把{content}带偏成娱乐恶搞',
        report: '火速向热流投放{假视频花絮}，冲淡{content}的严肃感'
      }
    },
    'AI-06': {
      default: '借底层对话偏置通过{AI伴侣引导}，将{content}话题拉回日常'
    },
    'AI-07': {
      default: '在{place}顺势刷屏「{骗子红利话术}」，瓦解公众对{content}的信任'
    }
  };

  // ==================== 2. 既有 81 个常规事件 + E3/E4 高光事件 6 字段语义名片 ====================
  root.MG_DATA.EVENT_OPTION_CTX = {
    // --- E1 门户与论坛时代 (19) ---
    'E1-M1-N1':       { mediaKind: 'image',  place: '三中千吧',         content: '操场粉光偷拍帖',     actor: '发图高中生',       coverStory: '楼盘激光试灯',     truthFact: '晚自习确实停电两秒' },
    'E1-M1-N4':       { mediaKind: 'text',   place: '本地生活论坛',     content: '302路末班车目击帖',  actor: '发帖夜班乘客',     coverStory: '高架广告灯箱反光', truthFact: '南桥路段确有反光急刹' },
    'E1-M2-N1':       { mediaKind: 'image',  place: '全市中学千吧',     content: '晚自习粉光目击帖',   actor: '带头盖楼学生',     coverStory: '体育场试灯演练',   truthFact: '城南夜空确有短暂亮光' },
    'E1-M2-N2':       { mediaKind: 'text',   place: '灵异千吧',         content: '高架桥两百楼目击串', actor: '热帖楼主与跟帖人', coverStory: '老电影剧照拼贴',   truthFact: '高架夜间确常有车灯折影' },
    'E1-M2-N3':       { mediaKind: 'image',  place: '猫窝望角热帖榜',   content: '城南发光置顶图帖',   actor: '论坛发帖大户',     coverStory: '新网游线下病毒营销', truthFact: '城南当晚确有市民抬头看天' },
    'E1-M2-N4':       { mediaKind: 'text',   place: '同城生活论坛',     content: '市民杂谈发光目击帖', actor: '开帖本地市民',     coverStory: '新广场户外大屏调试', truthFact: '昨晚八点半城南确有闪光' },
    'E1-M3-N1N2':     { mediaKind: 'image',  place: '灵异吧与神秘学站', content: '搬运的校园生图帖',   actor: '搬运考据帖主',     coverStory: '千吧手电筒恶作剧', truthFact: '原图确出自中学生手机' },
    'E1-M3-N1N3':     { mediaKind: 'image',  place: '娱乐杂谈大站',     content: '中学生飞影打包图集', actor: '搬运网文号主',     coverStory: '动漫展线下快闪',   truthFact: '照片确是学生课间所拍' },
    'E1-M3-N2N3':     { mediaKind: 'image',  place: '大门户奇闻频道',   content: '异象分析转载帖',     actor: '奇闻频道外包编辑', coverStory: '镜头眩光误判',     truthFact: '帖内照片确多拍自本市' },
    'E1-M3-N3N4':     { mediaKind: 'report', place: '门户与晚报电子版', content: '粉光社会新闻图文',   actor: '都市报社会版编辑', coverStory: '晚报奇闻猎奇稿件', truthFact: '近日确有不少市民来信' },
    'E1-M3-N4N5':     { mediaKind: 'text',   place: '民生论坛与留言板', content: '市民晒热线占线帖',   actor: '呼吁打热线的网民', coverStory: '雷雨季咨询电话拥堵', truthFact: '晚报与气象热线确有占线' },
    'E1-M4-N1':       { mediaKind: 'image',  place: '中学千吧',         content: '八点半操场打卡帖',   actor: '发起蹲守的学生',   coverStory: '考前跟风起哄解压', truthFact: '近期晚霞云层确实发粉' },
    'E1-M4-N2':       { mediaKind: 'image',  place: '本地灵异千吧',     content: '万楼曲线考据神帖',   actor: '发曲线分析的博主', coverStory: '画图软件民科分析', truthFact: '原图暗部确有洋红噪点' },
    'E1-M4-N3':       { mediaKind: 'image',  place: '地方小站与博客圈', content: '互转洗稿粉光旧图',   actor: '高流量个人博客主', coverStory: '小站互抄蹭点击',   truthFact: '早期确流出一组城南糊图' },
    'E1-M4-N4':       { mediaKind: 'text',   place: '小区业主论坛与群', content: '连聊三天的夜空热帖', actor: '本地小区TT群主',   coverStory: '工地探照灯与气象球', truthFact: '南边工地夜间确常有亮光' },
    'E1-M5-Media':    { mediaKind: 'audio',  place: '918交通广播与论坛', content: '热线爆料录音',         actor: '来电车主与节目导播', coverStory: '听众串通电话恶作剧', truthFact: '节目确接进三通听众来电' },
    'E1-M5-Acad':     { mediaKind: 'report', place: '都市晚报与本地论坛', content: '林教授署名短评',     actor: '退休物理系林教授', coverStory: '仅看糊图的主观猜测', truthFact: '林教授确查看过市民来片' },
    'E1-M6-Fade':     { mediaKind: 'text',   place: '门户社会版评论区', content: '追问旧图的高赞热评', actor: '带头翻旧账的网民', coverStory: '假图撤稿后的乌龙', truthFact: '上周确挂过一则城南奇闻' },
    'E1-M6-Backlash': { mediaKind: 'image',  place: '本地论坛与TT群',   content: '404原帖打包截图包',  actor: '上传截图包的搬运工', coverStory: '盗号木马诱饵包',   truthFact: '早期确有违规水帖被清理' },

    // --- E2 移动社交时代 (20) ---
    'E2-M1-N1':       { mediaKind: 'image',  place: '高校浪博广场',     content: '夜跑九宫格粉光原博', actor: '夜跑发博大学生',   coverStory: '社团荧光快闪慢门', truthFact: '体育馆外墙确有夜景灯带' },
    'E2-M1-N4':       { mediaKind: 'video',  place: '同城浪博与微讯群', content: '老街停电九宫格与瞬拍', actor: '夜市摊主与路人', coverStory: '电路跳闸电弧反光', truthFact: '商业街昨晚确曾短暂跳闸' },
    'E2-M2-N1':       { mediaKind: 'image',  place: '浪博实时热搜榜',   content: '魔法少女空降词条帖', actor: '话题主持人与学生', coverStory: '四月新番买榜造势', truthFact: '话题里确有不少夜景实拍' },
    'E2-M2-N2':       { mediaKind: 'text',   place: '青瓣小组与浪博超话', content: '万字粉光时间轴长帖', actor: '考据组核心楼主', coverStory: '外地旧图拼贴神帖', truthFact: '往年网上确存零星糊图' },
    'E2-M2-N3':       { mediaKind: 'video',  place: '浪博热门视频榜',   content: '15秒夜间发光瞬拍原片', actor: '瞬拍路人作者',   coverStory: 'LED航拍玩具试飞',  truthFact: '视频确拍自本地夜间街道' },
    'E2-M2-N4':       { mediaKind: 'image',  place: '浪博同城定位广场', content: '上百条市民目击短博', actor: '高互动本地市民',   coverStory: '晚霞滤镜跟风打卡', truthFact: '昨夜城南云层确反射霞光' },
    'E2-M3-N1N2':     { mediaKind: 'image',  place: '青瓣灵异组与知否', content: '高校夜跑原图深扒帖', actor: '青瓣楼主与知否答主', coverStory: '手机高ISO炫光误判', truthFact: '原图确为大学生手机直拍' },
    'E2-M3-N1N3':     { mediaKind: 'image',  place: '浪博营销号矩阵',   content: '搬运爆火的校园九宫格', actor: '娱乐猎奇营销号',   coverStory: '营销号震惊体凑数', truthFact: '素材确搬自高校学生浪博' },
    'E2-M3-N2N3':     { mediaKind: 'image',  place: '浪博热门转发流',   content: '十年粉光时间轴九图', actor: '头部猎奇大号运营方', coverStory: '大号洗稿骗转发', truthFact: '长图确汇总了历年网帖' },
    'E2-M3-N3N4':     { mediaKind: 'video',  place: '浪博首页与好友圈', content: '千万粉大V转发原博',  actor: '千万粉娱乐大V团队', coverStory: '艺人团队蹭热互动', truthFact: '大V确顺手转发了路人视频' },
    'E2-M3-N4N5':     { mediaKind: 'text',   place: '气象与都市报官博', content: '集体艾特追问热评',   actor: '带头艾特官博大号', coverStory: '跟风玩梗刷屏官博', truthFact: '网友确高度关注昨晚亮光' },
    'E2-M4-N1':       { mediaKind: 'image',  place: '校园超话与高校墙', content: '寻找粉光打卡接龙帖', actor: '高校墙皮下管理员', coverStory: '美颜滤镜打卡活动', truthFact: '近期多所高校晚霞确偏粉' },
    'E2-M4-N2':       { mediaKind: 'image',  place: '浪博转发树',       content: '404已删除拼接长图',  actor: '制作长图的原博主', coverStory: '灰产借404套路引流', truthFact: '部分旧博确因违规被处理' },
    'E2-M4-N3':       { mediaKind: 'text',   place: '浪博与微讯公众号', content: '同题奇闻洗稿推文',   actor: '二次元自媒体矩阵', coverStory: '自媒体互洗赚阅读', truthFact: '各号确在讨论同一批旧片' },
    'E2-M4-N4':       { mediaKind: 'text',   place: '好友圈与本地职场群', content: '市民热议图文链接', actor: '职场大群转发活跃者', coverStory: '茶余饭后以讹传讹', truthFact: '早晚通勤天色确有异常云彩' },
    'E2-M5-Media':    { mediaKind: 'report', place: '主流媒体蓝V浪博',  content: '都市晨报现场核实快讯', actor: '都市晨报新媒体主编', coverStory: '纸媒例行线索采风', truthFact: '报社确派员去街区了解情况' },
    'E2-M5-Acad':     { mediaKind: 'report', place: '浪博学术与科普圈', content: '实名大V联名长帖',    actor: '实名科普大V',      coverStory: '大V联手造势博声量', truthFact: '气象空域确偶有未记录光学' },
    'E2-M5-Gov':      { mediaKind: 'report', place: '气象官博与热搜广场', content: '官方回应延伸解读帖', actor: '带节奏解读大号',  coverStory: '非雷电人造光误读', truthFact: '当晚确实没有强对流雷暴' },
    'E2-M6-Fade':     { mediaKind: 'video',  place: '浪博实时热搜榜',   content: '回温的老街停电瞬拍', actor: '重发补档的热心博主', coverStory: '冷饭翻炒蹭榜空位', truthFact: '前几天老街确有过停电热议' },
    'E2-M6-Backlash': { mediaKind: 'image',  place: '热搜与知否热榜',   content: '物业晒排期打脸原博', actor: '涉事物业与晒图员工', coverStory: '外包商家乌龙闹剧', truthFact: '广告公司蹭热认领确属草率' },

    // --- E3 短视频与算法时代 (21) ---
    'E3-M1-N1':       { mediaKind: 'video',  place: '抖影同城与校园号', content: '街舞社15秒排练原片', actor: '街舞社团长与老师', coverStory: '社团轻剪光效整活', truthFact: '排练视频确为夜间实拍' },
    'E3-M1-N4':       { mediaKind: 'video',  place: '同城短视频推荐页', content: '演唱会场外粉光短片', actor: '高赞前排观众账号', coverStory: '场馆舞美激光散射', truthFact: '体育场外当晚确有强激光' },
    'E3-M1-N3':       { mediaKind: 'video',  place: '短视频直播回放流', content: '夜跑主播高楼光束切片', actor: '夜跑主播所属公会', coverStory: '户外主播自导剧本', truthFact: '主播确在写字楼下夜跑直播' },
    'E3-M2-N1':       { mediaKind: 'video',  place: '同城短视频合拍页', content: '学生旧片接龙短片串', actor: '带头合拍校园达人', coverStory: '青少年跟风滤镜整活', truthFact: '学生相册里确常有模糊夜景' },
    'E3-M2-N2':       { mediaKind: 'video',  place: '嘀站科技与悬疑区',  content: '逐帧验真技术长片',   actor: '嘀站技术区UP主',    coverStory: '半吊子后期恰流量', truthFact: '视频里确分析了光影运动' },
    'E3-M2-N3':       { mediaKind: 'video',  place: '抖影同城热门页',   content: '破十万赞15秒夜空原片', actor: '原片上传路人',   coverStory: '投流起号特效剧本', truthFact: '视频确无剪辑滤镜痕迹' },
    'E3-M2-N4':       { mediaKind: 'video',  place: '同城短视频热榜',   content: '居民阳台直拍原片',   actor: '发视频的小区业主', coverStory: '商业无人机夜间试灯', truthFact: '三个小区确朝向同一片夜空' },
    'E3-M3-N1N2':     { mediaKind: 'video',  place: '嘀站技术区',        content: '星图反推高度考据片', actor: '硬核考据UP主',     coverStory: '低清帧强行算坐标', truthFact: '原素材确拍自高校操场' },
    'E3-M3-N1N3':     { mediaKind: 'video',  place: '短视频推荐流',     content: 'MCN震惊配音切片',    actor: '涉事MCN机构老板',  coverStory: 'MCN震惊体收割流量', truthFact: '素材确切自学生校园短片' },
    'E3-M3-N2N3':     { mediaKind: 'video',  place: '抖影热榜与浪博热搜', content: '1分钟验真精华切片', actor: '跨平台搬运大号',   coverStory: '断章取义剪辑标题党', truthFact: '原长片确来自嘀站技术区' },
    'E3-M3-N3N4':     { mediaKind: 'video',  place: '微讯家族群与短视频', content: '震惊字幕剪辑短片',  actor: '土味字幕营销号',   coverStory: '保健品广告引流短片', truthFact: '视频画面确来自本市街道' },
    'E3-M3-N4N5':     { mediaKind: 'text',   place: '本地政务抖影评论区', content: '官媒底下追问高赞评', actor: '带头刷屏活跃账号', coverStory: '网友跟风玩梗刷评', truthFact: '市民确在集中询问昨晚亮光' },
    'E3-M4-N1':       { mediaKind: 'video',  place: '短视频挑战赛页面', content: '操场奇遇模仿打卡片', actor: '头部校园挑战赛博主', coverStory: '校园跟风变身挑战', truthFact: '年轻人确爱跟风拍变身手势' },
    'E3-M4-N2':       { mediaKind: 'text',   place: '爆款短视频评论区', content: '万人目击档案墙',     actor: '带头整理档案的网友', coverStory: '网友接龙编故事整活', truthFact: '评论区确有海量各地打卡' },
    'E3-M4-N3':       { mediaKind: 'video',  place: '全网短视频推荐流', content: '滚动剪辑的目击切片', actor: '活跃吃瓜剪辑矩阵', coverStory: '剪辑号互抄蹭热度', truthFact: '原素材确在全网反复出现' },
    'E3-M4-N4':       { mediaKind: 'text',   place: '红叶书与本地社群', content: '市民热议奇观笔记',   actor: '万赞红叶书博主',   coverStory: '都市人跟风打卡谈资', truthFact: '近期茶余饭后确常聊起此事' },
    'E3-M5-Acad':     { mediaKind: 'report', place: '科研科普短视频圈', content: '物理系异常光谱短片', actor: '高校宣传与实验室', coverStory: '传感器校准漂移误判', truthFact: '观测站确录得一段异常波形' },
    'E3-M5-Media':    { mediaKind: 'report', place: '新闻客户端首页',   content: '《五年未解》深度专题', actor: '新闻客户端值班总编', coverStory: '资讯端悬疑怀旧策划', truthFact: '专题确盘点了五年网络热帖' },
    'E3-M5-Gov':      { mediaKind: 'report', place: '政务融媒与新闻端', content: '联合通告二次解读片', actor: '夸张剪辑的切片号', coverStory: '例行复核流程误读', truthFact: '部门确已受理市民影像问询' },
    'E3-M6-Fade':     { mediaKind: 'video',  place: '短视频热门页',     content: '回温的无剪辑原声短片', actor: '翻出原声重发的账号', coverStory: '旧视频换壳二次蹭热', truthFact: '早期原声视频确更具现场感' },
    'E3-M6-Backlash': { mediaKind: 'video',  place: '嘀站与抖影热门',    content: '后期博主《非特效》长片', actor: '百万粉后期博主团队', coverStory: '博主借反常识观点吸粉', truthFact: '博主确对原片做了细致拆解' },

    // --- E4 生成式 AI 时代 (21) ---
    'E4-M1-N1':       { mediaKind: 'video',  place: '开源社区与高校圈', content: '无人机社团测绘原片', actor: '高校航模社团',     coverStory: '传感器高反光测试包', truthFact: '社团当晚确在进行夜间航拍' },
    'E4-M1-N4':       { mediaKind: 'video',  place: '本地圈与网盘分享', content: '离线安防卡原始视频包', actor: '放出原片的本地市民', coverStory: '旧卡二次渲染噱头', truthFact: '当晚片区确有短暂电路跳闸' },
    'E4-M1-N3':       { mediaKind: 'video',  place: '多端实时直播间',   content: '跨江大桥行车回放片段', actor: '网约车直播司机', coverStory: '江面游船激光雾气秀', truthFact: '晚高峰跨江大桥确拥堵起雾' },
    'E4-M2-N1':       { mediaKind: 'image',  place: '高校论坛与校园墙', content: '学生原生Live图投稿', actor: '实名晒图的大学生', coverStory: '相册元数据伪造工具', truthFact: '多张动态图确带原机元数据' },
    'E4-M2-N2':       { mediaKind: 'report', place: '代码托管站与科技圈', content: '开源取证验真报告', actor: '开源项目核心维护者', coverStory: '闭源新模型逃逸样本', truthFact: '开源工具确未命中旧模型指纹' },
    'E4-M2-N3':       { mediaKind: 'image',  place: '科技圈与平台热榜', content: 'C2PA硬件防伪全绿截图', actor: '首发截图数码博主', coverStory: '前端界面伪造截图', truthFact: '截图确显示硬件凭证样式' },
    'E4-M2-N4':       { mediaKind: 'image',  place: '各平台同城与业主群', content: '市民同夜窗外随手拍', actor: '高赞市民发帖账号', coverStory: '早高峰模板图跟风', truthFact: '昨夜城南天际确有亮光闪过' },
    'E4-M3-N1N2':     { mediaKind: 'video',  place: '开源协作社区',     content: '高校无人机原始数据包', actor: '上传数据的高校学生', coverStory: '高校实验测试数据包', truthFact: '数据包确含原始飞控日志' },
    'E4-M3-N1N3':     { mediaKind: 'report', place: '科技自媒体热流',   content: '头部评测号解读长文', actor: '头部科技评测大号', coverStory: '科技博主蹭热接商单', truthFact: '大号确引用了高校动态图' },
    'E4-M3-N2N3':     { mediaKind: 'image',  place: '社交广场与热搜',   content: 'AI科普魔法少女截图', actor: '晒图AI评测博主',   coverStory: '大模型抓取旧帖幻觉', truthFact: '大模型确输出了异常词条' },
    'E4-M3-N3N4':     { mediaKind: 'report', place: '聚合资讯与早报端', content: '早间AI异象新闻简报', actor: '聚合资讯App产品团队', coverStory: '自动爬虫误抓恶搞帖', truthFact: '多款早报确抓取了该热词' },
    'E4-M3-N4N5':     { mediaKind: 'text',   place: '政务建言与社交网', content: '解封档案公开请愿联署', actor: '发起联署的媒体与律师', coverStory: '借猎奇情绪博名联署', truthFact: '网上确有大批市民签名关注' },
    'E4-M4-N1':       { mediaKind: 'text',   place: '高校论坛与年轻社群', content: '深夜赛博许愿接龙帖', actor: '高校匿名墙管理员', coverStory: '毕业季考前解压玩梗', truthFact: '年轻群体确爱深夜情感接龙' },
    'E4-M4-N2':       { mediaKind: 'report', place: '开源分布式网页',   content: '二十年影像交互时间轴', actor: '国内镜像节点维护者', coverStory: '都市传说怀旧网页展', truthFact: '网页确收录了二十年网络旧图' },
    'E4-M4-N3':       { mediaKind: 'video',  place: '全网24小时推送流', content: 'AI自动解说与虚拟直播', actor: '虚拟主播MCN服务商', coverStory: '流量农场自动回音脚本', truthFact: 'AI号确在不间断滚动播报' },
    'E4-M4-N4':       { mediaKind: 'image',  place: '小区业主群与同城圈', content: '深夜阳台监控截图帖', actor: '物业与业主群活跃者', coverStory: '夜间巡检无人机反光', truthFact: '红外监控确易录下反光亮点' },
    'E4-M5-Gov':      { mediaKind: 'video',  place: '全网官媒同步直播', content: '历史档案听证会切片', actor: '二创质询切片自媒体', coverStory: '例行空域与预算质询', truthFact: '听证会确在核查历年旧卷宗' },
    'E4-M5-Acad':     { mediaKind: 'report', place: '学术资讯与新闻端', content: '国际期刊观测论文解读', actor: '国内解读高校学者', coverStory: '观测仪器校准误报', truthFact: '论文确标注现阶段属未知源' },
    'E4-M5-Media':    { mediaKind: 'video',  place: '电视融媒与短视频', content: '二十年未解纪录片切片', actor: '跟风解读的影评大号', coverStory: '怀旧都市传说人文片', truthFact: '短片确采访了多位历年亲历者' },
    'E4-M6-Fade':     { mediaKind: 'text',   place: '社交平台转发链',   content: '十万转素人平静长帖', actor: '长帖素人原作者',   coverStory: '怀旧抒情文博共情', truthFact: '长帖确引发了大量沉默共鸣' },
    'E4-M6-Backlash': { mediaKind: 'text',   place: '热榜官博评论区',   content: '一眼AI辟谣翻车热评', actor: '翻车官博与晒图博主', coverStory: '外包小编演示翻车闹剧', truthFact: '大号复刻示范确粗糙敷衍' },

    // --- E3 / E4 高光事件通用选择器回退名片（复用同一套模板引擎！） ---
    'E3-K1':          { mediaKind: 'video',  place: '同城视频与热榜',   content: '广场少女发光直播切片', actor: '现场直播博主与搬运号', coverStory: '商圈雨夜声光快闪', truthFact: '广场当晚确有强光聚集' },
    'E4-K1':          { mediaKind: 'video',  place: '全网同城与科技圈', content: '暴雨地铁口百人直拍',   actor: '现场直拍市民与搬运号', coverStory: '防汛应急激光测试', truthFact: '地铁口钢架确险些坠落' },
    'E4-K2':          { mediaKind: 'text',   place: '全网热榜与社交广场', content: '深夜许愿魔法长帖',   actor: '发帖素人与转发大号',   coverStory: '情绪营销软文起号', truthFact: '近期通勤与求职压力确实偏大' }
  };

  // ==================== 3. 特色例外覆写表（保留最有质感/无法通用拼装的招牌选项） ====================
  // 写法约定：
  //   - 纯字符串：特色加料覆写，默认按概率权重（65% 覆写 / 35% 模板拼装）交替出现，避免每局复读
  //   - { text, force: true }：语义纠偏型必中覆写（如机构/学术施压、无图许愿帖），防止模板错配
  //   - { text, prob: 0.x }：自定义出现权重
  root.MG_DATA.OPTION_OVERRIDES = {
    // E1 特色覆写
    'E1-M1-N1': {
      T0047: '强制三中千吧以「{封控由头}」临时锁吧禁发图'
    },
    'E1-M3-N3N4': {
      T0048: { text: '通过报社总编室以「信源未经核实」施压撤下粉光社会新闻', force: true }
    },
    'E1-M5-Media': {
      T0047: '以「{封控由头}」施压电台切断直播热线并撤下回放',
      T0048: { text: '通过电台监管与隐私核查渠道联系三名来电车主及导播撤回原声', force: true },
      T0023: '安排电台制作人发声澄清，称三通来电系愚人节预热整蛊互动'
    },
    'E1-M5-Acad': {
      T0047: '以「{封控由头}」强令报社撤回电子版并禁搜教授名',
      T0048: { text: '通过高校离退休办温和劝说林教授撤回署名短评', force: true }
    },
    'E1-M6-Backlash': {
      T0047: '以「{封控由头}」封杀论坛附件外链与TT群共享压缩包',
      T0124: '以涉嫌夹带木马病毒与侵权集中举报压缩包链接下架'
    },

    // E2 特色覆写
    'E2-M3-N3N4': {
      T0048: '联系千万粉大V经纪团队火速劝删转发博并撤出热搜',
      'AI-01': '将大V配文「真拍到魔法少女了？」静默改写为「{语义替换调}」'
    },
    'E2-M4-N2': {
      T0047: '全网拦截该404拼图的MD5特征码并冻结转发树'
    },
    'E2-M4-N4': {
      T0048: '通过企业合规渠道提醒本地职场大群禁转夜空图文链接'
    },
    'E2-M5-Media': {
      T0048: { text: '联系报社总编室以「核实未闭环」施压撤下都市晨报现场快讯', force: true }
    },
    'E2-M5-Gov': {
      T0047: '协同撤换气象局官博该条简短回应并开启评论精选',
      T0048: { text: '以「易引发过度解读」劝说气象宣教部门撤回回应原博', force: true }
    },
    'E2-M6-Backlash': {
      T0047: '以「{封控由头}」同步炸毁#认领声明遭物业打脸#热搜词条',
      'AI-01': '将网传物业红章排期单照片静默篡改为「{语义替换调}」',
      T0023: { text: '改派另一家商演团队出面背锅，称原认领方搞错场地排期', force: true }
    },

    // E3 特色覆写
    'E3-M1-N3': {
      T0047: '直接中断夜跑主播直播间并封禁回放切片七天'
    },
    'E3-M2-N1': {
      T0047: '直接关闭源视频的合拍与「拍同款」功能切断接龙'
    },
    'E3-M3-N1N2': {
      'AI-01': '悄悄篡改嘀站UP主视频里的星图高度标注为「{语义替换调}」'
    },
    'E3-M3-N3N4': {
      T0047: '拦截该震惊短片在微讯家族群的转发卡片与预览播放',
      'AI-01': '将视频上滚动的大红大黄震惊字幕无痕替换为「{语义替换调}」'
    },
    'E3-M3-N4N5': {
      T0047: '开启涉事官媒与政务抖影号全量评论精选，阻断刷屏'
    },
    'E3-M5-Acad': {
      T0048: { text: '联系该校宣传与科研处，以「未发表科研数据」施压下架光谱短片', force: true }
    },
    'E3-M5-Media': {
      T0047: '全端撤回早间要闻推送并清空《五年未解》缓存图文页',
      T0048: { text: '通过主管部门与总编室渠道施压撤下《五年未解》深度专题', force: true }
    },

    // E4 特色覆写
    'E4-M1-N1': {
      T0047: '下架涉事开源代码仓库并封禁高校航模社团账号',
      T0048: '以「违规夜间黑飞航拍」条款施压高校航模社撤回原片'
    },
    'E4-M1-N3': {
      T0047: '瞬断跨江大桥片区全部车载直播推流并封存回放',
      T0048: '通过网约车平台「违规行车直播」条款施压司机删片'
    },
    'E4-M2-N1': {
      T0047: '强行剥离平台上传Live图的元数据与动态帧'
    },
    'E4-M2-N2': {
      T0047: '封锁开源取证小站镜像域名与全网外链跳转',
      T0048: { text: '联系平台合规团队与校方施压开源维护者撤下取证报告', force: true }
    },
    'E4-M2-N3': {
      T0047: '全网拦截C2PA防伪全绿截图哈希并清空关联词条',
      'AI-01': '在图片压缩端将绿色「硬件已验证」徽章静默改为「{语义替换调}」',
      T0023: '安排合作科技厂商出面认领，称C2PA全绿截图系新机防伪样张'
    },
    'E4-M3-N2N3': {
      T0047: '紧急触发主流AI问答平台热更新，对魔法少女词条强制禁答',
      'AI-01': '实时拦截改写AI问答输出摘要，统一替换为「{语义替换调}」',
      T0023: '安排大模型开发团队出面认领，称魔法少女词条系愚人节彩蛋测试'
    },
    'E4-M3-N3N4': {
      T0047: '紧急召回全端早间AI新闻简报推送并清空本地缓存'
    },
    'E4-M3-N4N5': {
      T0048: { text: '通过行业协会与合规渠道约谈发起方，施压撤下公开请愿', force: true }
    },
    'E4-M4-N2': {
      T0047: '全面拦截该去中心化时间轴网页的网关与DNS解析',
      T0048: { text: '以「未备案跨网镜像」名义施压国内维护者关停时间轴节点', force: true }
    },
    'E4-M5-Gov': {
      T0047: '以「技术信号故障」强行切白部分端听证会直播流',
      'AI-01': '实时篡改非官媒转播流的AI同声字幕为「{语义替换调}」'
    },
    'E4-M5-Acad': {
      T0047: '临时屏蔽该国际期刊论文DOI外链与中文全文译本',
      T0048: { text: '通过校方与学术外宣渠道施压国内解读学者撤回论文解读', force: true },
      T0124: '以「违规搬运付费学术期刊版权」批量投诉中文译文下架'
    },
    'E4-M6-Fade': {
      T0125: '不删原帖但对全网隐藏转发数与关联联想搜索'
    },
    'E4-M6-Backlash': {
      T0047: '强制关闭涉事辟谣官博评论区并清空打脸翻车图'
    },
    'E4-K2': {
      'AI-01': { text: '在聚合端与摘要层将深夜许愿长帖措辞静默改写为普通失眠吐槽', force: true },
      T0040: { text: '围绕深夜许愿长帖刷屏「空口抒情毫无干货」，劝退共情围观路人', force: true },
      T0042: { text: '大方承认近期通勤与求职压力确实偏大，再将许愿热潮归为周期性情绪宣泄', force: true },
      T0045: { text: '请心理与社会学特邀顾问受访，将深夜许愿潮定性为正常的群体减压心理', force: true }
    }
  };
})(window);
