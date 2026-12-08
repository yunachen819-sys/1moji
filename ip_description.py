# -*- coding: utf-8 -*-
"""DeepSeek 随机 IP 描述：参数校验、随机设计签、避重与输出清洗。"""

import difflib
import json
import random
import re
import threading
import uuid
from collections import deque

DEFAULT_MODEL = "deepseek-v4.1-flash"
MAX_DESCRIPTION = 260
MAX_PREVIOUS_PROMPTS = 8
BASE_STYLE = "卡通贴纸表情包，粗轮廓，平涂，纯白背景"
FIXED_IMAGE_NEGATIVE_PROMPT = (
    "画面排除：任何已经存在的知名 IP、动漫角色、游戏角色、网红形象、现成表情包角色，"
    "以及这些角色的名称、标志性造型或高度近似设计；品牌 logo、文字、水印、额外角色、"
    "复杂场景、非纯白背景、渐变填色、写实或 3D 材质、细轮廓、肢体裁切、"
    "两个及以上角色、重复角色、双胞胎、镜像角色、克隆、角色设定图、三视图、多视图、拼图、多格画面。"
)

# 输出不命名词库并不等于获得法律意义上的原创保证；这里作为模型约束之外的第二道拦截。
COPYRIGHTED_TERMS = tuple(term.casefold().replace(" ", "") for term in (
    "迪士尼", "皮克斯", "漫威", "哈利波特", "星球大战", "宝可梦", "宠物小精灵", "神奇宝贝",
    "皮卡丘", "米老鼠", "米奇", "米妮", "唐老鸭", "高飞狗", "玲娜贝儿", "星黛露",
    "Hello Kitty", "凯蒂猫", "三丽鸥", "库洛米", "美乐蒂", "玉桂狗", "帕恰狗", "布丁狗",
    "哆啦A梦", "机器猫", "蜡笔小新", "海绵宝宝", "派大星", "章鱼哥", "蟹老板",
    "火影忍者", "漩涡鸣人", "海贼王", "航海王", "路飞", "龙珠", "鬼灭之刃", "咒术回战",
    "间谍过家家", "阿尼亚", " chiikawa", "吉伊卡哇", "乌萨奇", "初音未来", "洛天依",
    "奥特曼", "假面骑士", "铠甲勇士", "喜羊羊", "灰太狼", "熊出没", "熊大", "熊二", "猪猪侠", "奶龙",
    "超级玛丽", "超级马力欧", "马力欧", "马里奥", "路易吉", "塞尔达", "星之卡比",
    "王者荣耀", "英雄联盟", "原神", "崩坏星穹铁道", "蛋仔派对", "和平精英", "我的世界",
    "泡泡玛特", "LABUBU", "拉布布", "MOLLY", "DIMOO", "SKULLPANDA", " crybaby",
    "Loopy", "露比", "赞萌露比", "线条小狗", "黄油小熊", "小刘鸭", "小蓝和他的朋友",
    "长草颜团子", "乖巧宝宝", "阿狸", "兔斯基", "罗小黑", "吾皇", "巴扎黑", "非人哉",
    "懒蛋蛋", "蛋黄哥", "屁桃君", "悲伤蛙", "Pepe", "暴走漫画", "蘑菇头", "熊猫头",
    "熊本熊", "冰墩墩", "雪容融", "M&M", "小黄人", "史努比", "加菲猫", "蓝精灵",
    "小毛蛋", "马咩猪", "土豆地雷", "小猪佩奇", "佩奇", "粉红猪小妹", "乔治猪",
    "汪汪队", "超级飞侠", "巴啦啦小魔仙", "叶罗丽", "斗罗大陆", "叶罗丽精灵梦",
))

