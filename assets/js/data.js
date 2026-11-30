/* 1moji · shared content and character data */
window.MOJI = (function () {
  const sticker = (id, label, moods) => ({ id, label, moods, src: "" });

  const characters = {
    maodan: {
      id: "maodan",
      no: "01",
      name: "小毛蛋",
      latin: "MAODAN",
      title: "小毛蛋 · 打工人日常",
      subtitle: "打工人日常",
      tagline: "圆滚滚的身体里，装着一整个不想上班的灵魂。",
      description:
        "一只软乎乎、圆滚滚、每天只想躺平的小毛蛋。用它替你说出那些不好意思开口的摆烂心声：就这？先睡为敬。",
      note: "软乎乎 · 摆烂担当",
      color: "yellow",
      theme: "#F9E5A6",
      cover: "assets/img/covers/maodan.webp",
      avatar: "assets/img/stickers/maodan/happy.png",
      tags: ["软乎乎", "打工人", "摆烂"],
      count: 8,
      isNew: true,
      stickers: [
        sticker("smug", "就这？", ["无语"]),
        sticker("cry", "破防了", ["委屈"]),
        sticker("shocked", "啊？", ["懵圈"]),
        sticker("happy", "好耶！", ["开心"]),
        sticker("flat", "无语", ["无语", "摸鱼"]),
        sticker("sleep", "先睡为敬", ["摸鱼"]),
        sticker("nervous", "慌得一批", ["懵圈", "生气"]),
        sticker("angry", "炸毛了", ["生气"]),
      ],
      defaults: {
        开心: "好耶！",
        无语: "就这？",
        生气: "炸毛了",
        委屈: "破防了",
        摸鱼: "先睡为敬",
        懵圈: "啊？",
      },
    },
    mamie: {
      id: "mamie",
      no: "02",
      name: "马咩猪",
      latin: "MAMIE",
      title: "马咩猪 · 上学日记",
      subtitle: "上学日记",
      tagline: "小马不是独角兽！马咩猪的校园生存日记。",
      description:
        "早八、奶茶、写不完的作业和永远睡不够的课间。马咩猪走可爱校园路线，记录每一个学生党都懂的瞬间。",
      note: "校园 · 干饭担当",
      color: "pink",
      theme: "#F7D4DC",
      cover: "assets/img/covers/mamie.webp",
      avatar: "assets/img/stickers/mamie/boba.png",
      tags: ["校园", "干饭", "可爱"],
      count: 8,
      isNew: false,
      stickers: [
        sticker("hello", "本猪登场", ["开心"]),
        sticker("study", "早八魂", ["懵圈"]),
        sticker("yawn", "困到变形", ["委屈", "摸鱼"]),
        sticker("books", "书山有路", ["无语"]),
        sticker("boba", "奶茶续命", ["开心", "摸鱼"]),
        sticker("sleep", "已下线", ["摸鱼"]),
        sticker("full", "满分！", ["开心"]),
        sticker("homework", "作业写不完", ["生气", "无语"]),
      ],
      defaults: {
        开心: "满分！",
        无语: "书山有路",
        生气: "作业写不完",
        委屈: "困到变形",
        摸鱼: "已下线",
        懵圈: "早八魂",
      },
    },
    potato: {
      id: "potato",
      no: "03",
      name: "土豆地雷",
      latin: "POTATO",
      title: "土豆地雷 · 炸毛日常",
      subtitle: "炸毛日常",
      tagline: "一点就炸，但炸完还是会给你比心。",
      description:
        "致敬童年游戏里埋在土里的呆萌土豆地雷。看着凶巴巴，其实很好哄；炸完以后，还是会偷偷给你比个心。",
      note: "游戏 · 炸毛担当",
      color: "blue",
      theme: "#CBDDF3",
      cover: "assets/img/covers/potato.webp",
      avatar: "assets/img/stickers/potato/happy.png",
      tags: ["游戏", "炸毛", "反差萌"],
      count: 8,
      isNew: false,
      stickers: [
        sticker("angry", "一点就炸", ["生气"]),
        sticker("grumpy", "气鼓鼓", ["无语", "生气"]),
        sticker("blush", "嘿嘿", ["开心"]),
        sticker("cry", "委屈巴巴", ["委屈"]),
        sticker("shocked", "吓死宝宝", ["懵圈"]),
        sticker("surprised", "哦？", ["懵圈"]),
        sticker("happy", "比心", ["开心"]),
        sticker("sad", "蔫了", ["委屈", "摸鱼"]),
      ],
      defaults: {
        开心: "比心",
        无语: "气鼓鼓",
        生气: "一点就炸",
        委屈: "委屈巴巴",
        摸鱼: "蔫了",
        懵圈: "吓死宝宝",
      },
    },
  };

  // Add each sticker's file path once.
  Object.values(characters).forEach((character) => {
    character.stickers.forEach((s) => {
      s.src = `assets/img/stickers/${character.id}/${s.id}.png`;
    });
  });

  const clips = [
    { title: "小毛蛋 · 就这？", tag: "#无语", sticker: "smug" },
    { title: "小毛蛋 · 破防了", tag: "#委屈", sticker: "cry" },
    { title: "小毛蛋 · 啊？", tag: "#懵圈", sticker: "shocked" },
    { title: "小毛蛋 · 好耶！", tag: "#开心", sticker: "happy" },
    { title: "小毛蛋 · 无语", tag: "#摆烂", sticker: "flat" },
    { title: "小毛蛋 · 先睡为敬", tag: "#摸鱼", sticker: "sleep" },
    { title: "小毛蛋 · 慌得一批", tag: "#紧张", sticker: "nervous" },
    { title: "小毛蛋 · 炸毛了", tag: "#生气", sticker: "angry" },
  ];

  const moods = ["开心", "无语", "生气", "委屈", "摸鱼", "懵圈"];

  const presets = [
    "今天不想上班",
    "收到，马上摆烂",
    "好耶！",
    "啊？",
    "我裂开了",
    "晚安世界",
    "先睡为敬",
    "别惹我",
  ];

  const quotes = {
    开心: ["好耶，今天也赚到了！", "快乐已经满格。", "这件事我能笑一天。", "收到，立刻开心。"],
    无语: ["就这？", "你开心就好。", "我选择沉默。", "哦，是吗。"],
    生气: ["一点就炸。", "别惹我，我今天是地雷。", "气到冒烟。", "我需要冷静三分钟。"],
    委屈: ["不是我，真的不是我。", "眼泪自己掉下来了。", "可以抱抱我吗。", "我又做错什么了。"],
    摸鱼: ["先摸五分钟。", "人在工位，心在度假。", "忙，但不知道在忙什么。", "已下线，勿扰。"],
    懵圈: ["啊？", "等等，我脑子没转过来。", "什么情况。", "我是谁，我在哪。"],
  };

  return {
    characters,
    order: ["maodan", "mamie", "potato"],
    clips,
    moods,
    presets,
    quotes,
    totalStickers: 24,
  };
})();
