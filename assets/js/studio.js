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

  const ENTITY_DESC_IDEAS = {
    person: [
      '一个戴圆框眼镜、穿米色针织开衫的短发上班族，抱着马克杯，表情困倦但可爱',
      '一个扎双马尾、穿背带裤、背着画板的元气女孩',
      '一个穿深色风衣、戴耳机、爱在便利店买夜宵的男生',
      '一个穿围裙、戴厨师帽、脸上沾了面粉的甜品师',
      '一个穿校服、抱着厚厚练习册、眼神放空的高中生',
      '一个戴毛线帽、穿宽松卫衣、在公园遛狗的插画师',
      '一个穿西装、夹着文件夹、午休偷偷打瞌睡的上班族',
      '一个扎低马尾、穿白大褂、拿着咖啡的年轻研究员',
      '一个穿汉服、撑纸伞、喜欢在雨天散步的女孩',
      '一个戴棒球帽、穿运动服、踩着滑板的少年',
      '一个穿睡袍、抱枕头、头发乱糟糟的居家女孩',
      '一个戴画家帽、围围裙、手上有颜料的美术老师',
    ],
    animal: [
      '一只圆脸短腿的柴犬，戴红色小围巾，嘴里叼着网球',
      '一只炸毛的橘猫，抱着毛线团，尾巴翘得高高的',
      '一只圆滚滚的企鹅，戴蓝色针织帽，踩着冰面',
      '一只背着书包的小水獭，手里拿着小鱼干',
      '一只耳朵很长的小白兔，穿背带裤，抱着一根胡萝卜',
      '一只戴飞行员护目镜的柯基，踩着小滑板',
    ],
    plant: [
      '一棵圆叶薄荷，叶片上挂着露珠，顶着小小的花盆',
      '一朵戴草帽的向日葵，花盘圆圆的，手里拿着小水壶',
      '一株刚发芽的仙人掌，戴粉色蝴蝶结，表情害羞',
      '一棵会走路的蘑菇，伞盖上有白色圆点，穿小雨靴',
    ],
    food: [
      '一块穿背带裤的吐司，顶着一颗煎蛋，手里拿果酱',
      '一颗圆滚滚的草莓，戴叶子小帽，脸颊红红的',
      '一个端着奶茶的包子，头顶冒热气，满足地眯眼',
      '一根戴墨镜的薯条，穿运动鞋，摆出酷酷的姿势',
    ],
    object: [
      '一个拟人化的旧相机，圆角机身，挂着镜头盖，戴围巾',
      '一个穿毛衣的搪瓷杯，杯口冒热气，短手短脚',
      '一个戴睡帽的小台灯，灯罩圆圆的，表情困倦',
      '一个背着小包的钥匙串，钥匙变成短手短脚',
    ],
  };

  const THEME_PERSON_ROLES = {
    universal: '一个穿米色针织开衫、抱着马克杯的年轻人',
    hot: '一个戴耳机、低头刷手机的年轻人',
    festival: '一个穿红色毛衣、提着纸灯笼的年轻人',
    study: '一个背书包、抱着练习册的高中生',
    work: '一个穿衬衫、抱着文件夹的上班族',
    couple: '一个穿情侣毛衣、拿两杯奶茶的年轻人',
    graduation: '一个穿学士服、抱着毕业证书的毕业生',
    moments: '一个拿相机、在街边拍照的年轻人',
    redpacket: '一个穿新中式拜年服、拿着红包的年轻人',
    gaming: '一个穿连帽卫衣、拿着游戏手柄的玩家',
    fitness: '一个穿运动服、脖子上搭着毛巾的健身者',
    roast: '一个抱着手臂、撇着嘴的年轻人',
    group: '一个举着手机、正在发群消息的年轻人',
    solar: '一个穿薄外套、在树下散步的年轻人',
    invite: '一个穿小礼服、拿着电影票的年轻人',
    motivate: '一个穿运动外套、握拳打气的年轻人',
  };

  const PERSON_DETAILS = [
    '短发、戴圆框眼镜、脸颊有点婴儿肥',
    '扎低马尾、戴细框眼镜、眼下有淡淡黑眼圈',
    '微卷短发、戴银色小耳环、笑起来有小虎牙',
    '齐肩发、穿宽松针织衫、表情有点困',
    '头发扎成丸子头、别着黄色发夹、脸颊红红的',
    '戴毛线帽、背帆布包、手插在口袋里',
    '戴棒球帽、穿运动外套、站姿很有精神',
  ];

  const ENTITY_LOCKS = {
    person: '【类型锁定：人物】角色必须是一个人类人物，有清楚的头部、五官、躯干、手臂和腿，可以穿衣服、有发型；不能生成狗、猫、动物、兽人、动物拟人、宠物、植物、食物或物品作为角色本体。',
    animal: '【类型锁定：动物】角色必须是一只动物，有清楚的动物头部、耳朵、四肢或尾巴；不能生成人类、人物、兽人、植物、食物或物品作为角色本体。',
    plant: '【类型锁定：植物】角色必须是一株植物，有叶片、茎、花瓣或嫩芽；不能生成人类、动物、食物或物品作为角色本体。',
    food: '【类型锁定：食物】角色必须是一个食物本体，有清楚的食材形状和拟人表情；不能生成人类、动物、植物或物品作为角色本体。',
    object: '【类型锁定：物品】角色必须是一个物品本体，有清楚的物品轮廓和拟人表情；不能生成人类、动物、植物或食物作为角色本体。',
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
    ipReferenceInput: $('#ipReferenceInput'),
    ipReferencePreview: $('#ipReferencePreview'),
    ipReferenceImage: $('#ipReferenceImage'),
    ipReferenceName: $('#ipReferenceName'),
    clearIpReference: $('#clearIpReference'),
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
    ipAiCandidates: $('#ipAiCandidates'),
    ipCandidateGrid: $('#ipCandidateGrid'),
    ipCandidateState: $('#ipCandidateState'),
    selectAllIpCandidates: $('#selectAllIpCandidates'),
    ipVariantSwitcher: $('#ipVariantSwitcher'),
    ipVariantList: $('#ipVariantList'),
    comboActiveIp: $('#comboActiveIp'),
    optimizeIpCandidate: $('#optimizeIpCandidate'),
    regenerateIpCandidates: $('#regenerateIpCandidates'),
    ipOptimizeForm: $('#ipOptimizeForm'),
    ipOptimizePrompt: $('#ipOptimizePrompt'),
    ipOptimizeCancel: $('#ipOptimizeCancel'),
    aiIpName: $('#aiIpName'),
    ipBadge: $('#ipBadge'),
    ipName: $('#ipName'),
    ipTagline: $('#ipTagline'),
    ipCustomQuote: $('#ipCustomQuote'),
    ipTags: $('#ipTags'),
    ipPalette: $('#ipPalette'),
    ipAutoSaveState: $('#ipAutoSaveState'),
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
    comboBuilder: $('#comboBuilder'),
    comboEmotionChips: $('#comboEmotionChips'),
    comboActionChips: $('#comboActionChips'),
    comboCaptionChips: $('#comboCaptionChips'),
    comboEmotionSlot: $('#comboEmotionSlot'),
    comboActionSlot: $('#comboActionSlot'),
    comboCaptionSlot: $('#comboCaptionSlot'),
    addComboBtn: $('#addComboBtn'),
    comboList: $('#comboList'),
    comboEmpty: $('#comboEmpty'),
    comboCount: $('#comboCount'),
    comboPackName: $('#comboPackName'),
    comboOutputSize: $('#comboOutputSize'),
    comboStaticAiSettings: $('#comboStaticAiSettings'),
    comboDynamicAiSettings: $('#comboDynamicAiSettings'),
    comboDirectNote: $('#comboDirectNote'),
    comboPrev: $('#comboPrev'),
    comboNext: $('#comboNext'),
    stepTheme: $('#step-theme'),
    stepStyle: $('#step-style'),
    stepPersonality: $('#step-personality'),
    stepIp: $('#step-ip'),
    stepMode: $('#step-mode'),
    stepPack: $('#step-pack'),
    aiVideoPanel: $('#aiVideoPanel'),
    aiVideoName: $('#aiVideoName'),
    aiVideoCombo: $('#aiVideoCombo'),
    aiVideoDuration: $('#aiVideoDuration'),
    aiVideoResolution: $('#aiVideoResolution'),
    aiVideoState: $('#aiVideoState'),
    aiVideoHint: $('#aiVideoHint'),
    aiVideoFrame: $('#aiVideoFrame'),
    aiVideoPoster: $('#aiVideoPoster'),
    aiVideoPlayer: $('#aiVideoPlayer'),
    aiVideoTag: $('#aiVideoTag'),
    aiVideoProgress: $('#aiVideoProgress'),
    aiVideoBar: $('#aiVideoBar'),
    aiVideoStatus: $('#aiVideoStatus'),
    aiVideoMeta: $('#aiVideoMeta'),
    aiVideoMetaText: $('#aiVideoMetaText'),
    generateVideoBtn: $('#generateVideoBtn'),
    downloadVideoBtn: $('#downloadVideoBtn'),
    downloadOriginalVideoBtn: $('#downloadOriginalVideoBtn'),
    aiVideoHistory: $('#aiVideoHistory'),
    aiVideoHistoryGrid: $('#aiVideoHistoryGrid'),
    aiVideoHistoryCount: $('#aiVideoHistoryCount'),
    aiImagePanel: $('#aiImagePanel'),
    aiImageName: $('#aiImageName'),
    aiImageCombo: $('#aiImageCombo'),
    aiImageSize: $('#aiImageSize'),
    aiImageBackground: $('#aiImageBackground'),
    aiImageUseReference: $('#aiImageUseReference'),
    aiImageState: $('#aiImageState'),
    aiImageHint: $('#aiImageHint'),
    aiImageFrame: $('#aiImageFrame'),
    aiImagePreview: $('#aiImagePreview'),
    aiImageTag: $('#aiImageTag'),
    aiImageProgress: $('#aiImageProgress'),
    aiImageBar: $('#aiImageBar'),
    aiImageStatus: $('#aiImageStatus'),
    aiImageMeta: $('#aiImageMeta'),
    aiImageMetaText: $('#aiImageMetaText'),
    generateImageBtn: $('#generateImageBtn'),
    downloadImageBtn: $('#downloadImageBtn'),
    aiImageHistory: $('#aiImageHistory'),
    aiImageHistoryGrid: $('#aiImageHistoryGrid'),
    aiImageHistoryCount: $('#aiImageHistoryCount'),
    useImageAsFrameBtn: $('#useImageAsFrameBtn'),
    clearVideoFrameBtn: $('#clearVideoFrameBtn'),
  };

  const state = {
    theme: null,
    customTheme: '',
    styles: new Set(),
    customStyles: [],
    personalities: new Set(),
    entity: null,
    customDesc: '',
    descAuto: false,
    descAiKey: '',
    descriptionHistory: [],
    generatingDescription: false,
    ipReference: null,
    ip: null,
    ipVariants: [],
    savedIpId: '',
    mode: null,
    captions: '今天也要开心呀\n我裂开了\n摸鱼中',
    count: 3,
    outputSize: 1024,
    packName: '',
    combos: [],
    usedComboTags: { emotion: new Set(), action: new Set(), caption: new Set() },
    comboEmotion: '',
    comboAction: '',
    comboCaption: '',
    customComboEmotions: [],
    customComboActions: [],
    customComboCaptions: [],
    result: null,
    generatingIp: false,
    generatingPack: false,
    ipLoadingTimer: null,
    packLoadingTimer: null,
  };

  const ipAiState = {
    candidates: [],
    selected: new Set(),
    focused: -1,
    busy: false,
    token: 0,
  };

  const COMBO_OPTIONS = {
    emotion: ['开心', '难过', '得意', '害羞', '撒娇', '无奈', '兴奋', '疲惫', '思考', '惊讶', '紧张', '崩溃', '感动', '心动', '期待'],
    action: ['跳跃', '跳舞', '拥抱', '比心', '挥手', '鼓掌', '摊手', '转圈', '走路', '击掌', '飞吻', '点赞', '摆烂', '狂奔', '摇头'],
    caption: ['冲冲冲', '摸鱼', '晚安', '加油', '哈哈哈', '哭', '翻白眼', '耶', '困了', '困', '666', '嘻嘻', '等等', '收到', '好的'],
  };
  const COMBO_MAX = 12;

  const DESCRIPTION_API = '/api/ip-description';
  const DESC_MAX = 260;

  /* AI 短片：所有请求都走本机 server.py，API Key 不进浏览器 */
  const VIDEO_API = '/api/video';
  const VIDEO_STATUS_TEXT = {
    idle: '待生成',
    submitting: '正在提交',
    queued: '排队中',
    running: '生成中',
    done: '已完成',
    error: '生成失败',
  };
  const videoState = {
    config: null,
    configError: '',
    status: 'idle',
    taskId: '',
    url: '',
    error: '',
    startedAt: 0,
    poster: '',
    posterKey: '',
    customFrame: '',
    customFrameComboKey: '',
    pendingCombo: null,
    pendingDuration: 0,
    pendingResolution: '',
    items: [],
  };

  /* AI 生图：同样走本机 server.py */
  const IMAGE_API = '/api/image';
  const IMAGE_STATUS_TEXT = {
    idle: '待生成',
    generating: '生成中',
    done: '已完成',
    error: '生成失败',
  };
  const imageState = {
    config: null,
    status: 'idle',
    id: '',
    url: '',
    format: 'png',
    error: '',
    startedAt: 0,
    timer: null,
    token: 0,
    comboKey: '',
    items: [],
  };

  const imageCache = new Map();
  const comboAutoQueue = [];
  let idCounter = 0;

  /* ---------------- helpers ---------------- */

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const isBusy = () => state.generatingDescription || state.generatingIp || state.generatingPack || ipAiState.busy;
  const charById = (id) => {
    if (id === 'ai' && state.ip && state.ip.aiCharacter) return state.ip.aiCharacter;
    return DATA.characters[id] || DATA.characters.maodan;
  };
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

  function descriptionSelectionKey() {
    return JSON.stringify({
      theme: themeName(),
      styles: selectedStyles().map((item) => item.name),
      personalities: selectedPersonalities().map((item) => item.name),
      entity: state.entity || '',
    });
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

  function renderIpVariants() {
    if (!els.ipVariantSwitcher || !els.ipVariantList) return;
    const variants = state.ipVariants || [];
    els.ipVariantSwitcher.hidden = variants.length < 2;
    els.ipVariantList.innerHTML = variants.map((variant, index) => {
      const src = variant.aiImage || stickerById(variant.base, variant.poseId).src;
      const active = state.ip && state.ip.id === variant.id;
      return `
        <button class="ip-variant${active ? ' is-active' : ''}" type="button" data-ip-variant="${escapeHtml(variant.id)}" aria-pressed="${active}" title="切换为 ${escapeHtml(variant.name)}">
          <img src="${src}" alt="">
          <span>${String.fromCharCode(65 + index)} · ${escapeHtml(variant.name)}</span>
        </button>`;
    }).join('');
  }

  function switchActiveIp(id) {
    if (videoBusy() || imageBusy() || isBusy()) {
      toast('等当前生成完成后再切换形象');
      return;
    }
    const next = (state.ipVariants || []).find((variant) => variant.id === id);
    if (!next || (state.ip && state.ip.id === next.id)) return;
    state.ip = next;
    state.result = null;
    state.packName = `${next.name}的日常`;
    comboAutoQueue.length = 0;
    resetVideoPanel(false);
    resetImagePanel(false);
    renderIp();
    syncUi();
    toast(`当前主角已切换为 ${next.name}，可以为它生成组合了`);
  }

  function renderIp() {
    if (!state.ip) return;
    const ip = state.ip;
    els.ipImage.src = ip.aiImage || stickerById(ip.base, ip.poseId).src;
    els.ipImage.alt = `${ip.name}的 IP 形象`;
    els.ipStage.className = `ip-stage style-${ip.visual}`;
    els.ipStage.style.setProperty('--ip-a', ip.palette[0]);
    els.ipStage.style.setProperty('--ip-b', ip.palette[1]);
    els.ipStage.style.setProperty('--ip-c', ip.palette[2]);
    els.ipBadge.textContent = ip.badge;
    els.ipName.textContent = ip.name;
    const aiNameField = els.aiIpName && els.aiIpName.closest(".ai-ip-name-field");
    if (aiNameField) aiNameField.hidden = ip.base !== "ai";
    if (els.aiIpName && ip.base === "ai") els.aiIpName.value = ip.name;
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
    renderIpVariants();
  }

  function clearIp() {
    state.ip = null;
    state.ipVariants = [];
    state.mode = null;
    state.result = null;
    state.packName = '';
    ipAiState.candidates = [];
    ipAiState.selected = new Set();
    ipAiState.focused = -1;
    if (els.ipAiCandidates) els.ipAiCandidates.hidden = true;
    if (els.ipCandidateGrid) els.ipCandidateGrid.innerHTML = '';
    if (els.ipVariantSwitcher) els.ipVariantSwitcher.hidden = true;
    if (els.ipVariantList) els.ipVariantList.innerHTML = '';
    els.ipResult.hidden = true;
    els.packResult.hidden = true;
    if (els.ipAutoSaveState) {
      els.ipAutoSaveState.hidden = true;
      els.ipAutoSaveState.textContent = '';
    }
    if (els.packName) els.packName.value = '';
    resetVideoPanel();
    resetImagePanel();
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

  async function generateLocalIp(regenerate) {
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
    if (els.ipAiCandidates) els.ipAiCandidates.hidden = true;
    startIpLoadingLines();

    await delay(regenerate ? 900 : 1100);

    const ip = buildIp(regenerate);
    state.ip = ip;
    state.ipVariants = [ip];
    state.mode = null;
    state.result = null;
    state.packName = `${ip.name}的日常`;
    els.packName.value = state.packName;
    clearInterval(state.ipLoadingTimer);
    state.generatingIp = false;
    els.ipLoading.hidden = true;
    const savedToLibrary = await saveIpProject(ip);
    renderIp();
    resetVideoPanel();
    resetImagePanel();
    syncUi();
    toast(savedToLibrary
      ? `${ip.name} 已保存到我的创作`
      : `${ip.name} 诞生了，但浏览器存储已满，暂未保存`);
    setTimeout(() => els.ipResult.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
  }

  function renderIpReference() {
    const reference = state.ipReference;
    if (!els.ipReferencePreview) return;
    els.ipReferencePreview.hidden = !reference;
    if (reference) {
      els.ipReferenceImage.src = reference.dataUrl;
      els.ipReferenceName.textContent = reference.name;
    } else {
      els.ipReferenceImage.removeAttribute('src');
      els.ipReferenceName.textContent = '';
    }
  }

  function clearIpReference() {
    state.ipReference = null;
    if (els.ipReferenceInput) els.ipReferenceInput.value = '';
    renderIpReference();
  }

  async function normalizeIpReference(file, dataUrl) {
    // Image backends accept PNG/JPEG data URLs. Keep small originals, and turn
    // WebP / oversized uploads into a compatible, bounded reference image.
    if (file.size <= 10 * 1024 * 1024 && (file.type === 'image/png' || file.type === 'image/jpeg')) {
      return dataUrl;
    }
    const image = await loadImage(dataUrl);
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let result = canvas.toDataURL('image/png');
    if (result.length > 10 * 1024 * 1024 * 1.35) {
      result = canvas.toDataURL('image/jpeg', 0.88);
    }
    return result;
  }

  function handleIpReferenceFile(file) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast('请上传 PNG、JPG 或 WebP 图片');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast('参考图不能超过 10MB，请先压缩后再上传');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = await normalizeIpReference(file, String(reader.result || ''));
        state.ipReference = { dataUrl, name: file.name, size: file.size, type: file.type };
        renderIpReference();
        toast('参考图已添加，生成 IP 时会参考它');
      } catch (error) {
        toast('这张图片读取失败，换一张试试');
      }
    };
    reader.onerror = () => toast('参考图读取失败，请重试');
    reader.readAsDataURL(file);
  }

  /* ---------------- AI IP candidates ---------------- */

  const AI_IP_VARIANTS = [
    '方案 A：圆润头身比与简洁外轮廓，完整保持描述中的性格、表情、小动作、配饰和细节。',
    '方案 B：头身比略修长，强化描述中原有动作的肢体节奏，不更换表情、动作或角色设定。',
    '方案 C：精简非核心装饰，突出描述中的小动作和辨识细节，选择最能展示该动作的视角。',
  ];

  function defaultAiIpName() {
    const desc = state.customDesc.trim();
    const entity = entityById(state.entity);
    if (desc && desc.length <= 4) return `小${desc}`;
    if (entity && entity.name) return `小${entity.name}`;
    return '新朋友';
  }

  function setIpDescription(idea, auto, aiKey = '') {
    const text = String(idea || '').slice(0, DESC_MAX);
    state.customDesc = text;
    state.descAuto = Boolean(auto);
    state.descAiKey = aiKey;
    els.customDesc.value = text;
    els.descCount.textContent = `${text.length} / ${DESC_MAX}`;
    if (state.ip) {
      state.ip.custom = text;
      if (text) {
        els.ipCustomQuote.textContent = `“${text}”`;
        els.ipCustomQuote.hidden = false;
      } else {
        els.ipCustomQuote.textContent = '';
        els.ipCustomQuote.hidden = true;
      }
    }
  }

  async function generateRandomDescription() {
    if (isBusy()) return;
    if (!readyForIp()) {
      const missing = [];
      if (!hasTheme()) missing.push('主题');
      if (totalStyles() === 0) missing.push('风格');
      if (state.personalities.size === 0) missing.push('性格');
      toast(`先选好：${missing.join(' / ')}`);
      return;
    }

    state.generatingDescription = true;
    els.randomDesc.textContent = '✷ 正在设计新形象…';
    els.randomDesc.setAttribute('aria-busy', 'true');
    els.customDesc.readOnly = true;
    updateSelectionSummary();

    try {
      // 公网只读预览会明确关闭 AI；先检查入口，避免把禁用响应误报成模型故障。
      const configResponse = await fetch(`${DESCRIPTION_API}/config`, { cache: 'no-store' });
      const config = await configResponse.json().catch(() => ({}));
      if (!configResponse.ok || !config.enabled) {
        throw new Error('当前入口未开放随机描述。公网只读预览不能生成；请在这台电脑打开 http://127.0.0.1:8787/studio.html');
      }

      const entity = entityById(state.entity);
      const res = await fetch(`${DESCRIPTION_API}/random`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: themeName(),
          styles: selectedStyles().map((item) => item.name),
          personalities: selectedPersonalities().map((item) => item.name),
          entity: entity ? entity.name : '',
          previousPrompts: state.descriptionHistory.slice(-8),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        throw new Error('当前 8787 端口仍是旧版服务，请重启 start.command 后再试');
      }
      if (!res.ok || !data.ok || typeof data.prompt !== 'string' || !data.prompt.trim()) {
        const fallback = res.status === 400
          ? '随机描述请求被拒绝（HTTP 400）。请刷新页面，确认已选主题、风格和性格，并使用本机 8787 入口。'
          : `随机描述服务返回异常（HTTP ${res.status}）`;
        throw new Error((data.error && data.error.message) || fallback);
      }
      const prompt = data.prompt.trim();
      const replacesExistingIp = Boolean(state.ip || ipAiState.candidates.length);
      if (replacesExistingIp) clearIp();
      setIpDescription(prompt, true, descriptionSelectionKey());
      state.descriptionHistory = [...state.descriptionHistory, prompt].slice(-8);
      syncUi();
      toast(replacesExistingIp
        ? '新描述已生成，旧形象已失效，请重新生成 IP'
        : '已按主题、风格和性格生成一段全新原创描述');
    } catch (error) {
      toast(`随机描述生成失败：${error.message || '请检查服务后重试'}`);
    } finally {
      state.generatingDescription = false;
      els.randomDesc.textContent = '✷ 随机生成描述';
      els.randomDesc.removeAttribute('aria-busy');
      els.customDesc.readOnly = false;
      updateSelectionSummary();
      updateStepUi();
    }
  }

  function buildAiIpPrompt(variation, refine) {
    const entity = entityById(state.entity);
    const desc = state.customDesc.trim();
    // 用户明确确认的描述优先于类型推断，避免“纸团”被画成动物或人物。
    const subject = desc || (entity ? `一个${entity.name}角色` : '一个原创角色');
    const style = primaryStyle() || { name: '手绘', en: 'HAND', palette: ['#f9e5a6', '#f5c6cf', '#c6dcf1'] };
    const styles = selectedStyles().map((item) => item.name).join('、') || style.name;
    const personalities = selectedPersonalities().map((item) => item.name).join('、');
    const theme = themeName();
    const completeAiDescription = Boolean(desc && state.descAiKey && state.descAiKey === descriptionSelectionKey());
    const lines = [
      `原创表情包角色设计：${subject}。`,
      !completeAiDescription && theme ? `主题：${theme}。` : '',
      !completeAiDescription ? `视觉风格：${styles}。` : '',
      !completeAiDescription && personalities ? `性格气质：${personalities}。` : '',
      !completeAiDescription ? `2D 卡通贴纸表情包角色，粗轮廓，平涂，扁平柔和配色，纯白背景，角色居中，全身或大半身，轮廓清晰，适合做成微信表情包；主色参考：${(style.palette || []).join(' / ')}。` : '',
      // 差异方案与必要画风放在可选参考说明之前，避免长描述把它们截掉。
      variation,
      desc ? '主体锁定：必须严格保持上述角色本体、材质、配色、风格和性格，不能替换成动物、人物或其他角色。' : '',
      '外观具体化：明确头身比、五官、材质、服装或配饰、主色和辅色，形成有辨识度的原创轮廓。',
      '只生成一个完整角色，不要裁切，不要画表情包排版。',
      refine ? `在参考图基础上继续优化：${refine}。保留角色身份、配色和粗轮廓，只改需要改的地方。` : '',
      state.ipReference ? '参考图仅提取抽象线条、配色与贴纸质感；重新设计不同身份、轮廓、配色、服装、表情和姿势，忽略其中可识别的角色、品牌、人物、标志和文字，禁止复刻或生成高度近似设计。' : '',
    ];
    // 后端固定排除项含句号共 119 字；正向提示最多 481 字，超出时明确报错而不静默截断。
    const prompt = lines.filter(Boolean).join('');
    if (prompt.length > 481) {
      throw new Error('描述、参考图与优化要求的总长度超出限制，请精简后再生成（未发送生图请求）');
    }
    return prompt;
  }

  function startAiIpLoadingLines() {
    const lines = ['正在读你的描述…', '给角色画第一版草图…', '让三个方案各自长出来…', '收一收线条，准备交稿…'];
    let index = 0;
    els.ipLoadingText.textContent = lines[0];
    clearInterval(state.ipLoadingTimer);
    state.ipLoadingTimer = setInterval(() => {
      index = (index + 1) % lines.length;
      els.ipLoadingText.textContent = lines[index];
    }, 700);
  }

  async function requestAiIpImage(prompt, references, transparent = false, purpose = 'ip-character') {
    const res = await fetch(`${IMAGE_API}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        purpose,
        size: '1K',
        transparent,
        references: references || [],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error((data.error && data.error.message) || `HTTP ${res.status}`);
    }
    const sourceUrl = `${IMAGE_API}/${data.id}/file`;
    // 上游图片地址可能很快失效；生成成功后立即读入页面，预览、采用和优化共用这一份。
    // 否则预览能显示，点击采用时的第二次 HTTP 读取仍可能返回 404。
    const dataUrl = await fetchImageDataUrl(sourceUrl);
    return {
      id: data.id,
      url: dataUrl,
      sourceUrl,
      format: String(data.format || 'png').toLowerCase(),
      size: data.size || '1K',
    };
  }

  function selectedCandidateIndices() {
    return [...ipAiState.selected].filter((index) => ipAiState.candidates[index]).sort((a, b) => a - b);
  }

  function renderAiIpCandidates() {
    if (!els.ipAiCandidates) return;
    const candidates = ipAiState.candidates;
    els.ipAiCandidates.hidden = candidates.length === 0;
    if (!candidates.length) return;
    const letters = ['A', 'B', 'C'];
    const selected = selectedCandidateIndices();
    els.ipCandidateGrid.innerHTML = candidates
      .map(
        (candidate, index) => {
          const isSelected = ipAiState.selected.has(index);
          const order = selected.indexOf(index);
          const letter = letters[candidate.variantIndex ?? index] || String(index + 1);
          return `
          <button class="ai-ip-candidate${isSelected ? ' is-selected' : ''}" type="button" role="option" aria-selected="${isSelected}" data-ai-candidate="${index}">
            <span class="ai-ip-candidate-art">
              <img src="${candidate.url}" alt="AI 生成的 IP 形象方案 ${letter}" loading="lazy">
              <span class="ai-ip-candidate-check" aria-hidden="true">${order >= 0 ? order + 1 : '✓'}</span>
            </span>
            <span class="ai-ip-candidate-foot">
              <b>方案 ${letter}</b>
              <span>${isSelected ? `已选 ${order + 1}` : '点击使用'}</span>
            </span>
          </button>`;
        }
      )
      .join('');
    if (els.ipCandidateState) {
      els.ipCandidateState.textContent = selected.length
        ? `已选 ${selected.length} / ${candidates.length} 个`
        : `${candidates.length} 个方案 · ${candidates.length < 3 ? `还缺 ${3 - candidates.length} 个` : '点击卡片直接使用'}`;
    }
    if (els.optimizeIpCandidate) els.optimizeIpCandidate.disabled = candidates.length === 0;
    if (els.selectAllIpCandidates) {
      els.selectAllIpCandidates.disabled = candidates.length < 2;
      els.selectAllIpCandidates.textContent = `保留 ${candidates.length} 个`;
    }
    if (els.regenerateIpCandidates) {
      els.regenerateIpCandidates.textContent = candidates.length < 3
        ? `补生成缺少的 ${3 - candidates.length} 个`
        : '换 3 个';
    }
  }

  function selectAiIpCandidate(index) {
    if (isBusy() || !ipAiState.candidates[index]) return;
    ipAiState.selected = new Set([index]);
    ipAiState.focused = index;
    renderAiIpCandidates();
    confirmAiIpCandidate();
  }

  function selectAllAiIpCandidates() {
    if (isBusy() || ipAiState.candidates.length < 2) return;
    ipAiState.selected = new Set(ipAiState.candidates.map((candidate, index) => candidate ? index : -1).filter((index) => index >= 0).slice(0, 3));
    ipAiState.focused = selectedCandidateIndices()[0] ?? -1;
    renderAiIpCandidates();
    confirmAiIpCandidate();
  }

  async function generateAiIpCandidates({ reference = '', refine = '', fillMissing = false, autoFill = false } = {}) {
    if (isBusy()) return;
    if (!imageState.config || !imageState.config.enabled) {
      toast('AI 生图服务没连上，先用本地演示形象');
      generateLocalIp(false);
      return;
    }
    const entity = entityById(state.entity);
    const desc = state.customDesc.trim();
    if (!desc && !entity) {
      toast('先选一个类型，或写一句你想要的形象');
      return;
    }
    const existing = fillMissing ? [...ipAiState.candidates] : [];
    const existingVariants = new Set(existing.map((candidate) => candidate.variantIndex));
    const variantIndices = fillMissing
      ? [0, 1, 2].filter((index) => !existingVariants.has(index))
      : [0, 1, 2];
    if (!variantIndices.length) {
      renderAiIpCandidates();
      return;
    }
    let prompts;
    try {
      prompts = variantIndices.map((index) => buildAiIpPrompt(AI_IP_VARIANTS[index], refine));
    } catch (error) {
      toast(error.message || '描述过长，请精简后再生成');
      return;
    }

    ipAiState.busy = true;
    ipAiState.selected = new Set();
    ipAiState.focused = -1;
    if (!fillMissing) ipAiState.candidates = [];
    const token = ++ipAiState.token;
    state.generatingIp = true;
    els.ipLoading.hidden = false;
    els.generateIpBtn.disabled = true;
    if (els.ipAiCandidates) els.ipAiCandidates.hidden = true;
    if (els.ipOptimizeForm) els.ipOptimizeForm.hidden = true;
    startAiIpLoadingLines();
    updateStepUi();
    updateSelectionSummary();

    const refs = [
      ...(state.ipReference ? [state.ipReference.dataUrl] : []),
      ...(reference ? [reference] : []),
    ].slice(0, 3);
    const results = await Promise.allSettled(prompts.map((prompt) => requestAiIpImage(prompt, refs)));
    if (token !== ipAiState.token) return;

    const fulfilled = results
      .map((result, index) => result.status === 'fulfilled'
        ? { ...result.value, variantIndex: variantIndices[index] }
        : null)
      .filter(Boolean);
    ipAiState.candidates = [...existing, ...fulfilled]
      .sort((a, b) => (a.variantIndex ?? 0) - (b.variantIndex ?? 0))
      .slice(0, 3);
    ipAiState.busy = false;
    state.generatingIp = false;
    clearInterval(state.ipLoadingTimer);
    els.ipLoading.hidden = true;
    updateSelectionSummary();

    if (!ipAiState.candidates.length) {
      const firstError = results.find((result) => result.status === 'rejected');
      const message = firstError && firstError.reason && firstError.reason.message ? firstError.reason.message : '没有拿到图片';
      toast(`AI 生图失败：${message}`);
      updateStepUi();
      return;
    }

    renderAiIpCandidates();
    updateStepUi();
    const missing = 3 - ipAiState.candidates.length;
    toast(missing
      ? `目前已有 ${ipAiState.candidates.length} 个方案，系统正在自动补齐缺少的 ${missing} 个`
      : '3 个形象方案已齐，点击任一方案直接使用，或一键保留 3 个');
    if (missing && !autoFill) {
      // 少图通常是单次生图超时；自动补一次，不再要求用户手动点“补生成”。
      window.setTimeout(() => {
        if (!ipAiState.busy && ipAiState.candidates.length < 3) {
          generateAiIpCandidates({ fillMissing: true, autoFill: true });
        }
      }, 280);
    }
    if (els.ipAiCandidates) els.ipAiCandidates.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function fetchImageDataUrl(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`图片读取失败（HTTP ${res.status}）`);
    const blob = await res.blob();
    return blobToDataUrl(blob);
  }

  async function ensureTransparentSticker(dataUrl) {
    const image = await loadImage(dataUrl);
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const { width, height } = canvas;
    const pixels = ctx.getImageData(0, 0, width, height);
    const data = pixels.data;
    const total = width * height;
    const cornerIndices = [0, width - 1, (height - 1) * width, total - 1];
    const cornerColors = cornerIndices.map((index) => {
      const offset = index * 4;
      return data[offset + 3] === 0
        ? [255, 255, 255]
        : [data[offset], data[offset + 1], data[offset + 2]];
    });
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isEdgeBackground = (index) => {
      const offset = index * 4;
      if (data[offset + 3] === 0) return true;
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      const lightNeutral = Math.min(r, g, b) > 188 && Math.max(r, g, b) - Math.min(r, g, b) < 44;
      if (lightNeutral) return true;
      return cornerColors.some(([cr, cg, cb]) => {
        const dr = r - cr;
        const dg = g - cg;
        const db = b - cb;
        return dr * dr + dg * dg + db * db < 62 * 62;
      });
    };
    const enqueue = (index) => {
      if (index < 0 || index >= total || visited[index] || !isEdgeBackground(index)) return;
      visited[index] = 1;
      queue[tail++] = index;
    };

    for (let x = 0; x < width; x += 1) {
      enqueue(x);
      enqueue((height - 1) * width + x);
    }
    for (let y = 0; y < height; y += 1) {
      enqueue(y * width);
      enqueue(y * width + width - 1);
    }
    while (head < tail) {
      const index = queue[head++];
      data[index * 4 + 3] = 0;
      const x = index % width;
      if (x > 0) enqueue(index - 1);
      if (x < width - 1) enqueue(index + 1);
      if (index >= width) enqueue(index - width);
      if (index < total - width) enqueue(index + width);
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/png');
  }

  async function addExactCaption(dataUrl, caption) {
    if (!caption) return dataUrl;
    const image = await loadImage(dataUrl);
    await document.fonts.ready;
    await document.fonts.load('400 84px "ZCOOL KuaiLe"').catch(() => {});
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const scale = Math.min(canvas.width, canvas.height) / 1024;
    let fontSize = 78 * scale;
    const maxBubbleWidth = canvas.width * 0.46;
    ctx.font = `400 ${fontSize}px "ZCOOL KuaiLe", "PingFang SC", sans-serif`;
    const availableTextWidth = maxBubbleWidth - 64 * scale;
    const measured = ctx.measureText(caption).width;
    if (measured > availableTextWidth) fontSize *= availableTextWidth / measured;
    ctx.font = `400 ${fontSize}px "ZCOOL KuaiLe", "PingFang SC", sans-serif`;
    const textWidth = ctx.measureText(caption).width;
    const bubbleWidth = Math.min(maxBubbleWidth, Math.max(230 * scale, textWidth + 64 * scale));
    const bubbleHeight = fontSize * 1.55 + 30 * scale;
    const x = canvas.width - bubbleWidth - 44 * scale;
    const y = 44 * scale;
    const lineWidth = Math.max(2, 6 * scale);

    ctx.save();
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = '#1e1b16';
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + bubbleWidth * 0.23, y + bubbleHeight - lineWidth / 2);
    ctx.lineTo(x + bubbleWidth * 0.16, y + bubbleHeight + 34 * scale);
    ctx.lineTo(x + bubbleWidth * 0.39, y + bubbleHeight - lineWidth / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    roundedRect(ctx, x, y, bubbleWidth, bubbleHeight, 28 * scale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e1b16';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 ${fontSize}px "ZCOOL KuaiLe", "PingFang SC", sans-serif`;
    ctx.fillText(caption, x + bubbleWidth / 2, y + bubbleHeight / 2 + 3 * scale);
    ctx.restore();
    return canvas.toDataURL('image/png');
  }

  async function processGeneratedStaticImage(sourceUrl, caption, transparent, originalFormat) {
    if (!caption && !transparent) {
      return { url: sourceUrl, format: originalFormat, size: '' };
    }
    let dataUrl = await fetchImageDataUrl(sourceUrl);
    if (transparent) dataUrl = await ensureTransparentSticker(dataUrl);
    if (caption) dataUrl = await addExactCaption(dataUrl, caption);
    const image = await loadImage(dataUrl);
    return {
      url: dataUrl,
      format: 'png',
      size: `${image.naturalWidth}x${image.naturalHeight}`,
    };
  }

  function makeAiCharacter(ip, image, style) {
    const moods = ['开心', '难过', '生气', '害羞', '得意', '摸鱼', '懵圈', '惊讶'];
    const palette = ip.palette && ip.palette.length ? ip.palette : ['#f9e5a6', '#f5c6cf', '#c6dcf1'];
    return {
      id: 'ai',
      no: 'AI',
      name: ip.name,
      latin: 'AI',
      title: `${ip.name} · AI 原创`,
      subtitle: 'AI 原创 IP',
      tagline: ip.tagline,
      description: ip.custom || '按你的描述生成的原创 AI 角色。',
      note: 'AI · 原创',
      color: 'pink',
      theme: palette[0],
      cover: image,
      avatar: image,
      tags: ip.tags,
      count: 8,
      isNew: true,
      stickers: moods.map((mood, index) => ({
        id: `pose-${index + 1}`,
        label: mood,
        moods: [mood],
        src: image,
      })),
      defaults: moods.reduce((out, mood) => {
        out[mood] = mood;
        return out;
      }, {}),
    };
  }

  async function buildAiIpFromCandidate(candidate, selectionIndex, selectionTotal) {
    if (els.ipLoading) {
      els.ipLoading.hidden = false;
      els.ipLoadingText.textContent = `正在本地去背 ${selectionIndex + 1} / ${selectionTotal}，保留角色内部颜色…`;
    }
    let dataUrl;
    try {
      dataUrl = await ensureTransparentSticker(candidate.url);
    } finally {
      if (els.ipLoading) els.ipLoading.hidden = true;
    }

    const style = primaryStyle() || { name: '手绘', en: 'HAND', palette: ['#f9e5a6', '#f5c6cf', '#c6dcf1'] };
    const entity = entityById(state.entity);
    const desc = state.customDesc.trim();
    const baseName = defaultAiIpName();
    const suffix = selectionTotal > 1 ? `·${String.fromCharCode(65 + selectionIndex)}` : '';
    const name = Array.from(`${baseName}${suffix}`).slice(0, 12).join('');
    const tags = [
      themeName(),
      style.name,
      ...selectedPersonalities().map((item) => item.name).slice(0, 2),
      entity ? entity.name : '',
    ].filter(Boolean).slice(0, 4);
    const ip = {
      base: 'ai',
      poseId: 'pose-1',
      name,
      aiImage: dataUrl,
      image: dataUrl,
      visual: 'hand',
      styleName: style.name,
      styleId: style.id || '',
      styleEn: style.en || 'AI',
      palette: style.palette || ['#f9e5a6', '#f5c6cf', '#c6dcf1'],
      topicName: themeName(),
      topicId: state.theme,
      entityName: entity ? entity.name : '',
      entityEn: entity ? entity.en : '',
      entityId: entity ? entity.id : '',
      tags,
      tagline: desc || '一个按你的描述重新生成的原创 IP。',
      custom: desc,
      badge: `AI · ${style.en || 'ORIGINAL'}`,
      createdAt: Date.now() + selectionIndex,
      id: `ip-ai-${Date.now().toString(36)}-${(idCounter += 1)}`,
    };
    ip.aiCharacter = makeAiCharacter(ip, dataUrl, style);
    return ip;
  }

  async function confirmAiIpCandidate() {
    const selected = selectedCandidateIndices();
    if (!selected.length || isBusy()) return;
    const candidates = selected.map((index) => ipAiState.candidates[index]);
    ipAiState.busy = true;
    updateSelectionSummary();
    try {
      // Only the one the user just chose is kept and saved.
      const ips = [await buildAiIpFromCandidate(candidates[0], 0, 1)];
      state.ipVariants = ips;
      state.ip = ips[0];
      state.mode = null;
      state.result = null;
      state.packName = `${ips[0].name}的日常`;
      state.combos = [];
      state.comboEmotion = '';
      state.comboAction = '';
      state.comboCaption = '';
      comboAutoQueue.length = 0;
      if (els.packName) els.packName.value = state.packName;
      if (els.packCaptions) els.packCaptions.value = '';
      const saved = await saveIpProject(ips[0]);
      const savedCount = saved ? 1 : 0;
      els.ipAiCandidates.hidden = true;
      els.ipResult.hidden = false;
      if (els.aiIpName) els.aiIpName.value = ips[0].name;
      renderIp();
      resetVideoPanel();
      resetImagePanel();
      renderComboChips();
      syncComboState();
      syncUi();
      toast(savedCount
        ? `已保存「${ips[0].name}」到我的创作`
        : 'IP 已生成，但还没有保存成功');
    } catch (error) {
      toast(`采用失败：${error.message || '再试一次'}`);
    } finally {
      ipAiState.busy = false;
      if (els.ipAiCandidates && !els.ipAiCandidates.hidden) {
        renderAiIpCandidates();
      }
      updateSelectionSummary();
      updateStepUi();
    }
  }

  async function handleGenerateIp() {
    if (isBusy()) return;
    if (!readyForIp()) {
      const missing = [];
      if (!hasTheme()) missing.push('主题');
      if (totalStyles() === 0) missing.push('风格');
      if (state.personalities.size === 0) missing.push('性格');
      toast(`还差：${missing.join(' / ')}`);
      return;
    }
    if (!state.customDesc.trim() && !state.entity) {
      toast('先选一个类型，或者写一句你想要的形象');
      return;
    }
    if (!imageState.config || !imageState.config.enabled) {
      toast('AI 生图服务没连上，先用本地演示形象');
      generateLocalIp(false);
      return;
    }
    await generateAiIpCandidates();
  }

  async function handleRegenerateIp() {
    if (isBusy()) return;
    if (state.ip && state.ip.base === 'ai') {
      if (!imageState.config || !imageState.config.enabled) {
        toast('AI 生图服务没连上');
        return;
      }
      if (els.ipAiCandidates) els.ipAiCandidates.hidden = false;
      await generateAiIpCandidates();
      return;
    }
    generateLocalIp(true);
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
    els.generateIpBtn.disabled = !readyForIp() || isBusy();
    els.randomDesc.disabled = isBusy();
    els.customDesc.readOnly = isBusy();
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
    els.ipState.textContent = state.generatingIp ? '正在生成…' : state.ip ? `${(state.ipVariants || []).length || 1} 个形象已保留` : ipAiState.candidates.length ? `${ipAiState.candidates.length} 个方案待选` : '待生成';
    els.modeState.textContent = !state.ip ? '先生成 IP' : state.mode ? (state.mode === 'static' ? '静态表情包' : '动态表情包') : '选一个';
    els.packState.textContent = !state.mode ? '先选类型' : state.generatingPack ? '正在生成…' : state.result ? '整套已生成' : state.combos.length ? `已选 ${state.combos.length} 组` : '待添加组合';

    const completed = Object.values(checks).filter(Boolean).length;
    els.progressCount.textContent = String(completed);
    els.progressCount.classList.toggle('is-full', completed === 6);

    if (els.ipNext) els.ipNext.hidden = !state.ip;
    if (els.modeNext) els.modeNext.hidden = !state.mode;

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
    const count = state.combos.length || Number(state.count) || 3;
    els.generatePackBtn.disabled = !ip || !mode || !activeCombo() || state.generatingPack;

    if (!ip) {
      els.packMeta.textContent = '先完成 IP 形象和形式选择。';
    } else if (!mode) {
      els.packMeta.textContent = '先选择静态或动态。';
    } else {
      els.packMeta.textContent = `${mode === 'static' ? '静态表情包' : '动态表情包'} · ${state.combos.length} 组组合 / 生成 ${count} 枚 · ${state.outputSize}px`;
    }

    const result = state.result;
    els.packStale.hidden = !result || !result.stale;
    els.downloadPackBtn.disabled = !result;
    els.regeneratePackBtn.disabled = !result || state.generatingPack;
    els.savePackBtn.disabled = !result || result.saved || result.saving;
    els.savePackLabel.textContent = result && result.saving ? '保存中…' : result && result.saved ? '已存进我的创作' : '存进我的创作';
    els.downloadPackLabel.textContent = result && result.mode === 'dynamic' ? '下载动态演示' : '下载整套预览图';
  }

  function discardStaleAiDescription() {
    if (!state.descAiKey || state.descAiKey === descriptionSelectionKey()) return;
    // AI 描述内嵌了生成时的参数；参数变化后不能与新参数混用。
    setIpDescription('', false);
  }

  function syncUi() {
    discardStaleAiDescription();
    syncChoiceClasses();
    updateSelectionSummary();
    updateModeUi();
    updateStepUi();
    updateCover();
    updatePackUi();
    renderComboSelection();
    if (state.result) {
      els.packResult.hidden = false;
      els.packStale.hidden = !state.result.stale;
    } else {
      els.packResult.hidden = true;
    }
    renderVideoUi();
    renderImageUi();
  }

  /* ---------------- combo builder ---------------- */

  function comboOptions(kind) {
    const custom = {
      emotion: state.customComboEmotions,
      action: state.customComboActions,
      caption: state.customComboCaptions,
    }[kind] || [];
    return [...COMBO_OPTIONS[kind], ...custom];
  }

  function ensureComboPackName() {
    if (!state.packName && state.ip) state.packName = `${state.ip.name}的日常`;
    if (els.packName && state.packName) els.packName.value = state.packName;
  }

  function activeCombo() {
    const emotion = state.comboEmotion.trim();
    const action = state.comboAction.trim();
    const caption = state.comboCaption.trim();
    // 正在编辑的组合优先；未开始新选择时，使用最近添加的组合。
    if (emotion || action || caption) {
      return emotion && action ? { emotion, action, caption } : null;
    }
    const latest = state.combos[state.combos.length - 1];
    return latest ? { emotion: latest.emotion, action: latest.action, caption: latest.caption || '' } : null;
  }

  function comboKey(combo) {
    return combo ? [combo.emotion, combo.action, combo.caption || ''].join(' / ') : '';
  }

  function comboSummary(combo) {
    if (!combo) return '先选择表情和动作';
    return `${combo.emotion} + ${combo.action}${combo.caption ? ` + ${combo.caption}` : ' + 无文案'}`;
  }

  function requireActiveCombo() {
    const combo = activeCombo();
    if (combo) return combo;
    toast('先选一个表情和一个动作，再生成');
    if (els.comboBuilder) els.comboBuilder.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return null;
  }

  function rebuildUsedComboTags() {
    const used = { emotion: new Set(), action: new Set(), caption: new Set() };
    state.combos.forEach((combo) => {
      used.emotion.add(combo.emotion);
      used.action.add(combo.action);
      if (combo.caption) used.caption.add(combo.caption);
    });
    state.usedComboTags = used;
  }

  function renderComboChips() {
    rebuildUsedComboTags();
    const selected = {
      emotion: state.comboEmotion,
      action: state.comboAction,
      caption: state.comboCaption,
    };
    const boxes = {
      emotion: els.comboEmotionChips,
      action: els.comboActionChips,
      caption: els.comboCaptionChips,
    };
    Object.keys(boxes).forEach((kind) => {
      const box = boxes[kind];
      if (!box) return;
      box.innerHTML = comboOptions(kind)
        .map((value, index) => {
          const isSelected = selected[kind] === value;
          const isUsed = state.usedComboTags[kind] && state.usedComboTags[kind].has(value);
          const locked = isSelected || isUsed;
          return `<button class="combo-chip${isSelected ? ' is-selected' : ''}${isUsed && !isSelected ? ' is-used' : ''}" type="button" data-combo-kind="${kind}" data-combo-value="${escapeHtml(value)}" style="--chip-i:${index}"${locked ? ' disabled aria-disabled="true"' : ''} title="${isUsed && !isSelected ? '已添加过组合' : isSelected ? '当前已选，可换选或重选' : '点击选择'}">
            <span>${escapeHtml(value)}</span>
          </button>`;
        })
        .join('');
    });
  }

  function latestComboRecord(combo) {
    const records = state.mode === 'dynamic' ? videoState.items : imageState.items;
    const key = comboKey(combo);
    const activeIpId = state.ip ? state.ip.id : '';
    for (let index = records.length - 1; index >= 0; index -= 1) {
      const record = records[index];
      const matchesIp = record.ipId ? record.ipId === activeIpId : (state.ipVariants || []).length <= 1;
      if (matchesIp && comboKey(record.combo) === key) return record;
    }
    return null;
  }

  function comboGenerationState(combo) {
    const key = comboKey(combo);
    if (state.mode === 'dynamic') {
      const pending = comboKey(videoState.pendingCombo) === key;
      return {
        busy: pending && videoBusy(),
        queued: comboAutoQueue.some((entry) => entry.combo === combo),
        error: pending && videoState.status === 'error' ? videoState.error : '',
      };
    }
    const pending = imageState.comboKey === key;
    return {
      busy: pending && imageBusy(),
      queued: comboAutoQueue.some((entry) => entry.combo === combo),
      error: pending && imageState.status === 'error' ? imageState.error : '',
    };
  }

  function comboCardBody(combo, index) {
    const key = comboKey(combo);
    const record = latestComboRecord(combo);
    const generation = comboGenerationState(combo);
    const otherBusy = videoBusy() || imageBusy() || state.generatingPack;
    const disabled = otherBusy ? ' disabled aria-disabled="true"' : '';
    const regenerateLabel = record ? '重新生成' : generation.error ? '重试生成' : '';

    if (generation.queued) {
      return `
        <div class="combo-item-working is-queued" role="status">
          <span class="combo-item-generate-spark" aria-hidden="true">✷</span>
          <strong>已加入自动生成</strong>
          <p>等待上一组完成，无需再点击</p>
          <small>轮到这组时会自动显示生成进度</small>
        </div>`;
    }

    if (generation.busy) {
      return `
        <div class="combo-item-working" role="status">
          <span class="combo-item-generate-spark" aria-hidden="true">✷</span>
          <strong>正在生成${state.mode === 'dynamic' ? '高清短片' : '高清图片'}</strong>
          <p data-inline-progress="${escapeHtml(key)}">正在准备请求…</p>
          <div class="combo-item-progress" aria-hidden="true"><span data-inline-bar="${escapeHtml(key)}"></span></div>
          <small>不用往下翻，完成后会在这里显示</small>
        </div>`;
    }

    if (record) {
      const isVideo = state.mode === 'dynamic';
      const meta = isVideo
        ? `${record.duration} 秒 · ${escapeHtml(record.resolution)} · MP4 原版`
        : `${escapeHtml(record.size)} · ${escapeHtml(record.format.toUpperCase())} · 原版`;
      return `
        <div class="combo-item-preview${isVideo ? ' is-video' : ''}">
          ${isVideo
            ? `<video src="${escapeHtml(record.url)}"${record.poster ? ` poster="${escapeHtml(record.poster)}"` : ''} controls playsinline preload="metadata" aria-label="${escapeHtml(comboSummary(combo))}"></video>`
            : `<img src="${escapeHtml(record.url)}" alt="${escapeHtml(comboSummary(combo))}" loading="lazy">`}
        </div>
        <div class="combo-item-result-meta"><span>✓ 已完成</span><small>${meta}</small></div>
        <div class="combo-item-actions">
          <button class="is-download" type="button" data-combo-download="${record.uid}">原版下载</button>
          <button type="button" data-generate-combo="${index}"${disabled}>${regenerateLabel}</button>
        </div>`;
    }

    if (generation.error) {
      return `
        <div class="combo-item-error" role="alert">
          <strong>这次没生成成功</strong>
          <p>${escapeHtml(generation.error)}</p>
        </div>
        <div class="combo-item-actions">
          <button class="is-generate" type="button" data-generate-combo="${index}"${disabled}>${regenerateLabel}</button>
        </div>`;
    }

    const settings = state.mode === 'dynamic'
      ? `FAL · ${els.aiVideoDuration.value || 2} 秒 · ${els.aiVideoResolution.value || '768P'}`
      : `FLUX.2 Pro · auto · ${els.aiImageBackground.value === 'transparent' ? '高清 PNG' : '高清 JPEG'}`;
    return `
      <button class="combo-item-generate" type="button" data-generate-combo="${index}"${disabled} aria-label="生成第 ${index + 1} 个组合：${escapeHtml(comboSummary(combo))}">
        <span class="combo-item-generate-spark" aria-hidden="true">✷</span>
        <strong>${state.mode === 'dynamic' ? '生成高清短片' : '生成高清图片'}</strong>
        <small>${escapeHtml(settings)}</small>
        <em>在这里生成 · 不用往下滑</em>
      </button>`;
  }

  function updateComboProgress(percent, text, key) {
    if (!els.comboList || !key) return;
    $$('[data-inline-progress]', els.comboList).forEach((element) => {
      if (element.dataset.inlineProgress === key) element.textContent = text;
    });
    $$('[data-inline-bar]', els.comboList).forEach((element) => {
      if (element.dataset.inlineBar === key) element.style.width = `${Math.max(2, Math.min(96, percent))}%`;
    });
  }

  function renderComboSelection() {
    if (els.comboActiveIp) {
      const count = (state.ipVariants || []).length;
      els.comboActiveIp.textContent = state.ip
        ? `当前主角：${state.ip.name}${count > 1 ? ` · 共 ${count} 个形象，可在上方点击缩略图切换` : ''}`
        : '';
    }
    const slots = {
      emotion: [els.comboEmotionSlot, state.comboEmotion, '表情 · 必选未选'],
      action: [els.comboActionSlot, state.comboAction, '动作 · 必选未选'],
      caption: [els.comboCaptionSlot, state.comboCaption, '文案 · 不选也行'],
    };
    Object.values(slots).forEach(([slot, value, placeholder]) => {
      if (!slot) return;
      slot.textContent = value || placeholder;
      slot.classList.toggle('is-filled', Boolean(value));
    });

    if (els.addComboBtn) {
      els.addComboBtn.disabled = !state.comboEmotion || !state.comboAction || state.combos.length >= COMBO_MAX;
    }
    if (els.comboCount) {
      els.comboCount.textContent = state.combos.length ? `${state.combos.length} 组` : '尚未添加';
    }
    if (els.comboEmpty) {
      els.comboEmpty.hidden = state.combos.length > 0;
    }
    if (els.comboStaticAiSettings) els.comboStaticAiSettings.hidden = state.mode !== 'static';
    if (els.comboDynamicAiSettings) els.comboDynamicAiSettings.hidden = state.mode !== 'dynamic';
    if (els.comboDirectNote) {
      els.comboDirectNote.textContent = state.mode === 'dynamic'
        ? '每张卡片独立调用 FAL，默认 2 秒 / 768P；预览与下载均为 MP4 原版，按生成时长计费。'
        : '每张卡片独立调用 fal FLUX.2 Pro Edit，输出高清 PNG；预览与下载均使用原始图片，生成会消耗 fal 额度。';
    }
    if (els.comboList) {
      els.comboList.innerHTML = state.combos
        .map(
          (combo, index) => `
          <article class="combo-item" data-combo-card="${index}" style="--combo-i:${index}">
            <div class="combo-item-head">
              <span class="combo-item-no">${String(index + 1).padStart(2, '0')}</span>
              <div class="combo-item-chips">
                <span class="combo-item-chip combo-item-chip--emotion">${escapeHtml(combo.emotion)}</span>
                <span class="combo-item-plus" aria-hidden="true">+</span>
                <span class="combo-item-chip combo-item-chip--action">${escapeHtml(combo.action)}</span>
                ${combo.caption ? `<span class="combo-item-plus" aria-hidden="true">+</span><span class="combo-item-chip combo-item-chip--caption">${escapeHtml(combo.caption)}</span>` : ''}
              </div>
              <button class="combo-item-remove" type="button" data-remove-combo="${index}" aria-label="删除第 ${index + 1} 个组合">×</button>
            </div>
            ${comboCardBody(combo, index)}
          </article>`
        )
        .join('');
    }
    ['emotion', 'action', 'caption'].forEach((kind) => {
      const key = kind === 'emotion' ? 'comboEmotion' : kind === 'action' ? 'comboAction' : 'comboCaption';
      const locked = Boolean(state[key]);
      const panel = els.comboBuilder && els.comboBuilder.querySelector(`[data-combo-add="${kind}"]`)?.closest('.combo-panel');
      if (panel) panel.classList.toggle('is-locked', locked);
      const add = els.comboBuilder && els.comboBuilder.querySelector(`[data-combo-add="${kind}"]`);
      if (add) add.disabled = false;
      const form = els.comboBuilder && els.comboBuilder.querySelector(`[data-combo-custom="${kind}"]`);
      if (form) {
        form.querySelectorAll('input, button').forEach((control) => { control.disabled = false; });
      }
      let clear = panel && panel.querySelector('[data-combo-clear]');
      if (panel && !clear) {
        clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'combo-clear';
        clear.dataset.comboClear = kind;
        clear.textContent = '重选';
        clear.setAttribute('aria-label', `取消${kind === 'emotion' ? '表情' : kind === 'action' ? '动作' : '文案'}选择`);
        panel.appendChild(clear);
      }
      if (clear) clear.hidden = !locked;
    });
    if (els.comboNext) els.comboNext.disabled = !state.mode || state.combos.length === 0 || state.generatingPack;
    if (els.comboPackName && document.activeElement !== els.comboPackName) {
      els.comboPackName.value = state.packName || '';
    }
    if (els.comboOutputSize) els.comboOutputSize.value = String(state.outputSize || 1024);
    const binding = comboSummary(activeCombo());
    if (els.aiImageCombo) els.aiImageCombo.textContent = binding;
    if (els.aiVideoCombo) els.aiVideoCombo.textContent = binding;
  }

  function syncComboState() {
    state.captions = state.combos.map((combo) => combo.caption || combo.emotion).join('\n');
    state.count = Math.max(1, state.combos.length);
    ensureComboPackName();
    if (els.packCaptions) els.packCaptions.value = state.captions;
    if (els.packName) els.packName.value = state.packName;
    if (els.outputSize) els.outputSize.value = String(state.outputSize);
    updateCover();
    updatePackUi();
    renderComboChips();
    renderComboSelection();
    updateStepUi();
    markPackStale();
    renderVideoUi();
    renderImageUi();
  }

  function processComboQueue() {
    if (videoBusy() || imageBusy() || state.generatingPack) return;
    while (comboAutoQueue.length) {
      const next = comboAutoQueue.shift();
      if (!next || next.mode !== state.mode || !state.combos.includes(next.combo)) continue;
      if (next.mode === 'dynamic') generateVideo(next.combo);
      else generateImage(next.combo);
      return;
    }
  }

  function queueComboGeneration(combo) {
    if (!combo || !state.mode || latestComboRecord(combo)) return;
    if (comboAutoQueue.some((entry) => entry.combo === combo && entry.mode === state.mode)) return;
    const pendingKey = state.mode === 'dynamic' ? comboKey(videoState.pendingCombo) : imageState.comboKey;
    if (pendingKey === comboKey(combo) && (videoBusy() || imageBusy())) return;
    comboAutoQueue.push({ combo, mode: state.mode });
    renderComboSelection();
    processComboQueue();
  }

  function queueCombosForCurrentMode() {
    state.combos.forEach((combo) => queueComboGeneration(combo));
    processComboQueue();
  }

  function addCombo(silent = false) {
    if (!state.comboEmotion || !state.comboAction) {
      if (!silent) toast('先选一个表情和一个动作');
      return false;
    }
    const duplicate = state.combos.some(
      (combo) => combo.emotion === state.comboEmotion && combo.action === state.comboAction && combo.caption === state.comboCaption
    );
    if (duplicate) {
      if (!silent) toast('这个组合已经添加过了');
      return true;
    }
    if (state.combos.length >= COMBO_MAX) {
      if (!silent) toast(`最多添加 ${COMBO_MAX} 个组合`);
      return false;
    }
    const combo = {
      emotion: state.comboEmotion,
      action: state.comboAction,
      caption: state.comboCaption,
    };
    state.combos.push(combo);
    // 添加后清空编辑槽，下一组可以重新选择；activeCombo 会回退到刚添加的组合。
    state.comboEmotion = '';
    state.comboAction = '';
    state.comboCaption = '';
    renderComboChips();
    syncComboState();
    if (!silent) queueComboGeneration(combo);
    return true;
  }

  function removeCombo(index) {
    if (index < 0 || index >= state.combos.length) return;
    state.combos.splice(index, 1);
    syncComboState();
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

  function buildCaptions(combos = state.combos) {
    if (combos.length) {
      return combos.map((combo) => Array.from(combo.caption || '').slice(0, 20).join(''));
    }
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

  const COMBO_MOOD_ALIASES = {
    开心: ['开心'],
    难过: ['委屈'],
    得意: ['开心', '无语'],
    害羞: ['开心', '委屈'],
    撒娇: ['开心', '委屈'],
    无奈: ['无语', '摸鱼'],
    兴奋: ['开心'],
    疲惫: ['摸鱼', '委屈'],
    思考: ['懵圈', '无语'],
    惊讶: ['懵圈'],
    紧张: ['懵圈', '生气'],
    崩溃: ['委屈', '生气'],
    感动: ['委屈', '开心'],
    心动: ['开心'],
    期待: ['开心'],
  };

  function comboSticker(combo, char, index) {
    const fallback = char.stickers[index % char.stickers.length];
    if (!combo) return fallback;
    const moods = [combo.emotion, ...(COMBO_MOOD_ALIASES[combo.emotion] || [])];
    for (const mood of moods) {
      const byMood = char.stickers.find((sticker) => sticker.moods.includes(mood));
      if (byMood) return byMood;
    }
    const byLabel = char.stickers.find(
      (sticker) => sticker.label.includes(combo.emotion) || combo.emotion.includes(sticker.label)
    );
    return byLabel || fallback;
  }

  async function generatePack(comboIndex = null) {
    if (state.generatingPack || state.generatingIp) return;
    if (!state.ip || !state.mode) {
      toast('先完成 IP 形象和形式选择');
      return;
    }
    if (comboIndex === null && state.comboEmotion && state.comboAction && !addCombo(true)) return;
    const sourceCombos = Number.isInteger(comboIndex) && state.combos[comboIndex]
      ? [state.combos[comboIndex]]
      : state.combos;
    if (!sourceCombos.length) {
      toast('先添加至少一个表情组合');
      return;
    }
    if (state.mode === 'dynamic' && !recorderMime()) {
      toast('当前浏览器不支持视频录制，请换 Chrome 或 Edge 再试');
      return;
    }
    const captions = buildCaptions(sourceCombos);
    if (!captions.length) {
      toast('先添加至少一个表情组合');
      return;
    }
    const name = state.packName.trim() || `${state.ip.name}的日常`;
    if (!state.packName.trim()) {
      state.packName = name;
      els.packName.value = name;
    }

    state.generatingPack = true;
    updateStepUi();
    renderComboSelection();
    // 旧结果先保留，等新结果全部成功后再替换，失败也不会丢掉之前的内容。
    els.packLoading.hidden = false;
    els.generatePackBtn.disabled = true;
    startPackLoadingLines();

    try {
      await document.fonts.ready;
      await document.fonts.load('400 84px "ZCOOL KuaiLe"').catch(() => {});
      const char = charById(state.ip.base);
      const items = [];
      const videoSize = Math.min(512, Math.max(240, Number(state.outputSize) || 1024));
      for (let i = 0; i < captions.length; i += 1) {
        const combo = sourceCombos[i];
        els.packLoadingText.textContent = state.mode === 'dynamic'
          ? `正在录制第 ${i + 1} / ${captions.length} 枚动效…`
          : `正在画第 ${i + 1} / ${captions.length} 枚…`;
        const sticker = comboSticker(combo, char, i);
        const canvas = await composeSticker(state.ip, sticker, captions[i], combo);
        const item = {
          id: `item-${i}`,
          label: combo ? (combo.caption || `${combo.emotion} · ${combo.action}`) : captions[i],
          canvas,
          // 预览保留 1024px 原画布；下载时才按所选尺寸缩放，避免卡片放大后发糊。
          thumb: canvas.toDataURL('image/png'),
          videoBlob: null,
          videoUrl: '',
        };
        if (state.mode === 'dynamic') {
          const blob = await withTimeout(
            recordComboVideo(canvas, combo, videoSize),
            22000,
            '单个动效录制超时'
          );
          item.videoBlob = blob;
          item.videoUrl = URL.createObjectURL(blob);
        }
        items.push(item);
        await delay(55);
      }

      els.packLoadingText.textContent = '正在排版整套封面…';
      const coverCanvas = await makePackCover(name, items.length);
      const coverDataUrl = scaledCanvas(coverCanvas, 480).toDataURL('image/png');
      const sheetCanvas = makePackSheet(name, items);
      const sheetBlob = await canvasToBlob(sheetCanvas);

      if (state.result && state.result.items) {
        state.result.items.forEach((item) => {
          if (item.videoUrl) URL.revokeObjectURL(item.videoUrl);
        });
      }
      state.result = {
        id: `pack-${Date.now().toString(36)}-${(idCounter += 1)}`,
        name,
        ipName: state.ip.name,
        mode: state.mode,
        outputSize: Number(state.outputSize) || 1024,
        items,
        coverDataUrl,
        sheetBlob,
        sheetCanvas,
        createdAt: Date.now(),
        saved: false,
        stale: false,
        sourceComboIndex: Number.isInteger(comboIndex) ? comboIndex : null,
      };
      els.packResultGrid.innerHTML = '';
      renderPackResult();
      els.packLoading.hidden = true;
      state.generatingPack = false;
      clearInterval(state.packLoadingTimer);
      syncUi();
      await savePack();
      toast(Number.isInteger(comboIndex)
        ? `第 ${comboIndex + 1} 个组合已生成，并收进当前 IP`
        : `整套表情已生成，共 ${items.length} 枚，并收进当前 IP`);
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
            ${result.mode === 'dynamic' && item.videoUrl
              ? `<video src="${item.videoUrl}" autoplay loop muted playsinline poster="${item.thumb}" aria-label="${escapeHtml(item.label)}動效"></video>`
              : `<img src="${item.thumb}" alt="${escapeHtml(item.label)}" loading="lazy">`}
          </div>
          <div class="result-label">
            <span>${escapeHtml(item.label)}${result.mode === 'dynamic' ? ' · 动效' : ''}</span>
            <button class="item-download" type="button" data-download-item="${item.id}" title="${result.mode === 'dynamic' ? '下载这一枚动效 WebM' : `下载这一枚 ${result.outputSize}px PNG`}" aria-label="下载${escapeHtml(item.label)}">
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

  function drawActionTag(ctx, action) {
    if (!action) return;
    ctx.save();
    ctx.font = '400 26px "ZCOOL KuaiLe", "PingFang SC", sans-serif';
    const text = `动作 · ${action}`;
    const w = Math.min(300, ctx.measureText(text).width + 34);
    roundedRect(ctx, 64, 58, w, 46, 14);
    ctx.fillStyle = 'rgba(255, 253, 247, 0.88)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(30, 27, 22, 0.55)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(30, 27, 22, 0.72)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 81, 82);
    ctx.restore();
  }

  function drawHeart(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.28);
    ctx.bezierCurveTo(-size * 0.7, -size * 0.18, -size * 0.55, -size * 0.7, 0, -size * 0.34);
    ctx.bezierCurveTo(size * 0.55, -size * 0.7, size * 0.7, -size * 0.18, 0, size * 0.28);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(30, 27, 22, 0.7)';
    ctx.stroke();
    ctx.restore();
  }

  function drawNote(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.22);
    ctx.beginPath();
    ctx.ellipse(0, size * 0.42, size * 0.26, size * 0.19, -0.28, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(30, 27, 22, 0.62)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.23, size * 0.42);
    ctx.lineTo(size * 0.23, -size * 0.34);
    ctx.quadraticCurveTo(size * 0.52, -size * 0.42, size * 0.64, -size * 0.18);
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  }

  function drawActionDecoration(ctx, action = '', alpha = 1) {
    if (!action) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (/跳|跃/.test(action)) {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(512, 900, 64 + i * 38, Math.PI * 0.18, Math.PI * 0.82);
        ctx.strokeStyle = `rgba(30, 27, 22, ${0.16 - i * 0.03})`;
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    }
    if (/跳|舞/.test(action)) {
      drawNote(ctx, 178, 370, 92, '#f5c6cf');
      drawNote(ctx, 842, 300, 74, '#c6dcf1');
    }
    if (/拥抱|比心|飞吻|心动/.test(action) || /吻/.test(action)) {
      drawHeart(ctx, 848, 360, 82, '#f4a9b9');
      drawHeart(ctx, 156, 470, 52, '#f7c7d0');
      drawHeart(ctx, 780, 550, 34, '#f8de8b');
    }
    if (/鼓掌|击掌|点赞|加油/.test(action)) {
      drawSparkle(ctx, 830, 356, 26, 0.8);
      drawSparkle(ctx, 170, 348, 18, 0.6);
      drawSparkle(ctx, 796, 520, 15, 0.5);
    }
    if (/摊手|摇头|无奈/.test(action)) {
      ctx.font = '400 76px "ZCOOL KuaiLe", "PingFang SC", sans-serif';
      ctx.fillStyle = 'rgba(30, 27, 22, 0.35)';
      ctx.textAlign = 'center';
      ctx.fillText('？', 842, 356);
      ctx.font = '400 46px "ZCOOL KuaiLe", sans-serif';
      ctx.fillText('…', 178, 420);
    }
    if (/转圈/.test(action)) {
      ctx.beginPath();
      ctx.arc(512, 470, 310, 0.2, Math.PI * 1.45);
      ctx.strokeStyle = 'rgba(30, 27, 22, 0.18)';
      ctx.lineWidth = 5;
      ctx.setLineDash([12, 15]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (/走路|狂奔/.test(action)) {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(120 + i * 18, 620 + i * 60);
        ctx.lineTo(60 + i * 18, 620 + i * 60);
        ctx.strokeStyle = `rgba(30, 27, 22, ${0.2 - i * 0.04})`;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
      ctx.font = '400 42px "ZCOOL KuaiLe", sans-serif';
      ctx.fillStyle = 'rgba(30, 27, 22, 0.28)';
      ctx.textAlign = 'center';
      ctx.fillText('哒哒哒', 810, 620);
    }
    if (/摆烂|蔫|睡/.test(action)) {
      ctx.font = '400 58px "ZCOOL KuaiLe", sans-serif';
      ctx.fillStyle = 'rgba(30, 27, 22, 0.34)';
      ctx.textAlign = 'center';
      ctx.fillText('z z z', 820, 330);
    }
    ctx.restore();
  }

  async function composeSticker(ip, sticker, caption, combo = null) {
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

    if (caption) {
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
    }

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

  function actionMotion(action, elapsed, duration) {
    const progress = elapsed / duration;
    const s = Math.sin(progress * Math.PI * 2);
    let x = 0;
    let y = 0;
    let rotate = 0;
    let scale = 1;
    if (/跳|跃/.test(action)) {
      y = -Math.abs(s) * 28;
      scale = 1 + Math.abs(s) * 0.018;
    } else if (/舞/.test(action)) {
      x = s * 16;
      rotate = s * 0.035;
      y = -Math.abs(s) * 10;
    } else if (/拥抱/.test(action)) {
      scale = 1 + Math.abs(s) * 0.035;
      rotate = s * 0.012;
    } else if (/比心|飞吻|心动|吻/.test(action)) {
      y = -Math.abs(s) * 12;
      scale = 1 + Math.abs(s) * 0.025;
    } else if (/挥手/.test(action)) {
      rotate = s * 0.045;
      x = s * 6;
    } else if (/鼓掌|击掌|点赞|加油/.test(action)) {
      scale = 1 + Math.abs(s) * 0.03;
      y = -Math.abs(s) * 8;
    } else if (/转圈/.test(action)) {
      rotate = s * 0.08;
      x = s * 10;
    } else if (/走路|狂奔/.test(action)) {
      x = s * 22;
      y = -Math.abs(s) * 8;
      rotate = s * 0.018;
    } else if (/摆烂|蔫|睡/.test(action)) {
      y = Math.abs(s) * 18;
      rotate = -s * 0.03;
      scale = 1 - Math.abs(s) * 0.018;
    } else if (/摇头|无奈/.test(action)) {
      rotate = s * 0.045;
    } else {
      y = -Math.abs(s) * 6;
      scale = 1 + Math.abs(s) * 0.012;
    }
    return { x, y, rotate, scale };
  }

  async function recordComboVideo(baseCanvas, combo, size) {
    const duration = 2.35;
    return recordCanvas((ctx, elapsed) => {
      drawDynamicBackground(ctx, size);
      const motion = actionMotion(combo ? combo.action : '', elapsed, duration);
      const unit = size / 1024;
      ctx.save();
      ctx.translate(size / 2 + motion.x * unit, size / 2 + motion.y * unit);
      ctx.rotate(motion.rotate);
      ctx.scale(motion.scale, motion.scale);
      ctx.drawImage(baseCanvas, -size / 2, -size / 2, size, size);
      ctx.restore();
    }, duration, size);
  }

  function drawDynamicBackground(ctx, size) {
    ctx.fillStyle = '#fbf8ef';
    ctx.fillRect(0, 0, size, size);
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
    if (state.result.mode === 'dynamic' && item.videoBlob) {
      downloadBlob(item.videoBlob, `${sanitizeName(state.result.name)}-${sanitizeName(item.label)}.webm`);
      toast('这一枚动效已开始下载');
      return;
    }
    const size = state.result.outputSize || 1024;
    const blob = await canvasToBlob(scaledCanvas(item.canvas, size));
    if (blob) {
      downloadBlob(blob, `${sanitizeName(state.result.name)}-${sanitizeName(item.label)}-${size}.png`);
      toast(
        state.result.mode === 'dynamic'
          ? '动效暂不可用，已下载静态帧'
          : '单枚表情已开始下载'
      );
    }
  }

  function generatedPackId(ip, mode) {
    return `pack-live-${ip.id}-${mode}`;
  }

  async function imageUrlToPackDataUrl(url) {
    const image = await loadImage(url);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 900 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL('image/webp', 0.94);
    const dataUrl = webp.startsWith('data:image/webp')
      ? webp
      : canvas.toDataURL('image/png');
    return dataUrl;
  }

  async function upsertGeneratedPackItem(mode, item) {
    if (!state.ip) return false;
    await saveIpProject(state.ip);
    const ip = state.ip;
    const id = generatedPackId(ip, mode);
    const existing = M.getSaved().find((record) => record.id === id);
    const items = existing && Array.isArray(existing.items) ? [...existing.items] : [];
    const at = items.findIndex((entry) => entry.key === item.key);
    if (at >= 0) items.splice(at, 1, { ...items[at], ...item });
    else items.push(item);
    const title = `${ip.name} · ${mode === 'dynamic' ? '动态表情包' : '静态表情包'}`;
    const record = {
      id,
      kind: 'pack',
      ipId: ip.id,
      characterId: ip.base,
      characterName: ip.name,
      caption: title,
      title,
      mode,
      items,
      createdAt: existing ? existing.createdAt : Date.now(),
      updatedAt: Date.now(),
    };
    const result = M.upsertCreation(record);
    if (!result.ok) throw new Error('浏览器存储已满');
    return true;
  }

  async function autoSaveGeneratedImage(imageRecord, combo) {
    if (!state.ip || !imageRecord || !combo) return;
    try {
      const dataUrl = await imageUrlToPackDataUrl(imageRecord.url);
      await upsertGeneratedPackItem('static', {
        key: comboKey(combo),
        id: imageRecord.uid,
        label: comboSummary(combo),
        dataUrl,
      });
    } catch (error) {
      console.warn('[1moji] generated image could not be added to the IP pack', error);
    }
  }

  async function autoSaveGeneratedVideo(item, blob) {
    if (!state.ip || !item) return;
    try {
      let poster = '';
      if (item.poster) {
        try {
          poster = await imageUrlToPackDataUrl(item.poster);
        } catch (error) {
          poster = item.poster;
        }
      }
      let videoDataUrl = '';
      if (blob && blob.size <= 2 * 1024 * 1024) {
        try {
          videoDataUrl = await blobToDataUrl(blob);
        } catch (error) {
          videoDataUrl = '';
        }
      }
      await upsertGeneratedPackItem('dynamic', {
        key: comboKey(item.combo || {}),
        id: item.uid,
        label: comboSummary(item.combo),
        dataUrl: poster,
        videoDataUrl,
        videoType: blob ? blob.type : '',
        videoId: item.creationId || '',
      });
    } catch (error) {
      console.warn('[1moji] generated video could not be added to the IP pack', error);
    }
  }

  async function savedIpThumb(ip) {
    try {
      const src = ip.aiImage || stickerById(ip.base, ip.poseId).src;
      const image = await loadImage(src);
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 960;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#fbf8ef';
      ctx.fillRect(0, 0, 960, 960);
      const scale = Math.min(900 / image.naturalWidth, 900 / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      ctx.drawImage(image, (960 - width) / 2, (960 - height) / 2, width, height);
      return canvas.toDataURL('image/webp', 0.95);
    } catch (error) {
      return '';
    }
  }

  function renderIpAutoSave(saved) {
    if (!els.ipAutoSaveState) return;
    els.ipAutoSaveState.hidden = false;
    els.ipAutoSaveState.classList.toggle('is-error', !saved);
    els.ipAutoSaveState.innerHTML = saved
      ? '✓ 已自动保存到 <a href="creations.html">我的创作</a>，接下来生成的表情也会自动归到这里'
      : '自动保存失败：创作空间可能已满，请先删除一些旧作品后重试';
  }

  async function saveIpProject(ip = state.ip) {
    if (!ip) return false;
    const fallback = ip.aiImage || stickerById(ip.base, ip.poseId).src;
    const compressed = await Promise.race([
      savedIpThumb(ip),
      new Promise((resolve) => setTimeout(() => resolve(''), 2600)),
    ]);
    const ipImage = compressed || fallback;
    const record = {
      id: ip.id,
      kind: 'ip',
      characterId: ip.base,
      characterName: ip.name,
      caption: ip.name,
      title: ip.name,
      ipImage,
      ipOriginal: ipImage,
      dataUrl: ipImage,
      tags: ip.tags || [],
      tagline: ip.tagline || '',
      createdAt: ip.createdAt || Date.now(),
    };
    const saved = M.upsertCreation(record).ok;
    renderIpAutoSave(saved);
    return saved;
  }

  async function savePack() {
    if (!state.result || state.result.saved || state.result.saving) return;
    const result = state.result;
    result.saving = true;
    try {
      const ipCover = (await saveIpProject(state.ip)) ? await savedIpThumb(state.ip) : '';
      const items = await Promise.all(result.items.map(async (item) => {
        const savedItem = {
          id: item.id,
          label: item.label,
          dataUrl: await imageUrlToPackDataUrl(item.thumb),
        };
        if (item.videoBlob && item.videoBlob.size < 800 * 1024) {
          try {
            savedItem.videoDataUrl = await blobToDataUrl(item.videoBlob);
          } catch (error) {
            // The static frame is still enough to display the complete set.
          }
        }
        return savedItem;
      }));
      await saveIpProject(state.ip);
      const record = {
        id: result.id,
        kind: 'pack',
        ipId: state.ip.id,
        characterId: state.ip.base,
        characterName: result.ipName,
        caption: result.name,
        title: result.name,
        dataUrl: result.coverDataUrl,
        ipImage: ipCover,
        ipOriginal: ipCover,
        items,
        mode: result.mode,
        outputSize: result.outputSize,
        size: Math.round((result.coverDataUrl.length * 3) / 4),
        createdAt: Date.now(),
      };
      const saved = M.upsertCreation(record);
      if (!saved.ok) {
        toast('浏览器存储已满，先清空一些旧保存吧');
        return;
      }
      result.saved = true;
      els.savePackBtn.disabled = true;
      els.savePackLabel.textContent = '已存进我的创作';
      toast('整套表情已存进我的创作', { label: '去我的创作', href: 'creations.html#saved' });
    } finally {
      result.saving = false;
      updatePackUi();
    }
  }

  /* ---------------- AI video (fal · MiniMax H3 Max Turbo) ---------------- */

  function videoBusy() {
    return (
      videoState.status === 'submitting' ||
      videoState.status === 'queued' ||
      videoState.status === 'running'
    );
  }

  const ENTITY_LOOKS = {
    person: '圆脸、豆豆眼、短刘海或一撮呆毛、短手短脚、软乎乎的比例',
    animal: '圆脸、竖耳、短腿、豆豆眼、小尾巴、软毛质感',
    plant: '圆叶或花瓣、细茎、嫩芽、豆豆眼、软萌表情',
    food: '圆润的食物本体、短手短脚、豆豆眼、可口的配色',
    object: '拟人化的物体、圆角轮廓、短手短脚、豆豆眼',
  };

  const THEME_SCENES = {
    universal: '米白手账桌面，露出纸胶带、贴纸角和一角拍立得',
    hot: '手机屏幕边缘和飘起的热搜聊天气泡',
    festival: '纸灯笼、彩带、礼物盒和金色纸屑',
    study: '教室课桌，摊开的练习册、铅笔、橡皮和半杯水',
    work: '办公桌，打开的笔记本电脑、咖啡杯、便利贴和键盘',
    couple: '咖啡馆小桌，两只杯子、心形糖纸和窗边光',
    graduation: '操场看台，学士帽、毕业证书和彩带',
    moments: '朋友圈九宫格边框、相机和咖啡',
    redpacket: '红包、金币和金色纸屑',
    gaming: '掌机、像素砖块和游戏手柄',
    fitness: '瑜伽垫、哑铃和运动水壶',
    roast: '聊天气泡、表情包梗图和手机',
    group: '群聊气泡、手机和叠在一起的便签',
    solar: '节气花草、纸伞和暖色落叶',
    invite: '餐厅小桌、电影票和邀请函',
    motivate: '手写便利贴、打气横幅和星星贴纸',
  };

  const PERSONALITY_EXPRESSIONS = {
    soft: '微弯眼、脸颊泛红、双手抱着小物，身体轻轻歪向一侧',
    sunny: '眼睛亮亮的、露出小虎牙，抬手打招呼，动作轻快',
    lively: '眨眼、歪头、单脚跳起，头发和配饰跟着弹动',
    playful: '挑眉偷笑、伸出一只手做鬼脸，身体微微后仰',
    cool: '半眯眼、抱臂侧目、嘴角轻轻上扬，站姿松弛',
    fierce: '皱眉、鼓起脸颊、双手叉腰，头顶冒出一点小脾气',
    lazy: '半眯眼、肩膀放松、身体往下塌，像刚睡醒',
    shy: '低头捏着衣角，抬眼看镜头，脸颊泛红',
    sad: '嘴角下垂、眼眶微红，肩膀缩起来',
  };

  const PERSONALITY_ACTIONS = {
    soft: '先轻轻眨眼，再歪头抱紧手里的小物，肩膀轻轻起伏',
    sunny: '先蹦一下，再挥手和眨眼，最后回到站姿',
    lively: '先小跳一步，再转半圈、挥手，最后站稳',
    playful: '先歪头偷笑，再伸手比一个小动作，最后挑眉',
    cool: '先抱臂侧目，再挑眉、嘴角上扬，最后放松肩膀',
    fierce: '先皱眉跺脚，头顶冒小火花，最后哼一声',
    lazy: '先打一个哈欠，再伸懒腰，身体慢慢靠下',
    shy: '先低头捏衣角，再抬眼看镜头，轻轻点头',
    sad: '先吸吸鼻子，再低头缩肩，慢慢呼一口气',
  };

  function themeSceneText() {
    return THEME_SCENES[state.theme] || THEME_SCENES.universal;
  }

  function promptAppearanceText() {
    const ip = state.ip;
    if (!ip) return '';
    const char = ip.base === 'ai' ? ip : charById(ip.base);
    const entity = ip.entityName || (entityById(state.entity) && entityById(state.entity).name) || '';
    const desc = (ip.custom || (char && char.description) || '').trim();
    const tags = (ip.tags || []).slice(0, 3).join('、');
    const palette = (ip.palette || []).slice(0, 3).join(' / ');
    const bits = [];
    if (entity) bits.push(`${entity}形态`);
    if (desc) bits.push(`设定是“${desc.slice(0, 80)}”`);
    const entityId = ip.entityId || state.entity;
    if (entityId && ENTITY_LOOKS[entityId]) bits.push(`外观参考：${ENTITY_LOOKS[entityId]}`);
    if (tags) bits.push(`关键词：${tags}`);
    if (palette) bits.push(`主色：${palette}`);
    return bits.join('；');
  }

  function promptExpressionText() {
    const trait = primaryPersonality();
    return (trait && PERSONALITY_EXPRESSIONS[trait.id]) || '自然、放松、有辨识度的表情，眼神看向镜头';
  }

  function promptActionText() {
    const trait = primaryPersonality();
    return (trait && PERSONALITY_ACTIONS[trait.id]) || '轻轻呼吸、眨眼、微微歪头，最后回到接近首帧的姿势';
  }

  function defaultVideoPrompt(combo = activeCombo(), duration) {
    const ip = state.ip;
    if (!ip || !combo) return '';
    const entity = entityById(state.entity)?.name || '';
    const styles = selectedStyles().map((style) => style.name).slice(0, 3).join('、');
    const appearance = promptAppearanceText();
    const seconds = Number(duration) || Number(els.aiVideoDuration && els.aiVideoDuration.value) || 2;
    const captionRule = combo.caption
      ? `文案：画面中只允许出现“${combo.caption}”这一处文案，逐字一致，不增字、不减字、不改写；只放进一个对话气泡里，不要标题，不要第二个气泡。`
      : '文案：本组合没有文案。禁止出现任何文字、字母、数字、标点、问号、省略号、对话框或标题。';
    return (
      `${ip.name}，${entity ? `一个${entity}表情包角色` : '一个表情包角色'}${styles ? `，${styles}风格` : ''}。` +
      `${appearance ? `外观细节：${appearance}。` : ''}` +
      `【本次唯一内容目标】表情“${combo.emotion}”＋动作“${combo.action}”${combo.caption ? `＋文案“${combo.caption}”` : ''}。` +
      `表情：角色的眼神、眉毛、嘴型和整体情绪必须明确表现为“${combo.emotion}”，全程保持这一情绪，不得换成其他表情。` +
      `动作：角色必须清楚、完整地执行“${combo.action}”，不得替换成任何其他动作；从首帧姿态开始，在 ${seconds} 秒内完成这一个动作，首尾姿态接近，适合循环。` +
      captionRule +
      '镜头：固定平视中景，1:1 方形，角色居中，不推拉、不旋转。' +
      '背景：沿用首帧，保持干净，不新增道具、装饰或场景。' +
      '【画面边界】画面中只允许存在角色本体，以及有文案时唯一一个包含指定文案的对话气泡。除此之外不得出现任何额外图形、问号、感叹号、省略号、爱心、星星、音符、速度线、思考泡泡、情绪符号、第二个气泡、背景装饰、贴纸、标题、水印或 logo；不得自动补充拟声词或任何未被选择的文字。' +
      '风格：手账纸贴纸质感，2D 扁平插画，粗黑描边，柔和配色。' +
      '严格保持脸型、五官、发型/配饰和配色，不变脸、不换装、不增加其他角色，不出现无关情节。'
    );
  }

  async function buildVideoFrame(ip, combo = activeCombo()) {
    const sticker = combo ? comboSticker(combo, charById(ip.base), 0) : stickerById(ip.base, ip.poseId);
    const image = await loadImage(sticker.src);
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#fbf8ef';
    ctx.fillRect(0, 0, size, size);

    const maxW = 700;
    const maxH = 700;
    const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight, 1.6);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const x = (size - width) / 2;
    const y = (size - height) / 2 + 12;

    drawWhiteOutline(ctx, image, x, y, width, height);
    ctx.save();
    const filter = VISUAL_FILTER[ip.visual] || 'none';
    if (filter !== 'none' && 'filter' in ctx) ctx.filter = filter;
    if (ip.visual === 'pixel') ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x, y, width, height);
    ctx.restore();

    return canvas.toDataURL('image/png');
  }

  function renderVideoHint() {
    if (!els.aiVideoHint) return;
    const cfg = videoState.config;
    const hint = els.aiVideoHint;
    hint.classList.remove('is-warn');
    if (videoState.status === 'error') {
      hint.classList.add('is-warn');
      hint.textContent = `生成失败：${videoState.error}`;
      return;
    }
    if (videoBusy()) {
      hint.textContent = '正在提交并等待出片，可以继续逛页面，完成后这里会自动预览。';
      return;
    }
    if (!cfg) {
      hint.classList.add('is-warn');
      hint.textContent =
        '视频服务没连上：请用 start.command 启动站点（需要本地 server.py 转发 API Key），不要直接双击 HTML。';
      return;
    }
    if (!activeCombo()) {
      hint.classList.add('is-warn');
      hint.textContent = '先在上方选择一个表情和一个动作；文案可选，生成时会严格按这个组合出片。';
      return;
    }
    if (!cfg.enabled) {
      hint.classList.add('is-warn');
      const missingKey = cfg.provider === 'tokenhub'
        ? '还没有配置 TokenHub API Key：在 .env 里填入 TOKENHUB_API_KEY，然后重启服务。'
        : '还没有配置 fal API Key：在 .env 里填入 FAL_KEY，然后重启服务。';
      hint.textContent = cfg.reason === 'missing_key'
        ? missingKey
        : '当前启动方式关闭了视频接口（公网预览不转发 API Key）。本机请用 start.command。';
      return;
    }
    hint.textContent = cfg.provider === 'fal'
      ? 'MiniMax H3 Max Turbo 按实际生成时长计费；组合卡片默认 2 秒 / 768P。预览和下载均保留完整原版。'
      : '预览和自动保存都是完整原版；点“压缩下载”时才压缩，也可选“原版下载”。';
  }

  function updateVideoPanel() {
    if (!els.aiVideoPanel) return;
    // 旧的下方面板保留作状态容器；生成与预览已合并到每张组合卡片。
    const show = false;
    els.aiVideoPanel.hidden = !show;
    if (!show) return;
    els.aiVideoName.textContent = state.ip.name;
    const combo = activeCombo();
    const selectionKey = comboKey(combo);

    if (combo && videoState.customFrame && videoState.customFrameComboKey === selectionKey) {
      els.aiVideoPoster.src = videoState.customFrame;
      els.aiVideoPoster.hidden = false;
      return;
    }

    const key = `${state.ip.base}:${state.ip.poseId}:${state.ip.visual}:${selectionKey}`;
    if (key !== videoState.posterKey) {
      videoState.posterKey = key;
      buildVideoFrame(state.ip, combo)
        .then((url) => {
          if (!url || videoState.posterKey !== key) return;
          videoState.poster = url;
          if (videoState.status !== 'done') {
            els.aiVideoPoster.src = url;
            els.aiVideoPoster.hidden = false;
          }
        })
        .catch(() => {
          if (videoState.posterKey !== key) return;
          const sticker = combo ? comboSticker(combo, charById(state.ip.base), 0) : stickerById(state.ip.base, state.ip.poseId);
          els.aiVideoPoster.src = sticker.src;
        });
    }
  }

  function renderVideoHistory() {
    if (!els.aiVideoHistory) return;
    const items = videoState.items;
    els.aiVideoHistory.hidden = items.length === 0;
    els.aiVideoHistoryCount.textContent = `${items.length} 段`;
    const signature = items.map((item) => `${item.uid}:${item.saveStatus || ''}`).join('|');
    if (els.aiVideoHistoryGrid.dataset.signature === signature) return;
    els.aiVideoHistoryGrid.dataset.signature = signature;
    els.aiVideoHistoryGrid.innerHTML = items
      .map((item, index) => {
        const label = comboSummary(item.combo);
        const saveText = item.saveStatus === 'saved'
          ? '原版 · 已自动存进我的创作'
          : item.saveStatus === 'error'
            ? '原版 · 自动保存失败'
            : '原版 · 正在存入我的创作…';
        return `
          <article class="ai-history-item">
            <div class="ai-history-art">
              <video src="${escapeHtml(item.url)}" controls playsinline preload="metadata" aria-label="${escapeHtml(label)}"></video>
              <span>${String(index + 1).padStart(2, '0')}</span>
            </div>
            <div class="ai-history-copy">
              <b title="${escapeHtml(label)}">${escapeHtml(label)}</b>
              <small>${item.duration} 秒 · ${escapeHtml(item.resolution)}</small>
              <small class="ai-history-save-state">${escapeHtml(saveText)}</small>
            </div>
            <div class="ai-history-actions">
              <button type="button" data-video-download="${item.uid}">压缩下载</button>
              <button type="button" data-video-original="${item.uid}">原版</button>
              <button class="is-remove" type="button" data-video-remove="${item.uid}" aria-label="删除第 ${index + 1} 段短片" title="删除这段记录">×</button>
            </div>
          </article>`;
      })
      .join('');
  }

  function renderVideoUi() {
    if (!els.aiVideoPanel) return;
    updateVideoPanel();
    renderVideoHistory();
    if (!state.ip) return;
    const cfg = videoState.config;
    const busy = videoBusy();
    const ready = Boolean(cfg && cfg.enabled);

    els.generateVideoBtn.disabled = busy || !ready || !activeCombo();
    els.aiVideoDuration.disabled = busy;
    els.aiVideoResolution.disabled = busy;
    els.aiVideoProgress.hidden = !busy;
    els.aiVideoMeta.hidden = videoState.status !== 'done';
    els.aiVideoState.textContent = VIDEO_STATUS_TEXT[videoState.status] || '待生成';
    renderVideoHint();
  }

  function setVideoProgress(percent, text) {
    const pct = Math.max(2, Math.min(96, Math.round(percent)));
    if (els.aiVideoBar) els.aiVideoBar.style.width = `${pct}%`;
    if (els.aiVideoStatus) els.aiVideoStatus.textContent = text;
    if (els.aiVideoProgress) els.aiVideoProgress.hidden = false;
    updateComboProgress(pct, text, comboKey(videoState.pendingCombo));
  }

  function failVideo(message) {
    videoState.status = 'error';
    videoState.error = message || '生成失败';
    videoState.taskId = '';
    if (els.aiVideoProgress) els.aiVideoProgress.hidden = true;
    renderVideoUi();
    renderComboSelection();
    toast(`AI 短片生成失败：${videoState.error}`);
    processComboQueue();
  }

  function taskErrorMessage(task) {
    const raw = task && task.error;
    if (!raw) return '模型没有给出原因，检查模型是否已开启后付费、额度是否充足';
    if (typeof raw === 'string') return raw;
    return raw.message_zh || raw.message || raw.msg || JSON.stringify(raw).slice(0, 240);
  }

  function finishVideo(taskId, task) {
    videoState.status = 'done';
    videoState.taskId = taskId;
    videoState.url = `${VIDEO_API}/tasks/${encodeURIComponent(taskId)}/file`;
    els.aiVideoPlayer.src = videoState.url;
    els.aiVideoPlayer.hidden = false;
    els.aiVideoPoster.hidden = true;
    els.aiVideoTag.textContent = 'MP4';
    els.aiVideoProgress.hidden = true;
    els.aiVideoMeta.hidden = false;
    const seconds = Number(task.duration || videoState.pendingDuration || els.aiVideoDuration.value) || 2;
    const resolution = task.resolution || videoState.pendingResolution || els.aiVideoResolution.value;
    const combo = videoState.pendingCombo || activeCombo();
    let newItem = null;
    if (combo && !videoState.items.some((item) => item.taskId === taskId)) {
      newItem = {
        uid: `video-${Date.now().toString(36)}-${(idCounter += 1)}`,
        taskId,
        url: videoState.url,
        combo: { emotion: combo.emotion, action: combo.action, caption: combo.caption || '' },
        ipId: state.ip ? state.ip.id : '',
        characterName: state.ip ? state.ip.name : '原创 IP',
        duration: seconds,
        resolution,
        model: task.model || 'MiniMax-H3-Max-Turbo',
        poster: videoState.poster || '',
        blob: null,
        saveStatus: 'saving',
      };
      videoState.items.push(newItem);
    }
    els.aiVideoMetaText.textContent = `原版 · ${seconds} 秒 · ${resolution} · ${task.model || 'MiniMax-H3-Max-Turbo'}`;
    renderVideoUi();
    renderComboSelection();
    if (newItem) saveOriginalVideoToCreations(newItem);
    toast('高清短片已生成，正在自动保存 MP4 原版');
    setTimeout(() => {
      const key = comboKey(videoState.pendingCombo);
      const index = state.combos.findIndex((combo) => comboKey(combo) === key);
      const card = index >= 0 && els.comboList
        ? els.comboList.querySelector(`[data-combo-card="${index}"]`)
        : null;
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
    processComboQueue();
  }

  async function pollVideoTask(taskId) {
    const startedAt = videoState.startedAt || Date.now();
    let failures = 0;
    while (videoState.taskId === taskId && (videoState.status === 'queued' || videoState.status === 'running')) {
      await delay(failures ? 6000 : 3000);
      if (videoState.taskId !== taskId) return;
      const elapsed = Math.round((Date.now() - startedAt) / 1000);
      if (elapsed > 600) {
        failVideo('等了 10 分钟还没出片，任务可能还在后台跑，可以稍后到 fal 控制台查看');
        return;
      }

      let data = null;
      try {
        const res = await fetch(`${VIDEO_API}/tasks/${encodeURIComponent(taskId)}`, { cache: 'no-store' });
        data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error((data.error && data.error.message) || `HTTP ${res.status}`);
        }
        failures = 0;
      } catch (error) {
        failures += 1;
        if (failures >= 4) {
          failVideo(`查询任务失败：${error.message || error}`);
          return;
        }
        setVideoProgress(30, `网络有点抖，正在重试（${failures} / 4）…`);
        continue;
      }

      const task = data.task || {};
      const status = String(task.status || '').toLowerCase();
      if (status === 'succeeded') {
        finishVideo(taskId, task);
        return;
      }
      if (status === 'failed' || status === 'cancelled') {
        failVideo(taskErrorMessage(task));
        return;
      }
      videoState.status = status === 'queued' ? 'queued' : 'running';
      const percent = status === 'queued' ? Math.min(16, 8 + elapsed * 0.3) : Math.min(90, 18 + elapsed * 0.6);
      setVideoProgress(
        percent,
        `${status === 'queued' ? '排队中' : '画面生成中'} · 已等 ${elapsed} 秒（等待时间以 fal 队列情况为准）`
      );
      els.aiVideoState.textContent = VIDEO_STATUS_TEXT[videoState.status];
    }
  }

  async function generateVideo(comboOverride = null) {
    if (videoBusy() || !state.ip) return;
    const cfg = videoState.config;
    if (!cfg || !cfg.enabled) {
      toast('FAL 视频服务未连接，请先用 start.command 启动并检查 FAL_KEY');
      renderVideoUi();
      return;
    }

    const combo = comboOverride || requireActiveCombo();
    if (!combo) return;
    const duration = Number(els.aiVideoDuration.value) || 2;
    const resolution = els.aiVideoResolution.value || '768P';
    const prompt = defaultVideoPrompt(combo, duration);
    if (!prompt) return;

    videoState.pendingCombo = { emotion: combo.emotion, action: combo.action, caption: combo.caption || '' };
    videoState.pendingDuration = duration;
    videoState.pendingResolution = resolution;
    videoState.status = 'submitting';
    videoState.error = '';
    videoState.taskId = '';
    videoState.startedAt = Date.now();
    setVideoProgress(5, '正在合成首帧、提交任务…');
    renderVideoUi();
    renderComboSelection();

    let firstFrame = '';
    if (videoState.customFrame && videoState.customFrameComboKey === comboKey(combo)) {
      firstFrame = videoState.customFrame;
    } else {
      try {
        firstFrame = await buildVideoFrame(state.ip, combo);
      } catch (error) {
        console.warn('[1moji] first frame failed', error);
      }
    }
    videoState.poster = firstFrame || '';

    try {
      const res = await fetch(`${VIDEO_API}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, firstFrame, duration, resolution, ratio: '1:1' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error((data.error && data.error.message) || `HTTP ${res.status}`);
      }
      videoState.taskId = data.taskId;
      videoState.status = 'queued';
      setVideoProgress(10, '任务已提交，正在排队…');
      renderVideoUi();
      renderComboSelection();
      pollVideoTask(data.taskId);
    } catch (error) {
      failVideo(error.message || '提交失败');
    }
  }

  function resetVideoPanel(clearHistory = true) {
    videoState.status = 'idle';
    videoState.taskId = '';
    videoState.url = '';
    videoState.error = '';
    videoState.startedAt = 0;
    videoState.poster = '';
    videoState.posterKey = '';
    videoState.customFrame = '';
    videoState.customFrameComboKey = '';
    videoState.pendingCombo = null;
    videoState.pendingDuration = 0;
    videoState.pendingResolution = '';
    if (clearHistory) videoState.items = [];
    if (els.clearVideoFrameBtn) els.clearVideoFrameBtn.hidden = true;
    if (els.aiVideoPlayer) {
      try {
        els.aiVideoPlayer.pause();
      } catch (error) {
        /* ignore */
      }
      els.aiVideoPlayer.removeAttribute('src');
      els.aiVideoPlayer.hidden = true;
      if (typeof els.aiVideoPlayer.load === 'function') els.aiVideoPlayer.load();
    }
    if (els.aiVideoPoster) els.aiVideoPoster.hidden = false;
    if (els.aiVideoTag) els.aiVideoTag.textContent = '首帧';
    if (els.aiVideoMeta) els.aiVideoMeta.hidden = true;
    if (els.aiVideoProgress) els.aiVideoProgress.hidden = true;
    if (els.aiVideoBar) els.aiVideoBar.style.width = '0%';
    renderVideoUi();
    renderComboSelection();
  }

  async function getOriginalVideoBlob(item) {
    if (!item) throw new Error('找不到这段短片');
    if (item.blob && item.blob.size) return item.blob;
    const res = await fetch(item.url);
    if (!res.ok) throw new Error(`原版读取失败（HTTP ${res.status}）`);
    const blob = await res.blob();
    if (!blob.size) throw new Error('原版视频为空');
    item.blob = blob;
    return blob;
  }

  async function saveOriginalVideoToCreations(item) {
    item.saveStatus = 'saving';
    renderVideoHistory();
    try {
      // 保存的是服务端返回的完整原始 MP4，不做 canvas 录制或提前压缩。
      const blob = await getOriginalVideoBlob(item);
      const record = {
        id: `ai-video-${item.taskId}`,
        kind: 'video',
        title: comboSummary(item.combo),
        ipId: state.ip ? state.ip.id : '',
        characterId: state.ip ? state.ip.base : '',
        characterName: item.characterName || (state.ip ? state.ip.name : '原创 IP'),
        ipImage: state.ip ? await savedIpThumb(state.ip) : '',
        ipOriginal: state.ip ? (state.ip.aiImage || stickerById(state.ip.base, state.ip.poseId).src) : '',
        poster: item.poster || videoState.poster || '',
        combo: item.combo,
        duration: item.duration,
        resolution: item.resolution,
        model: item.model,
        mime: blob.type || 'video/mp4',
        size: blob.size,
        blob,
        createdAt: Date.now(),
      };
      await M.saveVideoCreation(record);
      item.creationId = record.id;
      item.saveStatus = 'saved';
      await autoSaveGeneratedVideo(item, blob);
      renderVideoHistory();
      toast('短片已归到当前 IP 的表情包里', { label: '去看看', href: 'creations.html#saved' });
    } catch (error) {
      item.saveStatus = 'error';
      renderVideoHistory();
      toast(`短片已生成，但自动保存失败：${error.message || error}`);
    }
  }

  function videoFileBase(item) {
    const base = sanitizeName(state.packName || item.characterName || (state.ip ? state.ip.name : '1moji'));
    const comboName = item.combo ? `-${sanitizeName(item.combo.emotion)}-${sanitizeName(item.combo.action)}` : '';
    return `${base}${comboName}-AI短片`;
  }

  async function downloadVideoRecord(item, button) {
    if (!item || !item.url) return;
    const oldText = button ? button.textContent : '';
    if (button) {
      button.disabled = true;
      button.textContent = '正在压缩…';
    }
    try {
      const original = await getOriginalVideoBlob(item);
      const filename = `${videoFileBase(item)}-压缩.mp4`;
      const result = await M.compressVideo(original, filename);
      downloadBlob(result.blob, filename);
      toast(`下载前压缩完成：${formatBytes(result.originalSize)} → ${formatBytes(result.compressedSize)}，原版仍保留`);
    } catch (error) {
      toast(`压缩失败：${error.message || error}；可改用“原版下载”`);
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = oldText;
      }
    }
  }

  async function downloadOriginalVideoRecord(item, button) {
    if (!item || !item.url) return;
    const oldText = button ? button.textContent : '';
    if (button) {
      button.disabled = true;
      button.textContent = '正在准备…';
    }
    try {
      const blob = await getOriginalVideoBlob(item);
      downloadBlob(blob, `${videoFileBase(item)}-原版.mp4`);
      toast('已开始下载完整原版，未经过压缩');
    } catch (error) {
      toast(`原版下载失败：${error.message || error}`);
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = oldText;
      }
    }
  }

  function currentVideoRecord() {
    return videoState.items.find((item) => item.taskId === videoState.taskId) || {
      url: videoState.url,
      combo: videoState.pendingCombo,
      characterName: state.ip ? state.ip.name : '原创 IP',
      blob: null,
    };
  }

  function downloadVideo() {
    if (videoState.status !== 'done' || !videoState.taskId) return;
    downloadVideoRecord(currentVideoRecord(), els.downloadVideoBtn);
  }

  function downloadOriginalVideo() {
    if (videoState.status !== 'done' || !videoState.taskId) return;
    downloadOriginalVideoRecord(currentVideoRecord(), els.downloadOriginalVideoBtn);
  }

  function downloadGeneratedVideo(uid, button) {
    downloadVideoRecord(videoState.items.find((item) => item.uid === uid), button);
  }

  function downloadGeneratedOriginalVideo(uid, button) {
    downloadOriginalVideoRecord(videoState.items.find((item) => item.uid === uid), button);
  }

  function removeGeneratedVideo(uid) {
    const index = videoState.items.findIndex((item) => item.uid === uid);
    if (index < 0) return;
    const [removed] = videoState.items.splice(index, 1);
    if (videoState.taskId === removed.taskId) {
      videoState.status = 'idle';
      videoState.taskId = '';
      videoState.url = '';
      videoState.posterKey = '';
      if (els.aiVideoPlayer) {
        els.aiVideoPlayer.pause();
        els.aiVideoPlayer.removeAttribute('src');
        els.aiVideoPlayer.hidden = true;
      }
      if (els.aiVideoPoster) els.aiVideoPoster.hidden = false;
      if (els.aiVideoMeta) els.aiVideoMeta.hidden = true;
    }
    renderVideoUi();
    renderComboSelection();
    toast('已删除这段记录，其他短片仍然保留');
  }

  async function loadVideoConfig() {
    try {
      const res = await fetch(`${VIDEO_API}/config`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error((data.error && data.error.message) || `HTTP ${res.status}`);
      }
      videoState.config = data;
      videoState.configError = '';
    } catch (error) {
      videoState.config = null;
      videoState.configError = error.message || '视频服务不可用';
    }
    renderVideoUi();
  }


  /* ---------------- AI image (fal · FLUX.2 Pro Edit) ---------------- */

  function imageBusy() {
    return imageState.status === 'generating';
  }

  function defaultImagePrompt(combo = activeCombo(), transparent = els.aiImageBackground.value === 'transparent') {
    const ip = state.ip;
    if (!ip || !combo) return '';
    const entity = entityById(state.entity)?.name || '';
    const styles = selectedStyles().map((style) => style.name).slice(0, 3).join('、');
    const appearance = promptAppearanceText();
    const prompt = (
      `【本次唯一内容目标】只画角色的表情“${combo.emotion}”和动作“${combo.action}”。` +
      `${ip.name}，${entity ? `${entity}形态的原创 IP` : '原创 IP'}${styles ? `，${styles}风格` : ''}。` +
      `${appearance ? `外观细节：${appearance}。` : ''}` +
      `表情：眼神、眉毛、嘴型和整体情绪必须明确表现为“${combo.emotion}”，不得换成其他表情。` +
      `动作：角色必须清楚执行“${combo.action}”，身体姿势与这个动作一致，不得替换成其他姿势。` +
      '文字：严禁绘制任何文字、汉字、字母、数字、气泡、标题、水印或 logo；所有文案由网站后期排版，不在本次图片中生成。' +
      '构图：1:1 方形，平视中景，单个完整角色居中，占画面约 65%，不要裁切。' +
      '风格：2D 手绘贴纸，粗黑描边，扁平柔和配色，保持角色边缘干净。' +
      (transparent
        ? '背景：只输出透明背景中的一个角色，不要白底、纸张、桌面、场景、方框、渐变、投影或第二层背景。'
        : '背景：统一的一层浅色纯色背景，不要渐变、纸张纹理、场景或第二层背景。') +
      '严格保持当前 IP 的脸型、五官和配色；不要新增道具、其他角色或无关情节。'
    );
    return prompt.slice(0, 590);
  }

  async function stickerDataUrl(ip, combo = activeCombo()) {
    const sticker = combo ? comboSticker(combo, charById(ip.base), 0) : stickerById(ip.base, ip.poseId);
    const image = await loadImage(sticker.src);
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('read failed'));
      reader.readAsDataURL(blob);
    });
  }

  function renderImageHint() {
    if (!els.aiImageHint) return;
    const cfg = imageState.config;
    const hint = els.aiImageHint;
    hint.classList.remove('is-warn');
    if (imageState.status === 'error') {
      hint.classList.add('is-warn');
      hint.textContent = `生成失败：${imageState.error}`;
      return;
    }
    if (imageBusy()) {
      hint.textContent = '正在生成，通常 30–120 秒，可以继续逛页面，完成后这里会自动预览。';
      return;
    }
    if (!cfg) {
      hint.classList.add('is-warn');
      hint.textContent =
        '生图服务没连上：请用 start.command 启动站点（需要本地 server.py 转发 API Key），不要直接双击 HTML。';
      return;
    }
    if (!activeCombo()) {
      hint.classList.add('is-warn');
      hint.textContent = '先在上方选择一个表情和一个动作；文案可选，静态表情会严格按这个组合生成。';
      return;
    }
    if (!cfg.enabled) {
      hint.classList.add('is-warn');
      const missingImageKey = cfg.provider === 'tokenhub'
        ? '还没有配置生图 Key：在 .env 里填 TOKENHUB_IMAGE_API_KEY（或复用 TOKENHUB_API_KEY），然后重启服务。'
        : '还没有配置 fal API Key：在 .env 里填入 FAL_KEY，然后重启服务。';
      hint.textContent = cfg.reason === 'missing_key'
        ? missingImageKey
        : '当前启动方式关闭了生图接口（公网预览不转发 API Key）。本机请用 start.command。';
      return;
    }
    hint.textContent = '严格按上方所选的表情、动作和文案生成；通常 30–120 秒，透明背景只支持 PNG。';
  }

  function updateImagePanel() {
    if (!els.aiImagePanel) return;
    // 静态生成同样在组合卡片内完成，不再显示重复的下方面板。
    const show = false;
    els.aiImagePanel.hidden = !show;
    if (!show) return;
    els.aiImageName.textContent = state.ip.name;
    if (!imageState.id) {
      const combo = activeCombo();
      const sticker = combo ? comboSticker(combo, charById(state.ip.base), 0) : stickerById(state.ip.base, state.ip.poseId);
      els.aiImagePreview.src = sticker.src;
    }
  }

  function renderImageHistory() {
    if (!els.aiImageHistory) return;
    const items = imageState.items;
    els.aiImageHistory.hidden = items.length === 0;
    els.aiImageHistoryCount.textContent = `${items.length} 张`;
    const signature = items.map((item) => item.uid).join('|');
    if (els.aiImageHistoryGrid.dataset.signature === signature) return;
    els.aiImageHistoryGrid.dataset.signature = signature;
    els.aiImageHistoryGrid.innerHTML = items
      .map((item, index) => {
        const label = comboSummary(item.combo);
        return `
          <article class="ai-history-item">
            <div class="ai-history-art">
              <img src="${escapeHtml(item.url)}" alt="${escapeHtml(label)}" loading="lazy">
              <span>${String(index + 1).padStart(2, '0')}</span>
            </div>
            <div class="ai-history-copy">
              <b title="${escapeHtml(label)}">${escapeHtml(label)}</b>
              <small>${escapeHtml(item.size)} · ${escapeHtml(item.format.toUpperCase())}</small>
            </div>
            <div class="ai-history-actions">
              <button type="button" data-image-download="${item.uid}">下载</button>
              <button type="button" data-image-frame="${item.uid}">当首帧</button>
              <button class="is-remove" type="button" data-image-remove="${item.uid}" aria-label="删除第 ${index + 1} 张表情" title="删除这张记录">×</button>
            </div>
          </article>`;
      })
      .join('');
  }

  function renderImageUi() {
    if (!els.aiImagePanel) return;
    updateImagePanel();
    renderImageHistory();
    if (!state.ip) return;
    const cfg = imageState.config;
    const busy = imageBusy();
    const ready = Boolean(cfg && cfg.enabled);

    els.generateImageBtn.disabled = busy || !ready || !activeCombo();
    els.aiImageSize.disabled = busy;
    els.aiImageBackground.disabled = busy;
    els.aiImageUseReference.disabled = busy;
    els.aiImageProgress.hidden = !busy;
    els.aiImageMeta.hidden = imageState.status !== 'done';
    const imageStale =
      imageState.status === 'done' && imageState.comboKey && imageState.comboKey !== comboKey(activeCombo());
    els.aiImageState.textContent = imageStale
      ? '组合已换 · 重新生成'
      : IMAGE_STATUS_TEXT[imageState.status] || '待生成';
    if (els.clearVideoFrameBtn) {
      els.clearVideoFrameBtn.hidden = !videoState.customFrame || videoState.customFrameComboKey !== comboKey(activeCombo());
    }
    renderImageHint();
  }

  function setImageProgress(percent, text) {
    const pct = Math.max(2, Math.min(96, Math.round(percent)));
    if (els.aiImageBar) els.aiImageBar.style.width = `${pct}%`;
    if (els.aiImageStatus) els.aiImageStatus.textContent = text;
    if (els.aiImageProgress) els.aiImageProgress.hidden = false;
    updateComboProgress(pct, text, imageState.comboKey);
  }

  function startImageTimer() {
    stopImageTimer();
    imageState.timer = setInterval(() => {
      const elapsed = Math.round((Date.now() - imageState.startedAt) / 1000);
      const percent = Math.min(92, 10 + elapsed * 0.7);
      setImageProgress(percent, `正在生成 · 已等 ${elapsed} 秒（通常 30–120 秒）`);
      if (els.aiImageState) els.aiImageState.textContent = `生成中 ${elapsed}s`;
    }, 1000);
  }

  function stopImageTimer() {
    if (imageState.timer) clearInterval(imageState.timer);
    imageState.timer = null;
  }

  async function generateImage(comboOverride = null) {
    if (imageBusy() || !state.ip) return;
    const cfg = imageState.config;
    if (!cfg || !cfg.enabled) {
      toast('高清生图服务未连接，请先用 start.command 启动并检查 FAL_KEY / 生图配置');
      renderImageUi();
      return;
    }

    const combo = comboOverride || requireActiveCombo();
    if (!combo) return;
    const size = els.aiImageSize.value || '2K';
    const transparent = els.aiImageBackground.value === 'transparent';
    const useReference = els.aiImageUseReference.checked;
    const prompt = defaultImagePrompt(combo, transparent);
    if (!prompt) return;

    const token = ++imageState.token;
    imageState.status = 'generating';
    imageState.id = '';
    imageState.url = '';
    imageState.error = '';
    imageState.comboKey = comboKey(combo);
    imageState.startedAt = Date.now();
    setImageProgress(6, '正在准备参考图…');
    renderImageUi();
    renderComboSelection();
    startImageTimer();

    let references = [];
    if (useReference) {
      try {
        references = [await stickerDataUrl(state.ip, combo)];
      } catch (error) {
        console.warn('[1moji] reference image failed', error);
      }
    }
    if (token !== imageState.token) return;

    try {
      const res = await fetch(`${IMAGE_API}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, size, transparent, references }),
      });
      const data = await res.json().catch(() => ({}));
      if (token !== imageState.token) return;
      if (!res.ok || !data.ok) {
        throw new Error((data.error && data.error.message) || `HTTP ${res.status}`);
      }
      setImageProgress(96, '正在本地清理背景并排版准确的中文文案…');
      const sourceUrl = `${IMAGE_API}/${data.id}/file`;
      const originalFormat = String(data.format || 'png').toLowerCase();
      const processed = await processGeneratedStaticImage(sourceUrl, combo.caption || '', transparent, originalFormat);
      stopImageTimer();
      imageState.status = 'done';
      imageState.id = data.id;
      imageState.format = processed.format;
      imageState.url = processed.url;
      const imageRecord = {
        uid: `image-${Date.now().toString(36)}-${(idCounter += 1)}`,
        serverId: data.id,
        sourceUrl,
        url: processed.url,
        format: processed.format,
        size: processed.size || data.size || size,
        model: data.model || 'FLUX.2 Pro Edit',
        ipId: state.ip ? state.ip.id : '',
        characterName: state.ip ? state.ip.name : '原创 IP',
        combo: { emotion: combo.emotion, action: combo.action, caption: combo.caption || '' },
        comboKey: comboKey(combo),
      };
      imageState.items.push(imageRecord);
      await autoSaveGeneratedImage(imageRecord, combo);
      els.aiImagePreview.src = imageState.url;
      els.aiImagePreview.hidden = false;
      els.aiImageTag.textContent = imageState.format === 'png' ? 'PNG' : 'JPG';
      els.aiImageMetaText.textContent = `${combo.emotion} + ${combo.action}${combo.caption ? ` + ${combo.caption}` : ''} · ${
        data.size || size
      } · ${imageState.format.toUpperCase()} · ${data.model || 'FLUX.2 Pro Edit'}`;
      els.aiImageProgress.hidden = true;
      renderImageUi();
      renderComboSelection();
      toast('高清图片已生成，已收进当前 IP');
      processComboQueue();
    } catch (error) {
      if (token !== imageState.token) return;
      stopImageTimer();
      imageState.status = 'error';
      imageState.error = error.message || '生成失败';
      els.aiImageProgress.hidden = true;
      renderImageUi();
      renderComboSelection();
      toast(`AI 生图失败：${imageState.error}`);
      processComboQueue();
    }
  }

  function resetImagePanel(clearHistory = true) {
    imageState.token += 1;
    stopImageTimer();
    imageState.status = 'idle';
    imageState.id = '';
    imageState.url = '';
    imageState.error = '';
    imageState.startedAt = 0;
    imageState.comboKey = '';
    if (clearHistory) imageState.items = [];
    if (els.aiImagePreview) {
      els.aiImagePreview.hidden = false;
      els.aiImagePreview.src = state.ip ? stickerById(state.ip.base, state.ip.poseId).src : '';
    }
    if (els.aiImageTag) els.aiImageTag.textContent = '当前 IP';
    if (els.aiImageMeta) els.aiImageMeta.hidden = true;
    if (els.aiImageProgress) els.aiImageProgress.hidden = true;
    if (els.aiImageBar) els.aiImageBar.style.width = '0%';
    renderImageUi();
    renderComboSelection();
  }

  async function downloadImageRecord(item) {
    if (!item || !item.url) return;
    const ext = item.format === 'png' ? 'png' : 'jpg';
    const base = sanitizeName(state.packName || (state.ip ? state.ip.name : '1moji'));
    const comboName = item.combo ? `-${sanitizeName(item.combo.emotion)}-${sanitizeName(item.combo.action)}` : '';
    const filename = `${base}${comboName}-AI生图.${ext}`;
    if (item.url.startsWith('data:')) {
      const response = await fetch(item.url);
      downloadBlob(await response.blob(), filename);
    } else {
      window.location.assign(`${item.url}?name=${encodeURIComponent(filename)}`);
    }
    toast('图片开始下载');
  }

  function downloadImage() {
    if (imageState.status !== 'done' || !imageState.id) return;
    const combo = imageState.items.find((item) => item.serverId === imageState.id && item.url === imageState.url)?.combo;
    downloadImageRecord({ url: imageState.url, format: imageState.format, combo });
  }

  function downloadGeneratedImage(uid) {
    downloadImageRecord(imageState.items.find((item) => item.uid === uid));
  }

  function removeGeneratedImage(uid) {
    const index = imageState.items.findIndex((item) => item.uid === uid);
    if (index < 0) return;
    const [removed] = imageState.items.splice(index, 1);
    if (imageState.url === removed.url && imageState.id === removed.serverId) {
      imageState.status = 'idle';
      imageState.id = '';
      imageState.url = '';
      imageState.comboKey = '';
      if (els.aiImageMeta) els.aiImageMeta.hidden = true;
    }
    renderImageUi();
    renderComboSelection();
    toast('已删除这张记录，其他表情仍然保留');
  }

  function setVideoCustomFrame(dataUrl, frameComboKey = '') {
    videoState.customFrame = dataUrl;
    videoState.customFrameComboKey = frameComboKey || imageState.comboKey || comboKey(activeCombo());
    videoState.status = 'idle';
    videoState.taskId = '';
    videoState.url = '';
    videoState.error = '';
    videoState.posterKey = 'custom';
    if (els.aiVideoPlayer) {
      els.aiVideoPlayer.removeAttribute('src');
      els.aiVideoPlayer.hidden = true;
    }
    els.aiVideoPoster.src = dataUrl;
    els.aiVideoPoster.hidden = false;
    els.aiVideoTag.textContent = 'AI 首帧';
    els.aiVideoMeta.hidden = true;
    els.aiVideoProgress.hidden = true;
    if (els.clearVideoFrameBtn) els.clearVideoFrameBtn.hidden = false;
    renderVideoUi();
    renderImageUi();
  }

  async function useImageRecordAsFrame(item, button) {
    if (!item || !item.url) return;
    if (button) button.disabled = true;
    try {
      const res = await fetch(item.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      setVideoCustomFrame(dataUrl, item.comboKey || '');
      toast('已设为该组合的短片首帧，选择动态形式后直接在卡片里生成');
      setTimeout(() => {
        if (els.comboList) els.comboList.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 180);
    } catch (error) {
      toast('这张图读不出来，重新生成一次吧');
    } finally {
      if (button) button.disabled = false;
    }
  }

  function useImageAsFrame() {
    if (imageState.status !== 'done' || !imageState.url) return;
    const current = imageState.items.find((item) => item.serverId === imageState.id && item.url === imageState.url);
    useImageRecordAsFrame(
      current || { url: imageState.url, comboKey: imageState.comboKey },
      els.useImageAsFrameBtn
    );
  }

  function useGeneratedImageAsFrame(uid, button) {
    useImageRecordAsFrame(imageState.items.find((item) => item.uid === uid), button);
  }

  function clearVideoFrame() {
    videoState.customFrame = '';
    resetVideoPanel(false);
    renderImageUi();
    toast('短片首帧换回 IP 形象，已生成的短片仍然保留');
  }

  async function loadImageConfig() {
    try {
      const res = await fetch(`${IMAGE_API}/config`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error((data.error && data.error.message) || `HTTP ${res.status}`);
      }
      imageState.config = data;
    } catch (error) {
      imageState.config = null;
    }
    renderImageUi();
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
      if (state.descAuto) setIpDescription('', false);
      if (state.ip) {
        clearIp();
        syncUi();
        toast('主题变了，重新生成 IP 形象吧');
      } else {
        syncUi();
        }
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

    if (els.ipReferenceInput) {
      els.ipReferenceInput.addEventListener('change', (event) => handleIpReferenceFile(event.target.files[0]));
    }
    if (els.clearIpReference) els.clearIpReference.addEventListener('click', clearIpReference);

    els.entityOptions.addEventListener('click', (event) => {
      if (isBusy()) return;
      const button = event.target.closest('[data-entity]');
      if (!button) return;
      const id = button.dataset.entity;
      const entityChanged = state.entity !== id;
      state.entity = id;
      if (state.ip) {
        clearIp();
        toast('类型变了，重新生成 IP 形象吧');
      }
      if (entityChanged && state.descAuto) setIpDescription('', false);
      syncUi();
    });

    els.customDesc.addEventListener('input', () => {
      state.customDesc = els.customDesc.value;
      state.descAuto = false;
      state.descAiKey = '';
      els.descCount.textContent = `${state.customDesc.length} / ${DESC_MAX}`;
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

    els.randomDesc.addEventListener('click', generateRandomDescription);

    els.generateIpBtn.addEventListener('click', handleGenerateIp);
    els.regenerateIpBtn.addEventListener('click', handleRegenerateIp);

    if (els.ipCandidateGrid) {
      const focusCandidate = (event) => {
        const card = event.target.closest('[data-ai-candidate]');
        if (card) ipAiState.focused = Number(card.dataset.aiCandidate);
      };
      els.ipCandidateGrid.addEventListener('pointerover', focusCandidate);
      els.ipCandidateGrid.addEventListener('focusin', focusCandidate);
      els.ipCandidateGrid.addEventListener('click', (event) => {
        const card = event.target.closest('[data-ai-candidate]');
        if (!card || isBusy()) return;
        const index = Number(card.dataset.aiCandidate);
        selectAiIpCandidate(index);
      });
    }
    if (els.selectAllIpCandidates) {
      els.selectAllIpCandidates.addEventListener('click', selectAllAiIpCandidates);
    }
    if (els.ipVariantList) {
      els.ipVariantList.addEventListener('click', (event) => {
        const button = event.target.closest('[data-ip-variant]');
        if (button) switchActiveIp(button.dataset.ipVariant);
      });
    }
    if (els.regenerateIpCandidates) {
      els.regenerateIpCandidates.addEventListener('click', () => {
        if (isBusy()) return;
        const fillMissing = ipAiState.candidates.length > 0 && ipAiState.candidates.length < 3;
        generateAiIpCandidates({ fillMissing });
      });
    }
    if (els.optimizeIpCandidate) {
      els.optimizeIpCandidate.addEventListener('click', () => {
        if (!ipAiState.candidates.length || isBusy()) return;
        if (els.ipOptimizeForm) {
          els.ipOptimizeForm.hidden = false;
          if (els.ipOptimizePrompt) els.ipOptimizePrompt.focus();
        }
      });
    }
    if (els.ipOptimizeCancel) {
      els.ipOptimizeCancel.addEventListener('click', () => {
        if (els.ipOptimizeForm) els.ipOptimizeForm.hidden = true;
      });
    }
    if (els.ipOptimizeForm) {
      els.ipOptimizeForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!ipAiState.candidates.length || isBusy()) return;
        const refine = (els.ipOptimizePrompt.value || '').trim();
        if (!refine) {
          toast('先写一句想改的地方');
          return;
        }
        const candidateIndex = ipAiState.focused >= 0 ? ipAiState.focused : 0;
        const candidate = ipAiState.candidates[candidateIndex];
        if (!candidate) return;
        els.ipOptimizeForm.hidden = true;
        try {
          const reference = await fetchImageDataUrl(candidate.url);
          await generateAiIpCandidates({ reference, refine });
        } catch (error) {
          toast(`参考图读取失败：${error.message || '再试一次'}`);
        }
      });
    }
    if (els.aiIpName) {
      els.aiIpName.addEventListener('input', () => {
        if (!state.ip || state.ip.base !== 'ai') return;
        const oldDefault = `${state.ip.name}的日常`;
        const name = els.aiIpName.value.trim() || '新朋友';
        state.ip.name = name;
        if (state.ip.aiCharacter) {
          state.ip.aiCharacter.name = name;
          state.ip.aiCharacter.title = `${name} · AI 原创`;
        }
        els.ipName.textContent = name;
        renderIpVariants();
        if (!state.packName || state.packName === oldDefault) {
          state.packName = `${name}的日常`;
          if (els.packName) els.packName.value = state.packName;
          if (els.comboPackName) els.comboPackName.value = state.packName;
        }
        updateCover();
        markPackStale();
      });
    }

    els.renameIpBtn.addEventListener('click', () => {
      if (!state.ip || isBusy()) return;
      if (state.ip.base === 'ai' && els.aiIpName) {
        els.aiIpName.focus();
        els.aiIpName.select();
        return;
      }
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
      toast(state.mode === 'static' ? '静态高清图片将自动生成' : '动态高清短片将自动生成');
      queueCombosForCurrentMode();
    });

    if (els.comboBuilder) {
      els.comboBuilder.addEventListener('click', (event) => {
        const clear = event.target.closest('[data-combo-clear]');
        if (clear) {
          const kind = clear.dataset.comboClear;
          const key = kind === 'emotion' ? 'comboEmotion' : kind === 'action' ? 'comboAction' : 'comboCaption';
          state[key] = '';
          renderComboChips();
          renderComboSelection();
          renderVideoUi();
          renderImageUi();
          return;
        }
        const chip = event.target.closest('[data-combo-kind]');
        if (chip) {
          const kind = chip.dataset.comboKind;
          const value = chip.dataset.comboValue;
          const key = kind === 'emotion' ? 'comboEmotion' : kind === 'action' ? 'comboAction' : 'comboCaption';
          if (state[key] === value) return;
          state[key] = value;
          renderComboChips();
          renderComboSelection();
          // 组合一变，图片 / 短片面板的“本次生成”和生成按钮立刻跟着刷新。
          renderVideoUi();
          renderImageUi();
          return;
        }
        const add = event.target.closest('[data-combo-add]');
        if (add) {
          const kind = add.dataset.comboAdd;
          const selectedKey = kind === 'emotion' ? 'comboEmotion' : kind === 'action' ? 'comboAction' : 'comboCaption';
          const form = els.comboBuilder.querySelector(`[data-combo-custom="${kind}"]`);
          if (form) {
            form.hidden = false;
            const input = form.querySelector('input');
            if (input) input.focus();
          }
          return;
        }
        const cancel = event.target.closest('[data-combo-cancel]');
        if (cancel) {
          const form = cancel.closest('.combo-custom');
          if (form) form.hidden = true;
        }
      });

      els.comboBuilder.addEventListener('submit', (event) => {
        const form = event.target.closest('[data-combo-custom]');
        if (!form) return;
        event.preventDefault();
        const kind = form.dataset.comboCustom;
        const input = form.querySelector('input');
        const value = (input && input.value || '').trim();
        if (!value) {
          toast('先写一个自定义词');
          return;
        }
        const customKey = kind === 'emotion' ? 'customComboEmotions' : kind === 'action' ? 'customComboActions' : 'customComboCaptions';
        const stateKey = kind === 'emotion' ? 'comboEmotion' : kind === 'action' ? 'comboAction' : 'comboCaption';
        if (state.usedComboTags[kind] && state.usedComboTags[kind].has(value)) {
          toast('这个标签已经添加过组合，不能重复添加');
          return;
        }
        if (!comboOptions(kind).includes(value)) state[customKey].push(value);
        state[stateKey] = value;
        if (input) input.value = '';
        form.hidden = true;
        renderComboChips();
        renderComboSelection();
        renderVideoUi();
        renderImageUi();
      });
    }

    if (els.addComboBtn) els.addComboBtn.addEventListener('click', () => addCombo());

    if (els.comboList) {
      els.comboList.addEventListener('click', (event) => {
        const generate = event.target.closest('[data-generate-combo]');
        if (generate) {
          const index = Number(generate.dataset.generateCombo);
          const combo = state.combos[index];
          if (!combo) return;
          if (state.mode === 'dynamic') generateVideo(combo);
          else generateImage(combo);
          return;
        }
        const download = event.target.closest('[data-combo-download]');
        if (download) {
          const uid = download.dataset.comboDownload;
          if (state.mode === 'dynamic') {
            downloadOriginalVideoRecord(videoState.items.find((item) => item.uid === uid), download);
          } else {
            downloadImageRecord(imageState.items.find((item) => item.uid === uid));
          }
          return;
        }
        const remove = event.target.closest('[data-remove-combo]');
        if (!remove) return;
        removeCombo(Number(remove.dataset.removeCombo));
      });
    }
    if (els.comboPrev) {
      els.comboPrev.addEventListener('click', () => scrollToStep('mode'));
    }
    if (els.comboNext) {
      els.comboNext.addEventListener('click', () => {
        if (els.comboNext.disabled || state.generatingPack) return;
        generatePack();
      });
    }

    if (els.comboPackName) {
      els.comboPackName.addEventListener('input', () => {
        state.packName = els.comboPackName.value;
        if (els.packName) els.packName.value = state.packName;
        updateCover();
        markPackStale();
      });
    }

    if (els.comboOutputSize) {
      els.comboOutputSize.addEventListener('change', () => {
        state.outputSize = Number(els.comboOutputSize.value) || 1024;
        if (els.outputSize) els.outputSize.value = String(state.outputSize);
        updatePackUi();
        markPackStale();
      });
    }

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
      state.outputSize = Number(els.outputSize.value) || 1024;
      updatePackUi();
      markPackStale();
    });

    els.generatePackBtn.addEventListener('click', generatePack);
    els.downloadPackBtn.addEventListener('click', downloadPack);
    els.savePackBtn.addEventListener('click', savePack);
    els.regeneratePackBtn.addEventListener('click', () => {
      if (state.generatingPack) return;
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

    if (els.generateVideoBtn) els.generateVideoBtn.addEventListener('click', () => generateVideo());
    if (els.downloadVideoBtn) els.downloadVideoBtn.addEventListener('click', downloadVideo);
    if (els.downloadOriginalVideoBtn) els.downloadOriginalVideoBtn.addEventListener('click', downloadOriginalVideo);
    if (els.aiVideoHistoryGrid) {
      els.aiVideoHistoryGrid.addEventListener('click', (event) => {
        const download = event.target.closest('[data-video-download]');
        if (download) {
          downloadGeneratedVideo(download.dataset.videoDownload, download);
          return;
        }
        const original = event.target.closest('[data-video-original]');
        if (original) {
          downloadGeneratedOriginalVideo(original.dataset.videoOriginal, original);
          return;
        }
        const remove = event.target.closest('[data-video-remove]');
        if (remove) removeGeneratedVideo(remove.dataset.videoRemove);
      });
    }

    [els.aiVideoDuration, els.aiVideoResolution, els.aiImageSize, els.aiImageBackground]
      .filter(Boolean)
      .forEach((control) => control.addEventListener('change', renderComboSelection));
    if (els.generateImageBtn) els.generateImageBtn.addEventListener('click', () => generateImage());
    if (els.downloadImageBtn) els.downloadImageBtn.addEventListener('click', downloadImage);
    if (els.aiImageHistoryGrid) {
      els.aiImageHistoryGrid.addEventListener('click', (event) => {
        const download = event.target.closest('[data-image-download]');
        if (download) {
          downloadGeneratedImage(download.dataset.imageDownload);
          return;
        }
        const frame = event.target.closest('[data-image-frame]');
        if (frame) {
          useGeneratedImageAsFrame(frame.dataset.imageFrame, frame);
          return;
        }
        const remove = event.target.closest('[data-image-remove]');
        if (remove) removeGeneratedImage(remove.dataset.imageRemove);
      });
    }
    if (els.useImageAsFrameBtn) els.useImageAsFrameBtn.addEventListener('click', useImageAsFrame);
    if (els.clearVideoFrameBtn) els.clearVideoFrameBtn.addEventListener('click', clearVideoFrame);

    document.addEventListener('keydown', (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.key !== 'Enter') return;
      if (state.ip && state.mode) {
        event.preventDefault();
        generatePack();
      } else if (readyForIp() && !state.ip) {
        event.preventDefault();
        handleGenerateIp();
      }
    });
  }

  async function restoreRecreateIp(data) {
    if (!data || !data.characterName) throw new Error('缺少 IP 信息');
    const image = data.ipOriginal || data.ipImage || '';
    const requestedBase = data.characterId && DATA.characters[data.characterId] ? data.characterId : '';
    const useAiImage = !requestedBase || String(image).startsWith('data:image/') || String(image).startsWith('/api/image/');
    const style = primaryStyle() || { name: '手绘', id: 'hand', en: 'HAND', palette: ['#f9e5a6', '#f5c6cf', '#c6dcf1'] };
    let ip;
    if (useAiImage) {
      if (!image) throw new Error('没有可用的 IP 图片');
      ip = {
        base: 'ai',
        poseId: 'pose-1',
        name: data.characterName,
        aiImage: image,
        image,
        visual: 'hand',
        styleName: style.name,
        styleId: style.id || '',
        styleEn: style.en || 'HAND',
        palette: style.palette || ['#f9e5a6', '#f5c6cf', '#c6dcf1'],
        tags: Array.isArray(data.tags) ? data.tags.slice(0, 4) : [],
        tagline: data.tagline || '从我的创作继续做一套新表情。',
        custom: data.tagline || '',
        badge: 'AI · 二次创作',
        createdAt: Number(data.createdAt) || Date.now(),
        id: data.id || `ip-recreate-${Date.now().toString(36)}`,
      };
      ip.aiCharacter = makeAiCharacter(ip, image, style);
    } else {
      const baseChar = charById(requestedBase);
      ip = {
        base: requestedBase,
        poseId: baseChar.stickers[0] ? baseChar.stickers[0].id : 'pose-1',
        name: data.characterName,
        visual: 'hand',
        styleName: style.name,
        styleId: style.id || 'hand',
        styleEn: style.en || 'HAND',
        palette: baseChar.theme ? [baseChar.theme, '#f5c6cf', '#c6dcf1'] : (style.palette || []),
        tags: Array.isArray(data.tags) ? data.tags.slice(0, 4) : [],
        tagline: data.tagline || '从我的创作继续做一套新表情。',
        custom: data.tagline || '',
        badge: `${baseChar.no || 'ORIGINAL'} · 二次创作`,
        createdAt: Number(data.createdAt) || Date.now(),
        id: data.id || `ip-recreate-${Date.now().toString(36)}`,
      };
    }
    state.ip = ip;
    state.ipVariants = [ip];
    state.mode = null;
    state.result = null;
    state.packName = `${ip.name}的日常`;
    state.combos = [];
    state.comboEmotion = '';
    state.comboAction = '';
    state.comboCaption = '';
    if (els.packName) els.packName.value = state.packName;
    if (els.packCaptions) els.packCaptions.value = '';
    renderIp();
    resetVideoPanel();
    resetImagePanel();
    renderComboChips();
    syncComboState();
    syncUi();
    toast(`已带入「${ip.name}」，继续为它生成新表情`);
    setTimeout(() => scrollToStep('mode'), 300);
  }

  async function applyDeepLink() {
    const params = new URLSearchParams(window.location.search);

    if (params.get('recreate') === '1') {
      try {
        const raw = sessionStorage.getItem('moji.recreate.ip.v1');
        sessionStorage.removeItem('moji.recreate.ip.v1');
        if (raw) await restoreRecreateIp(JSON.parse(raw));
      } catch (error) {
        toast(`二次创作载入失败：${error.message || '请重新打开这个 IP'}`);
      }
      return false;
    }

    // 语音灵感室带入完整设定；autogenerate 只消费一次，避免刷新重复扣费。
    if (params.get('chat') === '1') {
      const theme = params.get('theme') || 'universal';
      if (theme === 'custom') {
        state.theme = 'custom';
        state.customTheme = (params.get('customTheme') || '灵感定制').slice(0, 12);
        els.customTheme.value = state.customTheme;
      } else {
        state.theme = topicById(theme) ? theme : 'universal';
        state.customTheme = '';
        els.customTheme.value = '';
      }

      state.styles = new Set();
      state.customStyles = [];
      const styles = (params.get('styles') || 'hand').split(',').map((item) => item.trim()).filter(Boolean);
      const customStyles = (params.get('customStyles') || '').split(',').map((item) => item.trim()).filter(Boolean);
      const seenStyles = new Set();
      [...styles, ...customStyles].slice(0, 5).forEach((name) => {
        if (seenStyles.has(name)) return;
        seenStyles.add(name);
        if (styleById(name)) state.styles.add(name);
        else state.customStyles.push(name.slice(0, 12));
      });
      if (!state.styles.size && !state.customStyles.length) state.styles.add('hand');

      const personalities = (params.get('personalities') || 'soft').split(',').map((item) => item.trim()).filter(Boolean);
      state.personalities = new Set(personalities.filter((id) => personalityById(id)).slice(0, 5));
      if (!state.personalities.size) state.personalities.add('soft');

      const entity = params.get('entity');
      state.entity = entityById(entity) ? entity : null;
      setIpDescription((params.get('description') || '').slice(0, DESC_MAX), false);
      renderCustomStyleList();
      syncUi();

      const confirmedImage = params.get('ipImage') || '';
      if (params.get('ipConfirmed') === '1' && confirmedImage) {
        try {
          const imageUrl = new URL(confirmedImage, window.location.href);
          const validPath = /^\/api\/image\/[a-f0-9]{8,64}\/file$/.test(imageUrl.pathname);
          if (imageUrl.origin !== window.location.origin || !validPath) throw new Error('确认形象地址无效');
          const ip = await buildAiIpFromCandidate({ url: imageUrl.href }, 0, 1);
          state.ipVariants = [ip];
          state.ip = ip;
          state.mode = null;
          state.result = null;
          state.packName = `${ip.name}的日常`;
          state.combos = [];
          state.comboEmotion = '';
          state.comboAction = '';
          state.comboCaption = '';
          if (els.packName) els.packName.value = state.packName;
          if (els.packCaptions) els.packCaptions.value = '';
          renderIp();
          renderComboChips();
          syncUi();
          toast('已带入你最终确认的 IP 形象，选择表情包形式后生成');
          setTimeout(() => scrollToStep('mode'), 350);
          return false;
        } catch (error) {
          toast(`确认形象载入失败：${error.message || '请重新确认'}`);
        }
      }

      const shouldGenerate = params.get('autogenerate') === '1';
      if (shouldGenerate && window.history && window.history.replaceState) {
        params.delete('autogenerate');
        const query = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
      }
      setTimeout(() => {
        toast(shouldGenerate ? '语音里的设定已填好，正在为你生成 IP 形象' : '语音里的设定已填好，可以继续调整后生成');
        scrollToStep('ip');
      }, 350);
      return shouldGenerate;
    }

    const character = params.get('character');
    if (!character || !DATA.characters[character]) return false;
    const presets = {
      maodan: { theme: 'work', entity: 'animal', style: 'hand', personality: 'soft' },
      mamie: { theme: 'study', entity: 'animal', style: 'watercolor', personality: 'sunny' },
      potato: { theme: 'roast', entity: 'food', style: 'pixel', personality: 'fierce' },
    };
    const preset = presets[character];
    if (!preset) return false;
    state.theme = preset.theme;
    state.entity = preset.entity;
    state.styles = new Set([preset.style]);
    state.personalities = new Set([preset.personality]);
    syncUi();
    setTimeout(() => {
      toast(`已按「${DATA.characters[character].name}」选好方向，直接生成 IP 形象吧`);
      scrollToStep('ip');
    }, 500);
    return false;
  }

  async function init() {
    renderTopics();
    renderStyles();
    renderPersonalities();
    renderEntities();
    renderIpReference();
    renderComboChips();
    renderComboSelection();
    els.packCaptions.value = state.captions;
    if (els.comboOutputSize) els.comboOutputSize.value = String(state.outputSize);
    els.packAmount.value = String(state.count);
    els.outputSize.value = String(state.outputSize);
    els.descCount.textContent = `0 / ${DESC_MAX}`;
    syncUi();
    bindEvents();
    const autoGenerateFromChat = await applyDeepLink();
    loadVideoConfig();
    loadImageConfig().then(() => {
      if (autoGenerateFromChat) handleGenerateIp();
    });
  }

  init().catch((error) => {
    toast(`页面初始化失败：${error.message || '请刷新重试'}`);
  });
})();