DESIGN_BANKS = {
    "expression": (
        "眼角下垂但嘴角偷偷上扬", "眉毛挑成一大一小", "鼓起一边脸颊眨眼", "眼睛弯成两道月牙",
        "抿嘴憋笑并挤出小梨涡", "睁圆眼睛愣住半秒", "半眯眼露出得意神情", "鼻尖轻皱故作严肃",
        "嘴角下撇却脸红", "困倦地耷拉眼皮", "惊讶时瞳孔变成小圆点", "认真皱眉又忍不住偷看",
        "开心得露出单颗小虎牙", "委屈地含着一点泪光", "淡定直视前方", "害羞地斜眼看向旁边",
    ),
    "action": (
        "踮脚把一片落叶举过头顶", "抱住自己的尾巴转半圈", "蹲在原地认真系松掉的鞋带",
        "用两只手笨拙地比出歪歪的爱心", "把身体缩成一团又探出脑袋", "踩着假想的小台阶向上够东西",
        "抱着迷你抱枕慢慢后仰", "原地小跳并让配饰慢半拍弹起", "侧着身子悄悄竖起大拇指",
        "趴下来用指尖推一颗小珠子", "双手托腮轻轻晃脚", "把一张空白便签贴在额头",
        "叉腰迈出夸张的一小步", "举起小拳头给自己打气", "抓着帽檐原地旋转", "弯腰捡起一颗小星星",
        "躲在自己的配饰后面探头", "手捧一朵小花深深吸气", "拍掉肩膀上的假想灰尘", "张开双臂保持摇摇晃晃的平衡",
    ),
    "accessory": (
        "斜挎一只迷你帆布包", "戴不对称的针织帽", "脖子上松松系着短围巾", "头戴折叠纸船帽",
        "背一个圆滚滚的透明小背包", "别着一枚叶片形发卡", "戴单边圆框眼镜", "穿一双颜色不同的小雨靴",
        "系着宽松夸张的小领结", "手腕套着布艺发圈", "戴露指毛线手套", "腰间挂着迷你钥匙扣",
        "披一件短款工装马甲", "背着卷成筒状的小野餐垫", "戴拼色棒球帽", "穿带大口袋的背带裤",
        "提一盏巴掌大的小灯", "抱一本没有文字的厚册子", "戴软塌塌的睡帽", "围一条窄窄的围裙",
    ),
    "detail": (
        "左脸颊有三颗排列成三角形的小雀斑", "耳朵尖使用与脚掌呼应的跳色", "尾巴末端像一颗小逗号",
        "头顶翘着一缕怎么都压不平的毛", "眉毛是两块圆润的小豆子", "肚子上有一块云朵形浅色斑",
        "两侧腮红采用不同大小", "鞋底印着原创的小波浪符号", "衣服口袋永远鼓鼓囊囊",
        "身体一侧有一颗很小的补丁", "头顶长出一对不对称小叶芽", "手指像柔软的糯米团",
        "后背有一条短促的锯齿形缝线", "鼻尖是一颗淡淡的心形", "耳朵内侧藏着细小圆点",
        "双脚比例夸张且外八", "额头有一枚月牙形浅色印记", "眼睛高光一圆一方",
    ),
    "silhouette": (
        "梨形小身体配大头和短手短脚", "圆角方块身体配极细短腿", "水滴形轮廓配夸张大耳朵",
        "低矮圆胖比例配几乎看不见的小脚", "上窄下宽的软团子轮廓", "豆荚形身体配小小圆脑袋",
        "头大身小且整体微微向右倾", "云朵般不规则但简洁的外轮廓", "倒三角身体配圆滚滚的头",
        "细长豆芽比例配一双大脚",
    ),
    "palette": (
        "奶油黄与雾霾蓝为主、珊瑚橙点缀", "豆绿与浅粉为主、深棕勾边", "香芋紫与奶白为主、薄荷绿点缀",
        "番茄红与燕麦色为主、墨蓝点缀", "海盐蓝与鹅黄为主、西瓜红点缀", "蜜桃粉与开心果绿为主",
        "南瓜橙与灰绿为主、奶油白点缀", "葡萄紫与青提绿为主、淡黄点缀", "可可棕与晴空蓝为主",
        "芥末黄与砖红为主、灰白点缀", "湖水绿与浅杏色为主、深蓝点缀", "樱花粉与牛仔蓝为主",
    ),
}

