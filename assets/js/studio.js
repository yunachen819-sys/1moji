/* =========================================================
   1moji · 生成内容
   One long page: 主题 → 风格 → 性格 → IP 形象 →
   静态 / 动态 → 配置表情包.
   ========================================================= */
(function () {
  const DATA = window.MOJI;
  const M = window.Moji;
  if (!DATA || !M) return;

  const { $, $$, escapeHtml, toast, formatBytes, downloadBlob } = M;
  const IMG = (base, id) => `assets/img/stickers/${base}/${id}.png`;

  /* ---------------- icons ---------------- */

  const TOPIC_ICONS = {
    sparkle: '<path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/>',
    flame: '<path d="M12 3c1.8 3.2 5 4.4 5 8a5 5 0 0 1-10 0c0-2.2 1.2-3.4 2.5-4.7.3 1 .9 1.7 1.7 2.2.3-2 .8-3.5.8-5.5Z"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M12 9v11M3 9h18M7.5 5a2.5 2.5 0 0 1 4.5 1.5V9M16.5 5A2.5 2.5 0 0 0 12 6.5V9"/>',
    book: '<path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H20v17H7.5A3.5 3.5 0 0 0 4 22V5.5Z"/><path d="M4 18.5A3.5 3.5 0 0 1 7.5 15H20"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18M10 12v2h4v-2"/>',
    heart: '<path d="M20.8 5.8a5 5 0 0 0-7 0L12 7.6l-1.8-1.8a5 5 0 1 0-7 7L12 21l8.8-8.2a5 5 0 0 0 0-7Z"/>',
    cap: '<path d="M2 9l10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
    camera: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M8 6l1.5-2h5L16 6"/>',
    envelope: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    gamepad: '<path d="M7 8h10a4 4 0 0 1 4 4v3a2 2 0 0 1-3.5 1.3L15 14H9l-2.5 2.3A2 2 0 0 1 3 15v-3a4 4 0 0 1 4-4Z"/><path d="M7 11v2M6 12h2M16 11h.01M18 13h.01"/>',
    dumbbell: '<path d="M6 9v6M18 9v6M3 11v2M21 11v2M9 7v10M15 7v10M9 12h6"/>',
    bolt: '<path d="m13 2-8 12h6l-1 8 8-12h-6l1-8Z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    flag: '<path d="M5 21V3M5 4h12l-2 4 2 4H5"/>',
  };

  const ENTITY_ICONS = {
    person: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.7-3.5 2.9-5.3 6.5-5.3s5.8 1.8 6.5 5.3"/>',
    animal: '<path d="M8.1 11.2c-1.8 0-3.2-1.2-3.2-2.9 0-1.7 1.4-2.9 3.2-2.9S11.3 6.6 11.3 8.3c0 1.7-1.4 2.9-3.2 2.9ZM15.9 11.2c-1.8 0-3.2-1.2-3.2-2.9 0-1.7 1.4-2.9 3.2-2.9S19.1 6.6 19.1 8.3c0 1.7-1.4 2.9-3.2 2.9Z"/><path d="M12 21c-4 0-6.3-2.3-6.3-4.6 0-1.5 1.2-2.6 2.7-2.6 1.3 0 2.2.7 3.6.7s2.3-.7 3.6-.7c1.5 0 2.7 1.1 2.7 2.6C18.3 18.7 16 21 12 21Z"/>',
    plant: '<path d="M19 4.5C11 4.5 5.5 8 5.5 13.7c0 3.1 2.1 5.2 5.2 5.2 5.8 0 8.3-5.4 8.3-14.4Z"/><path d="M4.5 20c2.5-5.1 6-7.7 10.4-9.4"/>',
    food: '<path d="M4.5 11.5h15a7.5 7.5 0 0 1-15 0Z"/><path d="M7.8 20h8.4M9 7.5c0-1.3 1.3-1.4 1.3-2.7M13.5 7.5c0-1.3 1.3-1.4 1.3-2.7"/>',
    object: '<path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6l8-4.4Z"/><path d="m4 7.6 8 4.4 8-4.4M12 12v8.8"/>',
  };

  const STYLE_ICONS = [
    '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/><path d="m13.5 7.5 3 3"/>',
    '<circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8"/>',
    '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
    '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    '<path d="M4 8h4l2-3h4l2 3h4v11H4V8Z"/><circle cx="12" cy="13" r="3"/>',
    '<path d="M3 12c2.5-5 6-5 9 0s6.5 5 9 0"/><path d="M3 17c2.5-5 6-5 9 0s6.5 5 9 0"/>',
  ];

  /* ---------------- data ---------------- */

  const TOPICS = [
    { id: 'universal', name: '万能通用', tone: '#e9f2d8', icon: 'sparkle' },
    { id: 'hot', name: '网络热点', tone: '#ffe0c2', icon: 'flame' },
    { id: 'festival', name: '节日', tone: '#ffd6cb', icon: 'gift' },
    { id: 'study', name: '考试学习', tone: '#d9e7fa', icon: 'book' },
    { id: 'work', name: '工作职场', tone: '#e3e8f2', icon: 'briefcase' },
    { id: 'couple', name: '情侣', tone: '#ffdde6', icon: 'heart' },
    { id: 'graduation', name: '毕业', tone: '#e7ddf4', icon: 'cap' },
    { id: 'moments', name: '朋友圈', tone: '#d7ede2', icon: 'camera' },
    { id: 'redpacket', name: '红包相关', tone: '#ffe7b5', icon: 'envelope' },
    { id: 'gaming', name: '游戏', tone: '#dcd6f5', icon: 'gamepad' },
    { id: 'fitness', name: '运动健身', tone: '#d4efd9', icon: 'dumbbell' },
    { id: 'roast', name: '怼人斗图', tone: '#ffd9d1', icon: 'bolt' },
    { id: 'group', name: '群聊必备', tone: '#d6eef6', icon: 'chat' },
    { id: 'solar', name: '节气', tone: '#eaf0c8', icon: 'sun' },
    { id: 'invite', name: '邀约约起来', tone: '#ffe3cd', icon: 'calendar' },
    { id: 'motivate', name: '励志鼓舞', tone: '#f7e4a9', icon: 'flag' },
  ];

  const ENTITIES = [
    { id: 'person', name: '人物', en: 'PERSON', tone: '#bbd9ff', icon: 'person' },
    { id: 'animal', name: '动物', en: 'ANIMAL', tone: '#ffd8d1', icon: 'animal' },
    { id: 'plant', name: '植物', en: 'PLANT', tone: '#c3e8cc', icon: 'plant' },
    { id: 'food', name: '食物', en: 'FOOD', tone: '#ffc9a3', icon: 'food' },
    { id: 'object', name: '物品', en: 'OBJECT', tone: '#d9c8fa', icon: 'object' },
  ];

  const STYLE_GROUPS = [
    {
      id: 'recommended',
      name: '推荐风格',
      items: [
        { id: 'hand', name: '手绘', visual: 'hand' },
        { id: 'q', name: 'Q版', visual: 'hand' },
        { id: 'cute', name: '萌系', visual: 'hand' },
        { id: 'funny', name: '搞怪', visual: 'hand' },
        { id: 'healing', name: '治愈', visual: 'watercolor' },
        { id: 'pixel', name: '像素', visual: 'pixel' },
        { id: 'doodle', name: '涂鸦', visual: 'hand' },
      ],
    },
    {
      id: 'basic',
      name: '基础风格',
      items: [
        { id: 'vintage', name: '复古', visual: 'watercolor' },
        { id: 'guochao', name: '国潮', visual: 'hand' },
        { id: 'watercolor', name: '水彩', visual: 'watercolor' },
        { id: 'mecha', name: '机甲', visual: 'pixel' },
        { id: 'neon', name: '霓虹', visual: 'pixel' },
        { id: 'ins', name: 'ins风', visual: 'watercolor' },
        { id: 'anime', name: '二次元', visual: 'hand' },
        { id: 'dark', name: '暗黑', visual: 'pixel' },
        { id: 'fresh', name: '清新', visual: 'watercolor' },
        { id: 'hongkong', name: '港风', visual: 'pixel' },
        { id: 'vaporwave', name: '蒸汽波', visual: 'pixel' },
        { id: 'newspaper', name: '报纸', visual: 'pixel' },
        { id: 'minimal', name: '极简', visual: 'line' },
      ],
    },
    {
      id: 'advanced',
      name: '进阶专业',
      items: [
        { id: 'flat', name: '扁平化', visual: 'line' },
        { id: 'texture', name: '肌理风', visual: 'hand' },
        { id: 'lowpoly', name: '低多边形', visual: 'line' },
        { id: 'artnouveau', name: '新艺术', visual: 'watercolor' },
        { id: 'newchinese', name: '新中式', visual: 'line' },
        { id: 'cyberpunk', name: '赛博朋克', visual: 'pixel' },
        { id: 'retrotexture', name: '复古肌理', visual: 'hand' },
        { id: 'vector', name: '矢量风', visual: 'line' },
        { id: 'handtexture', name: '手绘肌理', visual: 'hand' },
        { id: 'minimaltexture', name: '极简肌理', visual: 'line' },
        { id: 'luxe', name: '轻奢质感', visual: 'watercolor' },
        { id: 'cold', name: '清冷风', visual: 'line' },
        { id: 'newspaperart', name: '报纸插图', visual: 'line' },
        { id: 'doodletexture', name: '肌理涂鸦', visual: 'hand' },
      ],
    },
  ];

  const STYLE_TONES = ['#f9e5a6', '#f7d4dc', '#c6dcf1', '#cbe6d2', '#ddd1ee', '#ffe3d1', '#f3e8c6'];
  const VISUAL_PALETTES = {
    hand: ['#f9e5a6', '#f5c6cf', '#c6dcf1', '#1e1b16'],
    watercolor: ['#f8d7e1', '#d9e6f2', '#f4e1c8', '#b9d8c7'],
    pixel: ['#dcefc9', '#ffc9a3', '#b9a8f4', '#2b2a3a'],
    line: ['#fbf8ef', '#d8d2c4', '#a9c7e8', '#1e1b16'],
  };
  const VISUAL_EN = { hand: 'HAND-DRAWN', watercolor: 'WATERCOLOR', pixel: 'PIXEL', line: 'LINE' };
  const VISUAL_FILTER = {
    hand: 'none',
    watercolor: 'saturate(1.18) contrast(0.95)',
    pixel: 'contrast(1.15) saturate(1.2)',
    line: 'grayscale(1) contrast(1.2)',
  };

  const STYLES = STYLE_GROUPS.flatMap((group) =>
    group.items.map((item, index) => ({
      ...item,
      group: group.id,
      tone: STYLE_TONES[(index + STYLE_GROUPS.indexOf(group) * 2) % STYLE_TONES.length],
      icon: STYLE_ICONS[(index + STYLE_GROUPS.indexOf(group) * 2) % STYLE_ICONS.length],
      palette: VISUAL_PALETTES[item.visual],
      en: VISUAL_EN[item.visual],
    }))
  );

  const PERSONALITY_GROUPS = [
    {
      id: 'basic',
      name: '性格标签',
      items: [
        { id: 'soft', name: '软萌', base: 'maodan' },
        { id: 'cool', name: '酷飒', base: 'mamie' },
        { id: 'lively', name: '活泼', base: 'mamie' },
        { id: 'optimist', name: '乐天', base: 'mamie' },
        { id: 'fierce', name: '奶凶', base: 'potato' },
        { id: 'tsundere', name: '傲娇', base: 'potato' },
        { id: 'lazy', name: '慵懒', base: 'maodan' },
        { id: 'zen', name: '佛系', base: 'maodan' },
        { id: 'darkhorse', name: '腹黑', base: 'potato' },
        { id: 'wacky', name: '搞怪', base: 'mamie' },
        { id: 'sassy', name: '毒舌', base: 'potato' },
        { id: 'quiet', name: '安静', base: 'maodan' },
        { id: 'distant', name: '疏离', base: 'maodan' },
        { id: 'cold', name: '高冷', base: 'maodan' },
        { id: 'gentle', name: '温柔', base: 'maodan' },
        { id: 'honest', name: '憨厚', base: 'maodan' },
        { id: 'silly', name: '沙雕', base: 'mamie' },
        { id: 'sunny', name: '元气', base: 'mamie' },
        { id: 'sweet', name: '萌甜', base: 'maodan' },
        { id: 'bossy', name: '霸气', base: 'potato' },
        { id: 'dumb', name: '呆萌', base: 'maodan' },
      ],
    },
    {
      id: 'advanced',
      name: '进阶专业词',
      items: [
        { id: 'contrast', name: '外冷内热', base: 'potato' },
        { id: 'relaxed', name: '松弛感', base: 'maodan' },
        { id: 'detached', name: '疏离感', base: 'maodan' },
        { id: 'playful', name: '灵动俏皮', base: 'mamie' },
        { id: 'introvert', name: '内敛宁静', base: 'maodan' },
        { id: 'clumsyromance', name: '笨拙浪漫', base: 'maodan' },
        { id: 'clear', name: '温润清透', base: 'maodan' },
        { id: 'coolplay', name: '拽酷灵动', base: 'potato' },
        { id: 'lazyrelax', name: '慵懒松弛', base: 'maodan' },
        { id: 'ascetic', name: '清冷禁欲', base: 'potato' },
        { id: 'softcontrast', name: '软萌反差', base: 'maodan' },
        { id: 'straight', name: '率性直爽', base: 'mamie' },
      ],
    },
  ];

  const PERSONALITIES = PERSONALITY_GROUPS.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.id }))
  );

  const PERSONALITY_ICONS = [
    '<circle cx="12" cy="12" r="8.5"/><path d="M8.6 10h.01M15.4 10h.01M8.5 14c.8 1.3 2 2 3.5 2s2.7-.7 3.5-2"/>',
    '<circle cx="12" cy="12" r="8.5"/><path d="M7.5 10h3M13.5 10h3M7.5 10l1.5-1.5M16.5 10l-1.5-1.5M9 15h6"/>',
    '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    '<circle cx="12" cy="12" r="8.5"/><path d="M8 9.5l3 1.2M16 9.5l-3 1.2M9 16.5c.8-1 1.8-1.5 3-1.5s2.2.5 3 1.5"/>',
    '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 10.5c.7.8 1.5.8 2.2 0M13.3 10.5c.7.8 1.5.8 2.2 0M9 15h6"/>',
    '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 10h.01M15.5 10h.01M9 14c.7 1.1 1.7 1.7 3 1.7s2.3-.6 3-1.7"/><path d="M6.2 8.3 5 7M17.8 8.3 19 7"/>',
    '<path d="M20.8 5.8a5 5 0 0 0-7 0L12 7.6l-1.8-1.8a5 5 0 1 0-7 7L12 21l8.8-8.2a5 5 0 0 0 0-7Z"/>',
    '<path d="M12 3c1.8 3.2 5 4.4 5 8a5 5 0 0 1-10 0c0-2.2 1.2-3.4 2.5-4.7.3 1 .9 1.7 1.7 2.2.3-2 .8-3.5.8-5.5Z"/>',
  ];
  const PERSONALITY_TONES = ['#f9e5a6', '#f7d4dc', '#c6dcf1', '#cbe6d2', '#ddd1ee', '#ffe3d1', '#f3e8c6'];
  const PERSONALITY_ICON_INDEX = {
    soft: 0, cool: 1, lively: 2, optimist: 0, fierce: 3, tsundere: 1, lazy: 4, zen: 4,
    darkhorse: 1, wacky: 2, sassy: 1, quiet: 4, distant: 4, cold: 1, gentle: 0, honest: 0,
    silly: 2, sunny: 2, sweet: 0, bossy: 3, dumb: 0, contrast: 1, relaxed: 4, detached: 4,
    playful: 2, introvert: 4, clumsyromance: 0, clear: 0, coolplay: 1, lazyrelax: 4,
    ascetic: 1, softcontrast: 0, straight: 2,
  };
  PERSONALITIES.forEach((item, index) => {
    item.icon = PERSONALITY_ICONS[PERSONALITY_ICON_INDEX[item.id] ?? 0];
    item.tone = PERSONALITY_TONES[index % PERSONALITY_TONES.length];
  });

  const TRAIT_LINES = {
    soft: '看起来很好捏，实际上也确实很好捏。',
    sunny: '每天电量 100%，分你一半。',
    fierce: '一点就炸，但炸完就会偷偷比心。',
    tsundere: '嘴上说不要，表情倒很诚实。',
    shy: '人一多就想变成一张贴纸。',
    quiet: '不太说话，但它的表情会替它说。',
    zen: '世界爆炸，我先躺一会儿。',
    lazy: '先躺五分钟，再躺五分钟。',
    sassy: '嘴上不饶人，表情倒很诚实。',
    gentle: '把今天的小情绪，轻轻收进一个表情里。',
    lively: '有用不完的精力，和一点点小调皮。',
    bossy: '气场两米八，表情包一整套。',
    wacky: '正经是不可能正经的，这辈子都不可能的。',
    silly: '看起来不太聪明，但真的很快乐。',
  };
  const POSE_GROUPS = {
    happy: ['soft', 'sweet', 'gentle', 'optimist', 'healing', 'honest', 'clear', 'clumsyromance'],
    excited: ['lively', 'sunny', 'wacky', 'silly', 'playful', 'straight', 'coolplay', 'dumb'],
    grumpy: ['fierce', 'tsundere', 'sassy', 'darkhorse', 'bossy', 'cool', 'contrast', 'ascetic'],
    sleepy: ['lazy', 'zen', 'relaxed', 'lazyrelax', 'calm'],
    shy: ['quiet', 'distant', 'cold', 'introvert', 'detached'],
    smug: ['sassy', 'tsundere', 'cool', 'coolplay', 'darkhorse'],
  };
  const POSE_BY_BASE = {
    maodan: { happy: 'happy', excited: 'shocked', grumpy: 'angry', sleepy: 'sleep', shy: 'nervous', smug: 'smug' },
    mamie: { happy: 'full', excited: 'full', grumpy: 'homework', sleepy: 'sleep', shy: 'yawn', smug: 'books' },
    potato: { happy: 'blush', excited: 'surprised', grumpy: 'angry', sleepy: 'sad', shy: 'cry', smug: 'grumpy' },
  };

  const ENTITY_SCORES = {
    person: { maodan: 1, mamie: 2, potato: 0 },
    animal: { maodan: 2, mamie: 2, potato: 0 },
    plant: { maodan: 0, mamie: 0, potato: 5 },
    food: { maodan: 0, mamie: 0, potato: 6 },
    object: { maodan: 1, mamie: 0, potato: 1 },
  };

  const TOPIC_SCORES = {
    universal: { maodan: 1, mamie: 1, potato: 1 },
    hot: { mamie: 1 },
    festival: { mamie: 1, potato: 1 },
    study: { mamie: 3 },
    work: { maodan: 2 },
    couple: { mamie: 2 },
    graduation: { mamie: 2 },
    moments: { maodan: 1 },
    redpacket: { potato: 1 },
    gaming: { potato: 3 },
    fitness: { maodan: 1 },
    roast: { potato: 3 },
    group: { maodan: 1 },
    solar: { potato: 1 },
    invite: { mamie: 1 },
    motivate: { maodan: 1 },
  };

  const NAME_POOL = {
    maodan: ['奶团', '软蛋', '小年糕', '毛球', '糯米团', '团团', '小软糖'],
    mamie: ['奶盖', '咩咩', '芋圆', '小马甲', '布丁猪', '泡泡', '麦芽'],
    potato: ['炸炸', '薯仔', '土土', '爆爆', '小地雷', '焦糖豆', '土豆泥'],
  };

  const DESC_IDEAS = [
    '一只每天想下班的圆脸小猫',
    '一颗被生活炸过、但依然很香的土豆',
    '一只把奶茶当续命药的独角小猪',
    '一个从旧漫画里掉出来的小配角',
    '一颗被遗忘在抽屉里的纽扣精灵',
    '一棵刚发芽就想躺平的薄荷',
    '一颗拒绝被做成薯条的土豆',
    '一只表面很凶、其实很爱比心的小怪兽',
  ];

  /* ---------------- elements ---------------- */

  const els = {
    progressCount: $('#progressCount'),
    themeOptions: $('#themeOptions'),
    customTheme: $('#customTheme'),
    useCustomTheme: $('#useCustomTheme'),
    themeCount: $('#themeCount'),
    themeState: $('#themeState'),
    styleRecommended: $('#styleRecommended'),
    styleBasic: $('#styleBasic'),
    styleAdvanced: $('#styleAdvanced'),
    customStyle: $('#customStyle'),
    addCustomStyle: $('#addCustomStyle'),
    customStyleList: $('#customStyleList'),
    styleCount: $('#styleCount'),
    styleState: $('#styleState'),
    personalityBasic: $('#personalityBasic'),
    personalityAdvanced: $('#personalityAdvanced'),
    personalityCount: $('#personalityCount'),
    personalityState: $('#personalityState'),
    sumTheme: $('#sumTheme'),
    sumStyles: $('#sumStyles'),
    sumPersonalities: $('#sumPersonalities'),
    ipReadyNote: $('#ipReadyNote'),
    entityOptions: $('#entityOptions'),
    customDesc: $('#customDesc'),
    descCount: $('#descCount'),
    randomDesc: $('#randomDesc'),
    generateIpBtn: $('#generateIpBtn'),
    ipHint: $('#ipHint'),
    ipBuilder: $('#ipBuilder'),
    ipLoading: $('#ipLoading'),
    ipLoadingText: $('#ipLoadingText'),
    ipResult: $('#ipResult'),
    ipStage: $('#ipStage'),
    ipImage: $('#ipImage'),
    ipBadge: $('#ipBadge'),
    ipName: $('#ipName'),
    ipTagline: $('#ipTagline'),
    ipCustomQuote: $('#ipCustomQuote'),
    ipTags: $('#ipTags'),
    ipPalette: $('#ipPalette'),
    regenerateIpBtn: $('#regenerateIpBtn'),
    renameIpBtn: $('#renameIpBtn'),
    ipState: $('#ipState'),
    ipNext: $('#ipNext'),
    modeOptions: $('#modeOptions'),
    modeState: $('#modeState'),
    modeNext: $('#modeNext'),
    packName: $('#packName'),
    packCaptions: $('#packCaptions'),
    packAmount: $('#packAmount'),
    outputSize: $('#outputSize'),
    packMeta: $('#packMeta'),
    generatePackBtn: $('#generatePackBtn'),
    packCover: $('#packCover'),
    packCoverImg: $('#packCoverImg'),
    packCoverTitle: $('#packCoverTitle'),
    packCoverMeta: $('#packCoverMeta'),
    packResult: $('#packResult'),
    packResultTitle: $('#packResultTitle'),
    packResultMeta: $('#packResultMeta'),
    packResultGrid: $('#packResultGrid'),
    packStale: $('#packStale'),
    downloadPackBtn: $('#downloadPackBtn'),
    downloadPackLabel: $('#downloadPackLabel'),
    savePackBtn: $('#savePackBtn'),
    savePackLabel: $('#savePackLabel'),
    regeneratePackBtn: $('#regeneratePackBtn'),
    packLoading: $('#packLoading'),
    packLoadingText: $('#packLoadingText'),
    packState: $('#packState'),
    stepTheme: $('#step-theme'),
    stepStyle: $('#step-style'),
    stepPersonality: $('#step-personality'),
    stepIp: $('#step-ip'),
    stepMode: $('#step-mode'),
    stepPack: $('#step-pack'),
  };

  const state = {
    theme: null,
    customTheme: '',
    styles: new Set(),
    customStyles: [],
    personalities: new Set(),
    entity: null,
    customDesc: '',
    ip: null,
    mode: null,
    captions: '今天也要开心呀\n我裂开了\n摸鱼中',
    count: 3,
    outputSize: 240,
    packName: '',
    result: null,
    generatingIp: false,
    generatingPack: false,
    ipLoadingTimer: null,
    packLoadingTimer: null,
  };

  const imageCache = new Map();
  let idCounter = 0;

  /* ---------------- helpers ---------------- */

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const isBusy = () => state.generatingIp || state.generatingPack;
  const charById = (id) => DATA.characters[id] || DATA.characters.maodan;
  const topicById = (id) => TOPICS.find((item) => item.id === id) || null;
  const entityById = (id) => ENTITIES.find((item) => item.id === id) || null;
  const styleById = (id) => STYLES.find((item) => item.id === id) || null;
  const personalityById = (id) => PERSONALITIES.find((item) => item.id === id) || null;
  const stickerById = (base, id) => charById(base).stickers.find((item) => item.id === id) || charById(base).stickers[0];

  function sanitizeName(name) {
    return (name || 'sticker').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24) || 'sticker';
  }

  function themeName() {
    if (!state.theme) return '';
    if (state.theme === 'custom') return state.customTheme || '自定义主题';
    return topicById(state.theme)?.name || '';
  }

  function totalStyles() {
    return state.styles.size + state.customStyles.length;
  }

  function selectedStyles() {
    const standard = [...state.styles].map(styleById).filter(Boolean);
    const custom = state.customStyles.map((name, index) => ({
      id: `custom-${index}`,
      name,
      visual: 'hand',
      palette: VISUAL_PALETTES.hand,
      en: VISUAL_EN.hand,
      custom: true,
    }));
    return [...standard, ...custom];
  }

  function primaryStyle() {
    return selectedStyles()[0] || null;
  }

  function selectedPersonalities() {
    return [...state.personalities].map(personalityById).filter(Boolean);
  }

  function primaryPersonality() {
    return selectedPersonalities()[0] || null;
  }

  function captionLines() {
    return state.captions
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function hasTheme() {
    return Boolean(state.theme);
  }

  function readyForIp() {
    return hasTheme() && totalStyles() > 0 && state.personalities.size > 0;
  }

  function activeKey() {
    if (!hasTheme()) return 'theme';
    if (totalStyles() === 0) return 'style';
    if (state.personalities.size === 0) return 'personality';
    if (!state.ip) return 'ip';
    if (!state.mode) return 'mode';
    return 'pack';
  }

  function isLocked(key) {
    return {
      theme: false,
      style: false,
      personality: false,
      ip: false,
      mode: !state.ip,
      pack: !state.ip || !state.mode,
    }[key];
  }

  function stepDone(key) {
    return {
      theme: hasTheme(),
      style: totalStyles() > 0,
      personality: state.personalities.size > 0,
      ip: Boolean(state.ip),
      mode: Boolean(state.mode),
      pack: Boolean(state.result),
    }[key];
  }

  function scrollToStep(key) {
    const target = document.getElementById(`step-${key}`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------------- render choices ---------------- */

  function renderTopics() {
    els.themeOptions.innerHTML = TOPICS.map(
      (topic) => `
      <button class="topic-tile" type="button" role="radio" aria-checked="false" data-topic="${topic.id}" title="${topic.name}">
        <span class="topic-ico" style="--tone:${topic.tone}" aria-hidden="true">
          <svg viewBox="0 0 24 24">${TOPIC_ICONS[topic.icon]}</svg>
        </span>
        <span>${topic.name}</span>
      </button>`
    ).join('');
  }

  function renderStyles() {
    const containers = {
      recommended: els.styleRecommended,
      basic: els.styleBasic,
      advanced: els.styleAdvanced,
    };
    STYLE_GROUPS.forEach((group) => {
      containers[group.id].innerHTML = STYLES.filter((style) => style.group === group.id)
        .map(
          (style) => `
          <button class="style-tile" type="button" data-style="${style.id}" aria-pressed="false" title="${style.name}">
            <span class="style-tile-ico" style="--tone:${style.tone}" aria-hidden="true">
              <svg viewBox="0 0 24 24">${style.icon}</svg>
            </span>
            <span>${style.name}</span>
          </button>`
        )
        .join('');
    });
  }

  function renderPersonalities() {
    const tile = (item) => `
      <button class="p-chip" type="button" data-personality="${item.id}" aria-pressed="false" title="${item.name}">
        <span class="p-ico" style="--tone:${item.tone}" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>
        </span>
        <span class="p-name">${item.name}</span>
      </button>`;
    els.personalityBasic.innerHTML = PERSONALITIES.filter((item) => item.group === 'basic').map(tile).join('');
    els.personalityAdvanced.innerHTML = PERSONALITIES.filter((item) => item.group === 'advanced').map(tile).join('');
  }

  function renderEntities() {
    els.entityOptions.innerHTML = ENTITIES.map(
      (entity) => `
      <button class="type-pill" type="button" role="radio" aria-checked="false" data-entity="${entity.id}"
              style="--pill-bg:${entity.tone}" title="${entity.name}">
        <span class="type-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24">${ENTITY_ICONS[entity.icon]}</svg>
        </span>
        <span>${entity.name}</span>
      </button>`
    ).join('');
  }

  function renderCustomStyleList() {
    if (!state.customStyles.length) {
      els.customStyleList.hidden = true;
      els.customStyleList.innerHTML = '';
      return;
    }
    els.customStyleList.hidden = false;
    els.customStyleList.innerHTML = state.customStyles
      .map(
        (name, index) => `
        <span class="custom-style-chip">${escapeHtml(name)}<button type="button" data-remove-custom-style="${index}" aria-label="移除自定义风格 ${escapeHtml(name)}">×</button></span>`
      )
      .join('');
  }

  function syncChoiceClasses() {
    $$('.topic-tile', els.themeOptions).forEach((button) => {
      const active = state.theme === button.dataset.topic;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    $$('.style-tile').forEach((button) => {
      const active = state.styles.has(button.dataset.style);
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    $$('.p-chip').forEach((button) => {
      const active = state.personalities.has(button.dataset.personality);
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    $$('.type-pill[data-entity]').forEach((button) => {
      const active = state.entity === button.dataset.entity;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    renderCustomStyleList();
  }

  function renderModeImages() {
    const base = state.ip ? state.ip.base : 'maodan';
    const stickers = charById(base).stickers;
    const picks = [stickers[0], stickers[3] || stickers[0], stickers[5] || stickers[0], stickers[2] || stickers[0]];
    $$('[data-mode-img]').forEach((img, index) => {
      img.src = picks[index] ? picks[index].src : charById(base).avatar;
      img.alt = '';
    });
  }

  /* ---------------- IP generation ---------------- */

  function addScores(scores, map, weight) {
    if (!map) return;
    Object.keys(scores).forEach((base) => {
      scores[base] += (map[base] || 0) * weight;
    });
  }

  function pickBase() {
    const scores = { maodan: 0, mamie: 0, potato: 0 };
    addScores(scores, ENTITY_SCORES[state.entity], 2.2);
    addScores(scores, TOPIC_SCORES[state.theme], 1);
    selectedPersonalities().forEach((trait) => {
      if (trait.base) scores[trait.base] += 2;
    });
    const style = primaryStyle();
    if (style) {
      if (style.visual === 'watercolor') scores.mamie += 0.7;
      if (style.visual === 'pixel') scores.potato += 0.7;
      if (style.visual === 'hand') scores.maodan += 0.7;
    }
    const text = state.customDesc;
    if (/土豆|薯|炸|雷|游戏/.test(text)) scores.potato += 4;
    if (/猪|马|独角|校园|奶茶|咩/.test(text)) scores.mamie += 4;
    if (/猫|蛋|圆|软|毛|团|年糕/.test(text)) scores.maodan += 4;

    let best = 'maodan';
    ['maodan', 'mamie', 'potato'].forEach((base) => {
      if (scores[base] > scores[best]) best = base;
    });
    return best;
  }

  function pickName(base) {
    const pool = NAME_POOL[base] || NAME_POOL.maodan;
    const previous = state.ip && state.ip.name;
    const options = pool.filter((name) => name !== previous);
    return options[Math.floor(Math.random() * options.length)] || pool[0];
  }

  function poseGroup() {
    const primary = primaryPersonality();
    if (!primary) return 'happy';
    for (const [group, ids] of Object.entries(POSE_GROUPS)) {
      if (ids.includes(primary.id)) return group;
    }
    if (['quiet', 'distant', 'cold'].includes(primary.id)) return 'shy';
    return 'happy';
  }

  function choosePose(base, regenerate) {
    const group = poseGroup();
    const mapped = POSE_BY_BASE[base] && POSE_BY_BASE[base][group];
    const sticker = charById(base);
    if (!regenerate && mapped) return mapped;
    const previous = state.ip ? state.ip.poseId : null;
    const options = sticker.stickers.filter((item) => item.id !== previous);
    return (options[Math.floor(Math.random() * options.length)] || sticker.stickers[0]).id;
  }

  function buildIp(regenerate) {
    const base = pickBase();
    const style = primaryStyle();
    const trait = primaryPersonality();
    const entity = entityById(state.entity);
    const name = pickName(base);
    const poseId = choosePose(base, regenerate);
    const styleTags = selectedStyles().map((item) => item.name).slice(0, 2);
    const personalityNames = selectedPersonalities().map((item) => item.name).slice(0, 2);
    return {
      base,
      name,
      poseId,
      visual: style.visual,
      styleName: style.name,
      styleId: style.id,
      styleEn: style.en,
      palette: style.palette,
      topicName: themeName(),
      topicId: state.theme,
      entityName: entity ? entity.name : '',
      entityEn: entity ? entity.en : '',
      entityId: entity ? entity.id : '',
      tags: [themeName(), style.name, ...(personalityNames.length ? personalityNames : [])].filter(Boolean).slice(0, 4),
      tagline: (trait && TRAIT_LINES[trait.id]) || (trait ? `一个${trait.name}的小家伙，今天也有自己的小情绪。` : '一个刚被捏出来的小家伙，正在学习怎么表达情绪。'),
      custom: state.customDesc.trim(),
      badge: `${entity ? entity.en : 'ORIGINAL'} · ${style.en}`,
      createdAt: Date.now(),
      id: `ip-${Date.now().toString(36)}-${(idCounter += 1)}`,
    };
  }

  function renderIp() {
    if (!state.ip) return;
    const ip = state.ip;
    els.ipImage.src = stickerById(ip.base, ip.poseId).src;
    els.ipImage.alt = `${ip.name}的 IP 形象`;
    els.ipStage.className = `ip-stage style-${ip.visual}`;
    els.ipStage.style.setProperty('--ip-a', ip.palette[0]);
    els.ipStage.style.setProperty('--ip-b', ip.palette[1]);
    els.ipStage.style.setProperty('--ip-c', ip.palette[2]);
    els.ipBadge.textContent = ip.badge;
    els.ipName.textContent = ip.name;
    els.ipTagline.textContent = ip.tagline;
    if (ip.custom) {
      els.ipCustomQuote.textContent = `“${ip.custom}”`;
      els.ipCustomQuote.hidden = false;
    } else {
      els.ipCustomQuote.textContent = '';
      els.ipCustomQuote.hidden = true;
    }
    els.ipTags.innerHTML = ip.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join('');
    els.ipPalette.innerHTML = ip.palette
      .map((color) => `<span style="background:${color}" title="${color}"></span>`)
      .join('');
    els.ipResult.hidden = false;
  }

  function clearIp() {
    state.ip = null;
    state.mode = null;
    state.result = null;
    state.packName = '';
    els.ipResult.hidden = true;
    els.packResult.hidden = true;
    if (els.packName) els.packName.value = '';
  }

  function invalidateIp() {
    if (!state.ip) return;
    clearIp();
    syncUi();
    toast('选项变了，重新生成 IP 形象吧');
  }

  function startIpLoadingLines() {
    const lines = ['正在翻找灵感…', '给它捏一个圆脸…', '加上今天的脾气…', '快好了，吹一口仙气…'];
    let index = 0;
    els.ipLoadingText.textContent = lines[0];
    clearInterval(state.ipLoadingTimer);
    state.ipLoadingTimer = setInterval(() => {
      index = (index + 1) % lines.length;
      els.ipLoadingText.textContent = lines[index];
    }, 420);
  }

  async function generateIp(regenerate) {
    if (isBusy()) return;
    if (!readyForIp()) {
      const missing = [];
      if (!hasTheme()) missing.push('主题');
      if (totalStyles() === 0) missing.push('风格');
      if (state.personalities.size === 0) missing.push('性格');
      toast(`还差：${missing.join(' / ')}`);
      return;
    }
    state.generatingIp = true;
    els.ipLoading.hidden = false;
    els.generateIpBtn.disabled = true;
    startIpLoadingLines();

    await delay(regenerate ? 900 : 1100);

    const ip = buildIp(regenerate);
    state.ip = ip;
    state.mode = null;
    state.result = null;
    state.packName = `${ip.name}的日常`;
    els.packName.value = state.packName;
    clearInterval(state.ipLoadingTimer);
    state.generatingIp = false;
    els.ipLoading.hidden = true;
    renderIp();
    syncUi();
    toast(regenerate ? `换了个新形象：${ip.name}` : `${ip.name} 诞生了`);
    setTimeout(() => els.ipResult.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
  }

  /* ---------------- sync UI ---------------- */

  function updateSelectionSummary() {
    els.themeCount.textContent = `已选 ${hasTheme() ? 1 : 0} / 1 个主题`;
    els.styleCount.textContent = `已选 ${totalStyles()} / 5 个风格`;
    els.personalityCount.textContent = `已选 ${state.personalities.size} / 5 个性格`;
    els.sumTheme.textContent = themeName() || '—';
    const styles = selectedStyles();
    const personalities = selectedPersonalities();
    els.sumStyles.textContent = styles.length
      ? `${styles[0].name}${styles.length > 1 ? ` +${styles.length - 1}` : ''}`
      : '—';
    els.sumPersonalities.textContent = personalities.length
      ? `${personalities[0].name}${personalities.length > 1 ? ` +${personalities.length - 1}` : ''}`
      : '—';
    const missing = [];
    if (!hasTheme()) missing.push('主题');
    if (totalStyles() === 0) missing.push('风格');
    if (state.personalities.size === 0) missing.push('性格');
    if (state.ip) {
      els.ipReadyNote.textContent = '形象已经生成，接下来选择表情包形式。';
      els.ipHint.textContent = '想换个感觉？改完选项再点一次生成。';
    } else if (readyForIp()) {
      els.ipReadyNote.textContent = '三项都选好了，可以生成 IP 形象。';
      els.ipHint.textContent = '类型可选，直接点右边生成也可以。';
    } else {
      els.ipReadyNote.textContent = `还差：${missing.join(' / ')}`;
      els.ipHint.textContent = `先完成${missing.join('、')}`;
    }
    els.generateIpBtn.disabled = !readyForIp() || state.generatingIp;
  }

  function updateStepUi() {
    const current = activeKey();
    const steps = {
      theme: els.stepTheme,
      style: els.stepStyle,
      personality: els.stepPersonality,
      ip: els.stepIp,
      mode: els.stepMode,
      pack: els.stepPack,
    };
    const checks = {
      theme: hasTheme(),
      style: totalStyles() > 0,
      personality: state.personalities.size > 0,
      ip: Boolean(state.ip),
      mode: Boolean(state.mode),
      pack: Boolean(state.result),
    };
    Object.entries(steps).forEach(([key, section]) => {
      if (!section) return;
      const locked = isLocked(key);
      section.classList.toggle('is-locked', locked);
      section.classList.toggle('is-active', key === current && !locked);
      section.classList.toggle('is-done', checks[key]);
    });

    els.themeState.textContent = hasTheme() ? '已选 1 / 1' : '0 / 1';
    els.styleState.textContent = `${totalStyles()} / 5`;
    els.personalityState.textContent = `${state.personalities.size} / 5`;
    els.ipState.textContent = state.generatingIp ? '正在生成…' : state.ip ? `${state.ip.name} 已生成` : '待生成';
    els.modeState.textContent = !state.ip ? '先生成 IP' : state.mode ? (state.mode === 'static' ? '静态表情包' : '动态表情包') : '选一个';
    els.packState.textContent = !state.mode ? '先选类型' : state.result ? '整套已生成' : '待配置';

    const completed = Object.values(checks).filter(Boolean).length;
    els.progressCount.textContent = String(completed);
    els.progressCount.classList.toggle('is-full', completed === 6);

    els.ipNext.hidden = !state.ip;
    els.modeNext.hidden = !state.mode;

    $$('[data-next]').forEach((button) => {
      const target = button.dataset.next;
      const locked = isLocked(target);
      const disabled =
        (target === 'style' && !hasTheme()) ||
        (target === 'personality' && totalStyles() === 0) ||
        (target === 'ip' && state.personalities.size === 0) ||
        (target === 'mode' && !state.ip) ||
        (target === 'pack' && !state.mode) ||
        locked;
      button.disabled = disabled;
    });
  }

  function updateModeUi() {
    $$('.mode-card').forEach((card) => {
      const active = card.dataset.mode === state.mode;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
      card.setAttribute('aria-disabled', !state.ip ? 'true' : 'false');
    });
    renderModeImages();
  }

  function updateCover() {
    const ip = state.ip;
    const count = Number(state.count) || 3;
    const mode = state.mode ? (state.mode === 'static' ? '静态表情包' : '动态表情包') : null;
    els.packCoverImg.src = ip ? stickerById(ip.base, ip.poseId).src : IMG('maodan', 'happy');
    els.packCoverTitle.textContent = state.packName || (ip ? `${ip.name}的日常` : '你的 IP 表情包');
    els.packCoverMeta.textContent = !ip ? '先完成 IP' : !mode ? '选静态或动态' : `${count} 枚 · ${mode}`;
    const palette = ip ? ip.palette : ['#f9e5a6', '#f5c6cf', '#c6dcf1'];
    els.packCover.style.setProperty('--cover-a', palette[0]);
    els.packCover.style.setProperty('--cover-b', palette[1]);
    els.packCover.style.setProperty('--cover-c', palette[2]);
  }

  function updatePackUi() {
    const ip = state.ip;
    const mode = state.mode;
    const lines = captionLines();
    const count = Number(state.count) || 3;
    els.generatePackBtn.disabled = !ip || !mode || lines.length === 0 || state.generatingPack;

    if (!ip) {
      els.packMeta.textContent = '先完成 IP 形象和形式选择。';
    } else if (!mode) {
      els.packMeta.textContent = '先选择静态或动态。';
    } else {
      els.packMeta.textContent = `${mode === 'static' ? '静态表情包' : '动态表情包'} · ${lines.length} 条文案 / 生成 ${count} 枚 · ${state.outputSize}px`;
    }

    const result = state.result;
    els.packStale.hidden = !result || !result.stale;
    els.downloadPackBtn.disabled = !result;
    els.regeneratePackBtn.disabled = !result || state.generatingPack;
    els.savePackBtn.disabled = !result || result.saved;
    els.savePackLabel.textContent = result && result.saved ? '已存进作品集' : '存进作品集';
    els.downloadPackLabel.textContent = result && result.mode === 'dynamic' ? '下载动态演示' : '下载整套预览图';
  }

  function syncUi() {
    syncChoiceClasses();
    updateSelectionSummary();
    updateModeUi();
    updateStepUi();
    updateCover();
    updatePackUi();
    if (state.result) {
      els.packResult.hidden = false;
      els.packStale.hidden = !state.result.stale;
    } else {
      els.packResult.hidden = true;
    }
  }

  /* ---------------- pack generation ---------------- */

  function startPackLoadingLines() {
    const lines = ['正在排版整套表情…', '给每一枚留好位置…', '把文案放进气泡里…', '最后检查一遍尺寸…'];
    let index = 0;
    els.packLoadingText.textContent = lines[0];
    clearInterval(state.packLoadingTimer);
    state.packLoadingTimer = setInterval(() => {
      index = (index + 1) % lines.length;
      els.packLoadingText.textContent = lines[index];
    }, 520);
  }

  function buildCaptions() {
    const lines = captionLines();
    if (!lines.length) return [];
    const count = Number(state.count) || 3;
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const line = lines[i % lines.length];
      out.push(Array.from(line).slice(0, 20).join(''));
    }
    return out;
  }

  async function generatePack() {
    if (state.generatingPack || state.generatingIp) return;
    if (!state.ip || !state.mode) {
      toast('先完成 IP 形象和形式选择');
      return;
    }
    const captions = buildCaptions();
    if (!captions.length) {
      toast('至少写一条表情文案');
      return;
    }
    const name = state.packName.trim() || `${state.ip.name}的日常`;
    if (!state.packName.trim()) {
      state.packName = name;
      els.packName.value = name;
    }

    state.generatingPack = true;
    state.result = null;
    els.packResult.hidden = true;
    els.packLoading.hidden = false;
    els.generatePackBtn.disabled = true;
    startPackLoadingLines();

    try {
      await document.fonts.ready;
      await document.fonts.load('400 84px "ZCOOL KuaiLe"').catch(() => {});
      const char = charById(state.ip.base);
      const items = [];
      for (let i = 0; i < captions.length; i += 1) {
        els.packLoadingText.textContent = `正在画第 ${i + 1} / ${captions.length} 枚…`;
        const sticker = char.stickers[i % char.stickers.length];
        const canvas = await composeSticker(state.ip, sticker, captions[i]);
        items.push({
          id: `item-${i}`,
          label: captions[i],
          canvas,
          thumb: scaledCanvas(canvas, 480).toDataURL('image/png'),
        });
        await delay(55);
      }

      els.packLoadingText.textContent = '正在排版整套封面…';
      const coverCanvas = await makePackCover(name, items.length);
      const coverDataUrl = scaledCanvas(coverCanvas, 480).toDataURL('image/png');
      const sheetCanvas = makePackSheet(name, items);
      const sheetBlob = await canvasToBlob(sheetCanvas);

      state.result = {
        id: `pack-${Date.now().toString(36)}-${(idCounter += 1)}`,
        name,
        ipName: state.ip.name,
        mode: state.mode,
        outputSize: Number(state.outputSize) || 240,
        items,
        coverDataUrl,
        sheetBlob,
        sheetCanvas,
        createdAt: Date.now(),
        saved: false,
        stale: false,
      };
      els.packResultGrid.innerHTML = '';
      renderPackResult();
      els.packLoading.hidden = true;
      state.generatingPack = false;
      clearInterval(state.packLoadingTimer);
      syncUi();
      toast('整套表情生成好了');
      setTimeout(() => els.packResult.scrollIntoView({ behavior: 'smooth', block: 'start' }), 160);
    } catch (error) {
      console.error(error);
      state.generatingPack = false;
      els.packLoading.hidden = true;
      clearInterval(state.packLoadingTimer);
      updatePackUi();
      toast('这次没排好，再试一次吧');
    }
  }

  function renderPackResult() {
    if (!state.result) return;
    const result = state.result;
    els.packResultTitle.textContent = result.name;
    els.packResultMeta.textContent = `${result.items.length} 枚 · ${result.mode === 'static' ? '静态表情包' : '动态表情包'}`;
    els.packStale.hidden = !result.stale;
    els.packResultGrid.innerHTML = result.items
      .map(
        (item, index) => `
        <div class="result-tile${result.mode === 'dynamic' ? ' is-dynamic' : ''}" style="--d:${(index * 0.13).toFixed(2)}s">
          <div class="result-art">
            <img src="${item.thumb}" alt="${escapeHtml(item.label)}" loading="lazy">
          </div>
          <div class="result-label">
            <span>${escapeHtml(item.label)}${result.mode === 'dynamic' ? ' · 动效' : ''}</span>
            <button class="item-download" type="button" data-download-item="${item.id}" title="下载这一枚 ${result.outputSize}px PNG" aria-label="下载${escapeHtml(item.label)}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>
            </button>
          </div>
        </div>`
      )
      .join('');
    updatePackUi();
  }

  function markPackStale() {
    if (!state.result || state.result.stale) return;
    state.result.stale = true;
    els.packStale.hidden = false;
  }

  /* ---------------- canvas ---------------- */

  function loadImage(src) {
    if (imageCache.has(src)) return imageCache.get(src);
    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`image failed: ${src}`));
      img.src = src;
    });
    imageCache.set(src, promise);
    return promise;
  }

  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function drawSparkle(context, x, y, radius, alpha) {
    context.save();
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI / 4) * i - Math.PI / 2;
      const r = i % 2 === 0 ? radius : radius * 0.28;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.strokeStyle = `rgba(30, 27, 22, ${alpha})`;
    context.lineWidth = 4;
    context.lineJoin = 'round';
    context.stroke();
    context.restore();
  }

  function drawWhiteOutline(context, image, x, y, width, height) {
    const silhouette = document.createElement('canvas');
    silhouette.width = Math.max(1, Math.round(width));
    silhouette.height = Math.max(1, Math.round(height));
    const sctx = silhouette.getContext('2d');
    sctx.drawImage(image, 0, 0, silhouette.width, silhouette.height);
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = '#fffdf7';
    sctx.fillRect(0, 0, silhouette.width, silhouette.height);
    for (let i = 0; i < 12; i += 1) {
      const angle = (Math.PI * 2 * i) / 12;
      context.drawImage(silhouette, x + Math.cos(angle) * 10, y + Math.sin(angle) * 10, width, height);
    }
  }

  function scaledCanvas(source, size) {
    const out = document.createElement('canvas');
    out.width = size;
    out.height = size;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, size, size);
    return out;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve) => {
      if (canvas.toBlob) canvas.toBlob((blob) => resolve(blob), 'image/png');
      else resolve(null);
    });
  }

  async function composeSticker(ip, sticker, caption) {
    const image = await loadImage(sticker.src);
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    const maxW = 700;
    const maxH = 610;
    const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight, 1.35);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const x = (1024 - width) / 2;
    const y = 88 + (maxH - height) / 2;

    drawWhiteOutline(ctx, image, x, y, width, height);

    ctx.save();
    const filter = VISUAL_FILTER[ip.visual] || 'none';
    if (filter !== 'none' && 'filter' in ctx) ctx.filter = filter;
    if (ip.visual === 'pixel') ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x, y, width, height);
    ctx.restore();

    drawSparkle(ctx, 118, 132, 24, 0.18);
    drawSparkle(ctx, 922, 174, 15, 0.14);

    const length = Math.max(4, Array.from(caption).length);
    const fontSize = Math.min(96, Math.max(36, Math.floor(720 / length)));
    ctx.font = `400 ${fontSize}px "ZCOOL KuaiLe", "PingFang SC", "Hiragino Sans GB", sans-serif`;
    const textWidth = ctx.measureText(caption).width;
    const bubbleW = Math.min(820, Math.max(310, textWidth + 80));
    const bubbleH = fontSize * 1.5 + 34;
    const bubbleY = 940 - bubbleH;

    ctx.save();
    ctx.translate(512, bubbleY + bubbleH / 2);
    ctx.rotate((-1.2 * Math.PI) / 180);

    ctx.beginPath();
    ctx.arc(-bubbleW * 0.2, -bubbleH / 2 - 21, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf7';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1e1b16';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-bubbleW * 0.2 - 22, -bubbleH / 2 - 40, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf7';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.stroke();

    roundedRect(ctx, -bubbleW / 2, -bubbleH / 2, bubbleW, bubbleH, 31);
    ctx.fillStyle = '#fffdf7';
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#1e1b16';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#1e1b16';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 ${fontSize}px "ZCOOL KuaiLe", "PingFang SC", "Hiragino Sans GB", sans-serif`;
    ctx.fillText(caption, 0, 6);
    ctx.restore();

    ctx.save();
    ctx.font = '400 22px "ZCOOL KuaiLe", "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(30, 27, 22, 0.36)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('1moji', 962, 994);
    ctx.restore();

    return canvas;
  }

  async function makePackCover(name, count) {
    const ip = state.ip;
    const W = 720;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = W;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createLinearGradient(0, 0, W, W);
    gradient.addColorStop(0, ip.palette[0]);
    gradient.addColorStop(0.6, ip.palette[1]);
    gradient.addColorStop(1, ip.palette[2]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, W);

    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = '#1e1b16';
    ctx.lineWidth = 1;
    for (let i = 0; i < W; i += 36) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, W);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(W, i);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 253, 247, 0.42)';
    ctx.beginPath();
    ctx.ellipse(W / 2, W * 0.47, W * 0.34, W * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    const image = await loadImage(stickerById(ip.base, ip.poseId).src);
    const imageSize = 330;
    ctx.save();
    const filter = VISUAL_FILTER[ip.visual] || 'none';
    if (filter !== 'none' && 'filter' in ctx) ctx.filter = filter;
    if (ip.visual === 'pixel') ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, W / 2 - imageSize / 2, 95, imageSize, imageSize);
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 253, 247, 0.45)';
    ctx.fillRect(27, 25, 92, 25);
    ctx.fillStyle = '#1e1b16';
    ctx.font = '400 14px "ZCOOL KuaiLe", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('1MOJI · PACK', 38, 38);

    roundedRect(ctx, 50, 550, 620, 116, 17);
    ctx.fillStyle = 'rgba(255, 253, 247, 0.9)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1e1b16';
    ctx.stroke();

    ctx.fillStyle = '#1e1b16';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const titleSize = name.length > 9 ? 31 : 39;
    ctx.font = `400 ${titleSize}px "ZCOOL KuaiLe", "PingFang SC", sans-serif`;
    ctx.fillText(name, 76, 609);
    ctx.font = '400 17px "PingFang SC", "Hiragino Sans GB", sans-serif';
    ctx.fillStyle = 'rgba(30, 27, 22, 0.56)';
    ctx.fillText(`${count} 枚 · ${state.mode === 'dynamic' ? '动态表情包' : '静态表情包'} · ${ip.name}`, 78, 638);

    ctx.fillStyle = 'rgba(30, 27, 22, 0.35)';
    ctx.font = '400 13px "ZCOOL KuaiLe", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('1moji', 660, 700);

    return canvas;
  }

  function makePackSheet(name, items) {
    const cols = 4;
    const rows = Math.ceil(items.length / cols);
    const cell = 350;
    const gap = 24;
    const header = 164;
    const footer = 58;
    const W = 1600;
    const H = header + rows * (cell + gap) + footer;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fbf8ef';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = 'rgba(30, 27, 22, 0.15)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#1e1b16';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '400 56px "ZCOOL KuaiLe", "PingFang SC", sans-serif';
    ctx.fillText(name, 60, 88);
    ctx.font = '400 20px "PingFang SC", "Hiragino Sans GB", sans-serif';
    ctx.fillStyle = 'rgba(30, 27, 22, 0.55)';
    ctx.fillText(`${state.ip.name} · ${items.length} 枚 · ${state.mode === 'dynamic' ? '动态表情包' : '静态表情包'} · 1moji`, 62, 122);

    items.forEach((item, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = 60 + col * (cell + gap);
      const y = header + row * (cell + gap);
      ctx.save();
      ctx.shadowColor = 'rgba(30, 27, 22, 0.22)';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 5;
      ctx.shadowOffsetY = 6;
      roundedRect(ctx, x, y, cell, cell, 18);
      ctx.fillStyle = '#fffdf7';
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1e1b16';
      roundedRect(ctx, x, y, cell, cell, 18);
      ctx.stroke();
      ctx.drawImage(item.canvas, x + 16, y + 16, cell - 32, cell - 32);
      ctx.fillStyle = 'rgba(30, 27, 22, 0.35)';
      ctx.font = '400 16px "ZCOOL KuaiLe", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(index + 1).padStart(2, '0'), x + cell - 18, y + 26);
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(30, 27, 22, 0.4)';
    ctx.font = '400 16px "PingFang SC", "Hiragino Sans GB", sans-serif';
    ctx.fillText('1moji · 表情包制造所 · 本地素材演示', 60, H - 22);
    ctx.textAlign = 'right';
    ctx.fillText('MADE WITH 1MOJI', W - 60, H - 22);

    return canvas;
  }

  /* ---------------- dynamic export ---------------- */

  function recorderMime() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    return types.find((type) => MediaRecorder.isTypeSupported(type)) || null;
  }

  function recordCanvas(drawFrame, duration, size) {
    return new Promise((resolve, reject) => {
      const mime = recorderMime();
      if (!mime) {
        reject(new Error('recording unsupported'));
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      drawFrame(ctx, 0);
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => reject(recorder.error || new Error('recording failed'));
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      const start = performance.now();
      recorder.start(100);
      const timer = setInterval(() => {
        const elapsed = (performance.now() - start) / 1000;
        drawFrame(ctx, Math.min(elapsed, duration));
        if (elapsed >= duration) {
          clearInterval(timer);
          setTimeout(() => {
            if (recorder.state !== 'inactive') recorder.stop();
          }, 160);
        }
      }, 33);
      recorder.addEventListener('stop', () => clearInterval(timer));
      recorder.addEventListener('error', () => clearInterval(timer));
    });
  }

  function drawDynamicBackground(ctx, size) {
    ctx.fillStyle = '#fbf8ef';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.strokeStyle = 'rgba(30, 27, 22, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 36) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.restore();
  }

  async function recordPackReel(result) {
    const perItem = 0.82;
    const duration = Math.max(2.2, result.items.length * perItem);
    const size = 1080;
    return recordCanvas((ctx, elapsed) => {
      drawDynamicBackground(ctx, size);
      const index = Math.min(result.items.length - 1, Math.floor(elapsed / perItem));
      const item = result.items[index];
      const local = (elapsed % perItem) / perItem;
      const phase = Math.sin(local * Math.PI * 2);
      ctx.fillStyle = '#1e1b16';
      ctx.textAlign = 'left';
      ctx.font = '400 32px "ZCOOL KuaiLe", "PingFang SC", sans-serif';
      ctx.fillText(result.name, 54, 62);
      ctx.font = '400 16px "PingFang SC", "Hiragino Sans GB", sans-serif';
      ctx.fillStyle = 'rgba(30, 27, 22, 0.52)';
      ctx.fillText(`${result.ipName} · ${result.items.length} 枚 · ${result.mode === 'dynamic' ? '动态表情包' : '静态表情包'}`, 56, 88);
      ctx.save();
      ctx.translate(size / 2, 560 + phase * 12);
      ctx.rotate(phase * 0.012);
      ctx.drawImage(item.canvas, -390, -390, 780, 780);
      ctx.restore();
      ctx.fillStyle = 'rgba(30, 27, 22, 0.25)';
      ctx.textAlign = 'center';
      ctx.font = '400 14px "PingFang SC", sans-serif';
      ctx.fillText(item.label, size / 2, 1000);
      for (let i = 0; i < result.items.length; i += 1) {
        ctx.beginPath();
        ctx.arc(54 + i * 18, 1036, 4, 0, Math.PI * 2);
        ctx.fillStyle = i === index ? '#1e1b16' : 'rgba(30, 27, 22, 0.2)';
        ctx.fill();
      }
    }, duration, size);
  }

  function withTimeout(promise, ms, message) {
    return Promise.race([
      promise,
      new Promise((resolve, reject) => {
        setTimeout(() => reject(new Error(message || 'timeout')), ms);
      }),
    ]);
  }

  async function withBusy(button, label, task) {
    const original = button.innerHTML;
    button.disabled = true;
    button.textContent = label;
    try {
      return await task();
    } finally {
      button.innerHTML = original;
      button.disabled = false;
    }
  }

  async function downloadPack() {
    if (!state.result) return;
    const result = state.result;
    if (result.mode === 'dynamic') {
      if (!recorderMime()) {
        if (result.sheetBlob) downloadBlob(result.sheetBlob, `${sanitizeName(result.name)}-静态预览.png`);
        toast('当前浏览器不支持动态录制，已下载静态预览');
        return;
      }
      await withBusy(els.downloadPackBtn, '正在录制…', async () => {
        try {
          const blob = await withTimeout(recordPackReel(result), 30000, 'recording timeout');
          downloadBlob(blob, `${sanitizeName(result.name)}-动态演示.webm`);
          toast('动态演示已开始下载');
        } catch (error) {
          console.error(error);
          if (result.sheetBlob) downloadBlob(result.sheetBlob, `${sanitizeName(result.name)}-静态预览.png`);
          toast('动态导出失败，已下载静态预览');
        }
      });
      return;
    }
    if (result.sheetBlob) {
      downloadBlob(result.sheetBlob, `${sanitizeName(result.name)}-整套预览.png`);
      toast('整套预览图已开始下载');
    }
  }

  async function downloadItem(id) {
    if (!state.result) return;
    const item = state.result.items.find((entry) => entry.id === id);
    if (!item) return;
    const size = state.result.outputSize || 240;
    const blob = await canvasToBlob(scaledCanvas(item.canvas, size));
    if (blob) {
      downloadBlob(blob, `${sanitizeName(state.result.name)}-${sanitizeName(item.label)}-${size}.png`);
      toast(
        state.result.mode === 'dynamic'
          ? '已下载这一枚的静态帧；整套动效请用「下载动态演示」'
          : '单枚表情已开始下载'
      );
    }
  }

  function savePack() {
    if (!state.result || state.result.saved) return;
    const result = state.result;
    const record = {
      id: result.id,
      characterId: state.ip.base,
      characterName: result.ipName,
      caption: result.name,
      title: result.name,
      dataUrl: result.coverDataUrl,
      size: Math.round((result.coverDataUrl.length * 3) / 4),
      createdAt: Date.now(),
    };
    const saved = M.saveCreation(record);
    if (!saved.ok) {
      toast('浏览器存储已满，先清空一些旧保存吧');
      return;
    }
    result.saved = true;
    els.savePackBtn.disabled = true;
    els.savePackLabel.textContent = '已存进作品集';
    toast('整套表情已存进作品集', { label: '去作品集', href: 'index.html#saved' });
  }

  /* ---------------- events ---------------- */

  function bindEvents() {
    els.themeOptions.addEventListener('click', (event) => {
      if (isBusy()) return;
      const button = event.target.closest('[data-topic]');
      if (!button) return;
      state.theme = button.dataset.topic;
      state.customTheme = '';
      els.customTheme.value = '';
      if (state.ip) {
        clearIp();
        syncUi();
        toast('主题变了，重新生成 IP 形象吧');
      } else syncUi();
    });

    els.useCustomTheme.addEventListener('click', () => {
      if (isBusy()) return;
      const value = els.customTheme.value.trim();
      if (!value) {
        toast('先写一个自定义主题');
        return;
      }
      state.theme = 'custom';
      state.customTheme = value;
      if (state.ip) {
        clearIp();
        toast('主题变了，重新生成 IP 形象吧');
      }
      syncUi();
    });

    els.customTheme.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        els.useCustomTheme.click();
      }
    });

    $$('.style-tile').forEach((button) => {
      button.addEventListener('click', () => {
        if (isBusy()) return;
        const id = button.dataset.style;
        if (state.styles.has(id)) {
          state.styles.delete(id);
        } else if (totalStyles() >= 5) {
          toast('最多选 5 个风格');
          return;
        } else {
          state.styles.add(id);
        }
        if (state.ip) {
          clearIp();
          toast('风格变了，重新生成 IP 形象吧');
        }
        syncUi();
      });
    });

    els.addCustomStyle.addEventListener('click', () => {
      if (isBusy()) return;
      const value = els.customStyle.value.trim();
      if (!value) {
        toast('先写一个自定义风格');
        return;
      }
      if (totalStyles() >= 5) {
        toast('最多选 5 个风格');
        return;
      }
      if (state.customStyles.includes(value)) {
        toast('这个风格已经加过了');
        return;
      }
      state.customStyles.push(value);
      els.customStyle.value = '';
      if (state.ip) {
        clearIp();
        toast('风格变了，重新生成 IP 形象吧');
      }
      syncUi();
    });

    els.customStyleList.addEventListener('click', (event) => {
      if (isBusy()) return;
      const button = event.target.closest('[data-remove-custom-style]');
      if (!button) return;
      state.customStyles.splice(Number(button.dataset.removeCustomStyle), 1);
      if (state.ip) {
        clearIp();
        toast('风格变了，重新生成 IP 形象吧');
      }
      syncUi();
    });

    $$('.p-chip').forEach((button) => {
      button.addEventListener('click', () => {
        if (isBusy()) return;
        const id = button.dataset.personality;
        if (state.personalities.has(id)) {
          state.personalities.delete(id);
        } else if (state.personalities.size >= 5) {
          toast('最多选 5 个性格');
          return;
        } else {
          state.personalities.add(id);
        }
        if (state.ip) {
          clearIp();
          toast('性格变了，重新生成 IP 形象吧');
        }
        syncUi();
      });
    });

    els.entityOptions.addEventListener('click', (event) => {
      if (isBusy()) return;
      const button = event.target.closest('[data-entity]');
      if (!button) return;
      const id = button.dataset.entity;
      state.entity = state.entity === id ? null : id;
      if (state.ip) {
        clearIp();
        toast('类型变了，重新生成 IP 形象吧');
      }
      syncUi();
    });

    els.customDesc.addEventListener('input', () => {
      state.customDesc = els.customDesc.value;
      els.descCount.textContent = `${state.customDesc.length} / 60`;
      if (state.ip) {
        state.ip.custom = state.customDesc.trim();
        if (state.ip.custom) {
          els.ipCustomQuote.textContent = `“${state.ip.custom}”`;
          els.ipCustomQuote.hidden = false;
        } else {
          els.ipCustomQuote.textContent = '';
          els.ipCustomQuote.hidden = true;
        }
      }
    });

    els.randomDesc.addEventListener('click', () => {
      if (isBusy()) return;
      const idea = DESC_IDEAS[Math.floor(Math.random() * DESC_IDEAS.length)];
      els.customDesc.value = idea;
      state.customDesc = idea;
      els.descCount.textContent = `${idea.length} / 60`;
      if (state.ip) {
        state.ip.custom = idea;
        els.ipCustomQuote.textContent = `“${idea}”`;
        els.ipCustomQuote.hidden = false;
      }
    });

    els.generateIpBtn.addEventListener('click', () => generateIp(false));
    els.regenerateIpBtn.addEventListener('click', () => generateIp(true));

    els.renameIpBtn.addEventListener('click', () => {
      if (!state.ip || isBusy()) return;
      const oldDefault = `${state.ip.name}的日常`;
      state.ip.name = pickName(state.ip.base);
      if (!state.packName || state.packName === oldDefault) {
        state.packName = `${state.ip.name}的日常`;
        els.packName.value = state.packName;
      }
      if (state.result) state.result.stale = true;
      renderIp();
      syncUi();
      toast(`新名字：${state.ip.name}`);
    });

    els.modeOptions.addEventListener('click', (event) => {
      if (isBusy()) return;
      const card = event.target.closest('[data-mode]');
      if (!card) return;
      if (!state.ip) {
        toast('先生成 IP 形象');
        return;
      }
      state.mode = card.dataset.mode;
      if (state.result) {
        state.result = null;
        els.packResult.hidden = true;
      }
      if (!state.packName) {
        state.packName = `${state.ip.name}的日常`;
        els.packName.value = state.packName;
      }
      syncUi();
      toast(state.mode === 'static' ? '静态表情包，轻量好上架' : '动态表情包，会动更抓人');
    });

    els.packName.addEventListener('input', () => {
      state.packName = els.packName.value;
      updateCover();
      markPackStale();
    });

    els.packCaptions.addEventListener('input', () => {
      state.captions = els.packCaptions.value;
      updatePackUi();
      markPackStale();
    });

    els.packAmount.addEventListener('change', () => {
      state.count = Number(els.packAmount.value) || 3;
      updateCover();
      updatePackUi();
      markPackStale();
    });

    els.outputSize.addEventListener('change', () => {
      state.outputSize = Number(els.outputSize.value) || 240;
      updatePackUi();
      markPackStale();
    });

    els.generatePackBtn.addEventListener('click', generatePack);
    els.downloadPackBtn.addEventListener('click', downloadPack);
    els.savePackBtn.addEventListener('click', savePack);
    els.regeneratePackBtn.addEventListener('click', () => {
      if (state.generatingPack) return;
      state.result = null;
      els.packResult.hidden = true;
      generatePack();
    });

    els.packResultGrid.addEventListener('click', (event) => {
      const button = event.target.closest('[data-download-item]');
      if (!button) return;
      downloadItem(button.dataset.downloadItem);
    });

    $$('[data-next]').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.disabled || isLocked(button.dataset.next)) return;
        scrollToStep(button.dataset.next);
      });
    });

    document.addEventListener('keydown', (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.key !== 'Enter') return;
      if (state.ip && state.mode) {
        event.preventDefault();
        generatePack();
      } else if (readyForIp() && !state.ip) {
        event.preventDefault();
        generateIp(false);
      }
    });
  }

  function applyDeepLink() {
    const params = new URLSearchParams(window.location.search);
    const character = params.get('character');
    if (!character || !DATA.characters[character]) return;
    const presets = {
      maodan: { theme: 'work', entity: 'animal', style: 'hand', personality: 'soft' },
      mamie: { theme: 'study', entity: 'animal', style: 'watercolor', personality: 'sunny' },
      potato: { theme: 'roast', entity: 'food', style: 'pixel', personality: 'fierce' },
    };
    const preset = presets[character];
    if (!preset) return;
    state.theme = preset.theme;
    state.entity = preset.entity;
    state.styles = new Set([preset.style]);
    state.personalities = new Set([preset.personality]);
    syncUi();
    setTimeout(() => {
      toast(`已按「${DATA.characters[character].name}」选好方向，直接生成 IP 形象吧`);
      scrollToStep('ip');
    }, 500);
  }

  function init() {
    renderTopics();
    renderStyles();
    renderPersonalities();
    renderEntities();
    els.packCaptions.value = state.captions;
    els.packAmount.value = String(state.count);
    els.outputSize.value = String(state.outputSize);
    els.descCount.textContent = '0 / 60';
    syncUi();
    bindEvents();
    applyDeepLink();
  }

  init();
})();