PERSONALITY_DESIGN_PROFILES = {
    "reserved": {
        "expression": (
            "嘴角保持平直并淡淡侧视", "半眯眼露出克制而自信的神情", "鼻尖轻皱故作严肃",
            "单侧眉毛微微上挑", "眼神冷静且只带一点笑意", "抿嘴露出欲言又止的神情",
        ),
        "action": (
            "叉腰迈出夸张的一小步", "侧着身子悄悄竖起大拇指", "拍掉肩膀上的假想灰尘",
            "抱着手臂微微抬起下巴", "用一根手指推了推配饰", "站定后帅气地压下帽檐",
        ),
    },
    "calm": {
        "expression": (
            "困倦地耷拉眼皮", "淡定直视前方", "眼睛半闭并轻轻抿嘴",
            "安静地看向一侧", "嘴角带一点放松的浅笑", "眼神放空并轻轻鼓起脸颊",
        ),
        "action": (
            "抱着迷你抱枕慢慢后仰", "双手托腮轻轻晃脚", "趴下来用指尖推一颗小珠子",
            "手捧一朵小花深深吸气", "把身体缩成一团又探出脑袋", "坐着整理膝盖上的空白便签",
        ),
    },
    "lively": {
        "expression": (
            "眼睛弯成两道月牙", "开心得露出单颗小虎牙", "睁圆眼睛露出兴奋神情",
            "眉毛挑成一大一小", "咧嘴笑并扬起眉毛", "眼睛发亮并张开嘴角",
        ),
        "action": (
            "踮脚把一片落叶举过头顶", "抱住自己的尾巴转半圈", "原地小跳并让配饰慢半拍弹起",
            "举起小拳头给自己打气", "抓着帽檐原地旋转", "弯腰捡起一颗小星星",
        ),
    },
    "gentle": {
        "expression": (
            "眼角下垂但嘴角偷偷上扬", "鼓起一边脸颊眨眼", "抿嘴憋笑并挤出小梨涡",
            "害羞地斜眼看向旁边", "嘴角下撇却脸红", "委屈地含着一点泪光",
        ),
        "action": (
            "用两只手笨拙地比出歪歪的爱心", "双手托腮轻轻晃脚", "手捧一朵小花深深吸气",
            "把一张空白便签贴在额头", "躲在自己的配饰后面探头", "抱着迷你抱枕慢慢后仰",
        ),
    },
}

PERSONALITY_PROFILE = {
    "软萌": "gentle", "酷飒": "reserved", "活泼": "lively", "乐天": "lively", "奶凶": "reserved",
    "傲娇": "reserved", "慵懒": "calm", "佛系": "calm", "腹黑": "reserved", "搞怪": "lively",
    "毒舌": "reserved", "安静": "calm", "疏离": "calm", "高冷": "reserved", "温柔": "gentle",
    "憨厚": "gentle", "沙雕": "lively", "元气": "lively", "萌甜": "gentle", "霸气": "reserved",
    "呆萌": "gentle", "外冷内热": "reserved", "松弛感": "calm", "疏离感": "calm",
    "灵动俏皮": "lively", "内敛宁静": "calm", "笨拙浪漫": "gentle", "温润清透": "gentle",
    "拽酷灵动": "reserved", "慵懒松弛": "calm", "清冷禁欲": "reserved", "软萌反差": "gentle",
    "率性直爽": "lively",
}

SYSTEM_PROMPT = """你是原创表情包 IP 的角色设定师。根据用户已选主题、风格、性格和本次随机设计签，设计一个全新的单角色画面。
只输出一段中文正向提示词，60—110 字，以“一个 / 一只 / 一颗 / 一朵等量词 + 角色本体”开头，只写角色本体、外貌、表情、一个小动作、配饰和辨识度细节。不要复述主题、风格、性格字段，不要写基础画风，后端会统一补齐。
必须严格贴合用户参数，把性格落到表情和动作上，把主题落到造型或小细节上，并以随机设计签为本次核心创意。用户已选快捷类型时，该类型是不可改变的硬性约束：人物必须是人类，动物必须是动物，植物必须是植物，食物必须是食物本体，物品必须是物品本体；开头量词、身体结构和动作都必须与类型完全一致，不能偷换成其他类型。若设计签与所选类型冲突，保留动作节奏并改写成符合本体结构的表达，不添加不合类型的肢体。
全部原创：不得生成、改写、融合或影射任何已经存在的知名 IP、动漫角色、游戏角色、网红形象、品牌角色、现成表情包角色；不得使用其名称、标志性配色、服装、配饰、道具、轮廓或识别特征。不要给角色起名字，不要模仿艺术家或现有角色画风。
只输出提示词本身，不输出角色名称列表、标题、序号、引号、Markdown、解释、分析、祝福语或负面提示词，不使用“不要”“禁止”“不得”“避免”等排除式表述。
随机令牌只用于触发变化，严禁输出随机令牌。近期结果仅用于避重，不复用其中的角色本体、动作、配饰与细节组合。"""


class DescriptionError(Exception):
    def __init__(self, status, code, message):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def _text(value, label, maximum=24, required=True):
    code = {"主题": "theme", "风格": "style", "性格": "personality", "类型": "entity"}.get(label, "text")
    if not isinstance(value, str):
        raise DescriptionError(400, "bad_request", "%s格式不正确" % label)
    value = re.sub(r"\s+", " ", value).strip()
    if required and not value:
        raise DescriptionError(400, "missing_%s" % code, "请先选择%s" % label)
    if len(value) > maximum:
        raise DescriptionError(400, "%s_too_long" % code, "%s不能超过 %d 字" % (label, maximum))
    return value


def _assert_original(text, input_value=False):
    compact = re.sub(r"\s+", "", text or "").casefold()
    for term in COPYRIGHTED_TERMS:
        if term.strip() and term.strip() in compact:
            if input_value:
                raise DescriptionError(400, "copyrighted_input", "输入内容不能包含现有 IP、角色或品牌名称，请改成原创设定")
            raise DescriptionError(502, "copyrighted_output", "模型结果包含现有角色或品牌名称")


def normalize_payload(payload):
    if not isinstance(payload, dict):
        raise DescriptionError(400, "bad_request", "缺少合法 JSON 请求体")
    if any(key in payload for key in ("apiKey", "api_key", "key", "TOKENHUB_TEXT_API_KEY")):
        raise DescriptionError(400, "browser_key_forbidden", "浏览器请求不能携带 API Key")
    theme = _text(payload.get("theme"), "主题")
    styles = payload.get("styles")
    personalities = payload.get("personalities")
    if not isinstance(styles, list) or not styles:
        raise DescriptionError(400, "missing_style", "请先选择风格")
    if not isinstance(personalities, list) or not personalities:
        raise DescriptionError(400, "missing_personality", "请先选择性格")
    if len(styles) > 5 or len(personalities) > 5:
        raise DescriptionError(400, "too_many_options", "风格和性格分别最多选择 5 个")
    styles = list(dict.fromkeys(_text(item, "风格") for item in styles))
    personalities = list(dict.fromkeys(_text(item, "性格") for item in personalities))
    entity = _text(payload.get("entity") or "", "类型", maximum=12, required=False)
    previous = payload.get("previousPrompts") or []
    if not isinstance(previous, list):
        raise DescriptionError(400, "bad_previous_prompts", "近期描述格式不正确")
    previous = [
        _text(item, "近期描述", maximum=MAX_DESCRIPTION, required=False)
        for item in previous[-MAX_PREVIOUS_PROMPTS:] if isinstance(item, str) and item.strip()
    ]
    _assert_original(" ".join([theme] + styles + personalities + [entity]), input_value=True)
    return {
        "theme": theme,
        "styles": styles,
        "personalities": personalities,
        "entity": entity,
        "previousPrompts": previous,
    }


def clean_model_idea(content):
    if not isinstance(content, str):
        raise DescriptionError(502, "invalid_model_output", "模型没有返回文本提示词")
    text = re.sub(r"<think>.*?</think>", "", content, flags=re.S | re.I).strip()
    text = re.sub(r"^```(?:text|plain|prompt|中文)?\s*", "", text, flags=re.I)
    text = re.sub(r"\s*```$", "", text).strip()
    text = re.sub(r"^(?:正向提示词|提示词|prompt|角色设计|原创角色|角色设定|IP\s*设计|IP\s*形象|设计描述|描述)\s*[:：]\s*", "", text, flags=re.I)
    text = re.sub(r"\s+", " ", text).strip().strip("“”\"' ")
    if not text:
        raise DescriptionError(502, "invalid_model_output", "模型没有返回有效提示词")
    if re.search(r"以下是|这是我|希望(?:你|您)|作为\s*AI|符合要求|说明\s*[:：]|分析\s*[:：]|注意\s*[:：]|备注\s*[:：]", text, re.I):
        raise DescriptionError(502, "invalid_model_output", "模型返回了额外说明")
    if re.search(r"负面提示词|negative\s*prompt|不要|禁止|不得|避免|请勿|严禁|不能|不包含|不包括|无文字|无水印|无背景|无阴影|无渐变", text, re.I):
        raise DescriptionError(502, "negative_prompt_output", "模型返回了负面提示词")
    if re.search(r"名叫|名为|叫做|名字是|叫", text):
        raise DescriptionError(502, "named_character_output", "模型不应给角色起名")
    if not re.match(r"^(?:一个|一只|一颗|一棵|一朵|一块|一条|一枚|一团|一株|一根|一盏|一张)", text):
        raise DescriptionError(502, "invalid_model_output", "提示词必须以单个角色本体开头")
    _assert_original(text)
    if len(text) > 220:
        raise DescriptionError(502, "model_output_too_long", "模型返回的描述过长")
    return text


def compose_prompt(options, idea):
    entity = "%s" % options["entity"] if options["entity"] else ""
    prefix = "全新原创%s角色，贴合%s主题，%s风格，%s性格" % (
        entity,
        options["theme"],
        "、".join(options["styles"]),
        "、".join(options["personalities"]),
    )
    suffix = "；" + BASE_STYLE + "。"
    idea = idea.strip().strip("，,；;。")
    budget = MAX_DESCRIPTION - len(prefix) - len(suffix) - 1
    if budget < 24:
        raise DescriptionError(400, "options_too_long", "主题、风格和性格的总长度太长，请精简后再试")
    if len(idea) > budget:
        shortened = idea[:budget]
        punctuation = max(shortened.rfind("，"), shortened.rfind("；"), shortened.rfind("。"))
        if punctuation >= max(24, int(budget * 0.65)):
            shortened = shortened[:punctuation]
        idea = shortened.rstrip("，,；;。")
    return "%s；%s%s" % (prefix, idea, suffix)


def validate_image_prompt(prompt):
    """即使用户手动编辑过描述，白底 IP 生图前也重新执行角色 / 品牌名拦截。"""
    _assert_original(prompt, input_value=True)


def append_fixed_negative_prompt(prompt, maximum=600):
    """Seedream 无独立 negative_prompt 字段，固定排除项在后端拼入自然语言提示词。"""
    prompt = str(prompt or "").strip().rstrip("。")
    suffix = "。" + FIXED_IMAGE_NEGATIVE_PROMPT
    if len(prompt) + len(suffix) > maximum:
        raise DescriptionError(400, "ip_prompt_too_long", "IP 正向提示词过长，请精简描述后再生成")
    return prompt + suffix


class DescriptionGenerator:
    def __init__(self, chat_completion, model=DEFAULT_MODEL, history_limit=16, rng=None):
        self.chat_completion = chat_completion
        self.model = model
        self.history = deque(maxlen=history_limit)
        self.history_lock = threading.Lock()
        self.random = rng or random.SystemRandom()

    def _design_seed(self, options):
        profile = PERSONALITY_PROFILE.get(options["personalities"][0])
        overrides = PERSONALITY_DESIGN_PROFILES.get(profile, {})
        return {
            kind: self.random.choice(overrides.get(kind, values))
            for kind, values in DESIGN_BANKS.items()
        }

    def _history_snapshot(self):
        with self.history_lock:
            return list(self.history)

    @staticmethod
    def _duplicate(idea, prompt, history, client_previous):
        for item in history:
            if idea == item["idea"] or difflib.SequenceMatcher(None, idea, item["idea"]).ratio() >= 0.88:
                return True
        normalized = re.sub(r"\s+", "", prompt)
        for old in client_previous:
            old_normalized = re.sub(r"\s+", "", old)
            if normalized == old_normalized or difflib.SequenceMatcher(None, normalized, old_normalized).ratio() >= 0.92:
                return True
        return False

    def _messages(self, options, seed, history, rejected=""):
        recent = []
        for item in history + [{"prompt": value} for value in options["previousPrompts"]]:
            if item["prompt"] not in recent:
                recent.append(item["prompt"])
        user_data = {
            "用户已选": {
                "主题": options["theme"],
                "风格": options["styles"],
                "性格": options["personalities"],
                "类型（可选）": options["entity"] or "不限，由你原创设计",
            },
            "本次随机设计签（必须使用）": {
                "表情": seed["expression"],
                "小动作": seed["action"],
                "配饰": seed["accessory"],
                "小细节": seed["detail"],
                "轮廓": seed["silhouette"],
                "配色": seed["palette"],
                "随机令牌（禁止输出）": uuid.uuid4().hex,
            },
            "近期结果（仅用于避重）": recent[-6:],
        }
        if rejected:
            user_data["上一次结果雷同或不合规，必须彻底换创意"] = rejected[-MAX_DESCRIPTION:]
        return [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": json.dumps(user_data, ensure_ascii=False)},
        ]

    def generate(self, payload):
        options = normalize_payload(payload)
        rejection = ""
        for _attempt in range(2):
            history = self._history_snapshot()
            seed = self._design_seed(options)
            request = {
                "model": self.model,
                "messages": self._messages(options, seed, history, rejection),
                "temperature": 1.25,
                "top_p": 0.95,
                "max_tokens": 512,
                # 该模型默认开启深度思考；短提示词任务显式关闭，避免推理占满输出额度。
                "thinking": {"type": "disabled"},
                "stream": False,
            }
            data = self.chat_completion(request)
            try:
                choices = data.get("choices") if isinstance(data, dict) else None
                message = choices[0].get("message") if choices else None
                content = message.get("content") if isinstance(message, dict) else None
                idea = clean_model_idea(content)
                prompt = compose_prompt(options, idea)
                # 网络请求完成后，在同一临界区内复查最新历史并写入，避免并发接受相同结果。
                with self.history_lock:
                    latest_history = list(self.history)
                    if self._duplicate(idea, prompt, latest_history, options["previousPrompts"]):
                        raise DescriptionError(502, "repeated_output", "模型结果与近期描述雷同")
                    self.history.append({"idea": idea, "prompt": prompt})
            except DescriptionError as exc:
                if exc.status != 502:
                    raise
                rejection = getattr(exc, "message", "结果不合规")
                continue
            return {
                "prompt": prompt,
                "model": data.get("model") or self.model,
                "requestId": data.get("request_id"),
            }
        raise DescriptionError(502, "model_output_rejected", "这次灵感撞车了，请再点一次随机生成")
