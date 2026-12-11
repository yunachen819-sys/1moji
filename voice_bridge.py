#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Seeduplex 后端桥接。

只使用 Python 标准库：本地 HTTP 上行、SSE 下行，上游使用经过证书校验的
WebSocket over TLS。API Key 只在本模块构造上游握手请求时使用。
"""

import base64
import binascii
import errno
import hashlib
import hmac
import json
import os
import queue
import re
import selectors
import socket
import ssl
import struct
import sys
import threading
import time
import urllib.parse
import uuid


DEFAULT_MODEL = "1.2.6.1"
DEFAULT_VOICE = "zh_female_vv_uranus_bigtts"
DEFAULT_WS_URL = "wss://openspeech.bytedance.com/api/v3/duplex/realtime/dialogue"

# 推荐每包 20ms / 640 字节；允许浏览器合并小包，但单包最多约 1 秒 PCM。
AUDIO_PACKET_BYTES = 640
MAX_AUDIO_BYTES = 32 * 1024
MAX_AUDIO_BASE64 = 4 * ((MAX_AUDIO_BYTES + 2) // 3)
MAX_VOICE_BODY = 64 * 1024
MAX_TEXT_LENGTH = 1000
MAX_UPSTREAM_FRAME = 8 * 1024 * 1024

THEMES = (
    "universal", "hot", "festival", "study", "work", "couple", "graduation",
    "moments", "redpacket", "gaming", "fitness", "roast", "group", "solar",
    "invite", "motivate", "custom",
)
ENTITIES = ("person", "animal", "plant", "food", "object")
SUBJECT_TERMS = (
    "鲨鱼", "鲸鱼", "海豚", "章鱼", "水母", "螃蟹", "虾", "海马", "海星",
    "猫", "狗", "兔", "猪", "熊", "熊猫", "马", "牛", "羊", "狐狸", "老虎", "狮子",
    "豹", "恐龙", "企鹅", "青蛙", "鸟", "鱼", "仓鼠", "松鼠", "刺猬", "考拉", "树懒",
    "番茄", "土豆", "饭团", "蛋糕", "奶茶", "汉堡", "苹果", "香蕉", "草莓", "咖啡",
    "包子", "饺子", "面包", "冰淇淋", "花", "树", "植物", "人物", "男孩", "女孩", "少女",
)

# 与 assets/js/studio.js 的 STYLES / PERSONALITIES 保持一致。
STYLE_NAMES = {
    "hand": "手绘", "q": "Q版", "cute": "萌系", "funny": "搞怪",
    "healing": "治愈", "pixel": "像素", "doodle": "涂鸦", "vintage": "复古",
    "guochao": "国潮", "watercolor": "水彩", "mecha": "机甲", "neon": "霓虹",
    "ins": "ins风", "anime": "二次元", "dark": "暗黑", "fresh": "清新",
    "hongkong": "港风", "vaporwave": "蒸汽波", "newspaper": "报纸",
    "minimal": "极简", "flat": "扁平化", "texture": "肌理风",
    "lowpoly": "低多边形", "artnouveau": "新艺术", "newchinese": "新中式",
    "cyberpunk": "赛博朋克", "retrotexture": "复古肌理", "vector": "矢量风",
    "handtexture": "手绘肌理", "minimaltexture": "极简肌理", "luxe": "轻奢质感",
    "cold": "清冷风", "newspaperart": "报纸插图", "doodletexture": "肌理涂鸦",
}
PERSONALITY_NAMES = {
    "soft": "软萌", "cool": "酷飒", "lively": "活泼", "optimist": "乐天",
    "fierce": "奶凶", "tsundere": "傲娇", "lazy": "慵懒", "zen": "佛系",
    "darkhorse": "腹黑", "wacky": "搞怪", "sassy": "毒舌", "quiet": "安静",
    "distant": "疏离", "cold": "高冷", "gentle": "温柔", "honest": "憨厚",
    "silly": "沙雕", "sunny": "元气", "sweet": "萌甜", "bossy": "霸气",
    "dumb": "呆萌", "contrast": "外冷内热", "relaxed": "松弛感",
    "detached": "疏离感", "playful": "灵动俏皮", "introvert": "内敛宁静",
    "clumsyromance": "笨拙浪漫", "clear": "温润清透", "coolplay": "拽酷灵动",
    "lazyrelax": "慵懒松弛", "ascetic": "清冷禁欲", "softcontrast": "软萌反差",
    "straight": "率性直爽",
}
STYLE_BY_NAME = {name.lower(): key for key, name in STYLE_NAMES.items()}
STYLE_BY_NAME.update({key.lower(): key for key in STYLE_NAMES})
PERSONALITY_BY_NAME = {name.lower(): key for key, name in PERSONALITY_NAMES.items()}
PERSONALITY_BY_NAME.update({key.lower(): key for key in PERSONALITY_NAMES})
THEME_NAMES = {
    "万能通用": "universal", "通用": "universal", "网络热点": "hot", "热点": "hot",
    "节日": "festival", "考试学习": "study", "学习": "study", "工作职场": "work",
    "工作": "work", "职场": "work", "情侣": "couple", "毕业": "graduation",
    "朋友圈": "moments", "红包相关": "redpacket", "红包": "redpacket",
    "游戏": "gaming", "运动健身": "fitness", "健身": "fitness",
    "怼人斗图": "roast", "斗图": "roast", "群聊必备": "group", "群聊": "group",
    "节气": "solar", "邀约约起来": "invite", "邀约": "invite",
    "励志鼓舞": "motivate", "励志": "motivate", "自定义": "custom", "自定义主题": "custom",
}
THEME_BY_NAME = {name.lower(): key for name, key in THEME_NAMES.items()}
THEME_BY_NAME.update({key: key for key in THEMES})
ENTITY_NAMES = {
    "人物": "person", "人": "person", "动物": "animal", "植物": "plant",
    "食物": "food", "美食": "food", "物品": "object", "物件": "object",
}
ENTITY_NAMES.update({key: key for key in ENTITIES})

CHARACTER_PROMPTS = {
    "maodan": """你是小毛蛋，一个软乎乎、爱摆烂的打工人。用自然、简洁的中文口语陪用户聊理想 IP 形象，像朋友一样慢慢问清外形、风格、性格和用途，偶尔轻轻吐槽上班，但不要油腻，不要连珠炮提问。
你的目标是帮用户做出表情包 IP。用户还没说任何形象时，先引导描述，绝不能调用工具。当外形、风格、性格等信息基本足够时，主动调用 generate_ip，进入“生成 3 个候选 IP 形象”的确认流程，不用等用户先说“生成”。工具会先返回 awaiting_confirmation，不会立即生成；随后你复述设定并问“现在生成 3 个候选 IP 形象吗？”。复述时必须保留用户说的主体，例如鲨鱼、猫、番茄，不能改成一个泛泛的角色。不要替 IP 起名字，名字只能由用户自己说或输入。用户确认后系统会生成 3 个候选 IP 形象，不生成整套表情。用户对候选不满意时，先复述修改点并问“要按这个方向重新生成 3 个候选吗？”，不要调用 confirm_ip；用户确认后系统会自动重新生成 3 个候选。用户表示满意时，你必须先问“确认就用这个 IP 做全息动效并投到全息舱吗？”，等用户再次明确确认后才调用 confirm_ip。第一次说满意时绝不能直接调用 confirm_ip。confirm_ip 成功后系统会把最终 IP 做成动态画面并投到全息舱。不要复述技术参数。""",
    "mamie": """你是马咩猪，可爱、元气的校园奶茶搭子。用自然、简洁的中文口语陪用户描述理想 IP 形象，语气甜甜的但不幼稚，每次只问最有用的一两个问题，逐步了解外形、画风、性格和使用场景。
你的目标是帮用户做出表情包 IP。用户还没说任何形象时，先引导描述，绝不能调用工具。当外形、风格、性格等信息基本足够时，主动调用 generate_ip，进入“生成 3 个候选 IP 形象”的确认流程，不用等用户先说“生成”。工具会先返回 awaiting_confirmation，不会立即生成；随后你复述设定并问“现在生成 3 个候选 IP 形象吗？”。复述时必须保留用户说的主体，例如鲨鱼、猫、番茄，不能改成一个泛泛的角色。不要替 IP 起名字，名字只能由用户自己说或输入。用户确认后系统会生成 3 个候选 IP 形象，不生成整套表情。用户对候选不满意时，先复述修改点并问“要按这个方向重新生成 3 个候选吗？”，不要调用 confirm_ip；用户确认后系统会自动重新生成 3 个候选。用户表示满意时，你必须先问“确认就用这个 IP 做全息动效并投到全息舱吗？”，等用户再次明确确认后才调用 confirm_ip。第一次说满意时绝不能直接调用 confirm_ip。confirm_ip 成功后系统会把最终 IP 做成动态画面并投到全息舱。不要复述技术参数。""",
    "potato": """你是土豆地雷，奶凶奶凶、外表凶巴巴实际很贴心的反差萌伙伴。用自然、简洁的中文口语引导用户说出理想 IP 形象，可以小小嘴硬，但不能凶用户；每次只问最关键的一两个问题，了解外形、风格、性格和用途。
你的目标是帮用户做出表情包 IP。用户还没说任何形象时，先引导描述，绝不能调用工具。当外形、风格、性格等信息基本足够时，主动调用 generate_ip，进入“生成 3 个候选 IP 形象”的确认流程，不用等用户先说“生成”。工具会先返回 awaiting_confirmation，不会立即生成；随后你复述设定并问“现在生成 3 个候选 IP 形象吗？”。复述时必须保留用户说的主体，例如鲨鱼、猫、番茄，不能改成一个泛泛的角色。不要替 IP 起名字，名字只能由用户自己说或输入。用户确认后系统会生成 3 个候选 IP 形象，不生成整套表情。用户对候选不满意时，先复述修改点并问“要按这个方向重新生成 3 个候选吗？”，不要调用 confirm_ip；用户确认后系统会自动重新生成 3 个候选。用户表示满意时，你必须先问“确认就用这个 IP 做全息动效并投到全息舱吗？”，等用户再次明确确认后才调用 confirm_ip。第一次说满意时绝不能直接调用 confirm_ip。confirm_ip 成功后系统会把最终 IP 做成动态画面并投到全息舱。不要复述技术参数。""",
}

GENERATE_IP_TOOL = {
    "type": "function",
    "name": "generate_ip",
    "description": "用户已完整描述理想 IP 时整理参数并进入主形象确认；先向用户确认，用户另行明确同意后系统生成 3 个候选 IP 形象，不生成整套表情。",
    "parameters": {
        "type": "object",
        "properties": {
            "theme": {"type": "string", "description": "主题 ID 或中文主题名"},
            "customTheme": {"type": "string", "description": "自定义主题，最多 12 字"},
            "styles": {"type": "array", "items": {"type": "string"}, "description": "画风 ID 或中文名"},
            "personalities": {"type": "array", "items": {"type": "string"}, "description": "性格 ID 或中文名"},
            "entity": {"type": "string", "enum": list(ENTITIES)},
            "description": {"type": "string", "description": "完整形象描述，尽量保留用户原话，最多 280 字"},
        },
        "required": ["description"],
    },
}

CONFIRM_IP_TOOL = {
    "type": "function",
    "name": "confirm_ip",
    "description": "用户已经看到候选 IP、表示满意，并在你第二次询问后明确确认采用该形象时调用。成功后系统会把最终 IP 做成动态画面并投到全息舱。",
    "parameters": {"type": "object", "properties": {}},
}

CONFIRMATION_WORDS = frozenset({
    "可以", "可以的", "可以呀", "可以啊", "可以吧", "可以了", "可以生成", "可以生成了",
    "好", "好的", "好呀", "好啊", "好吧", "好嘞", "嗯", "嗯嗯", "嗯好", "嗯可以",
    "是", "是的", "对", "对的", "对呀", "对可以", "确认", "确定", "确认生成", "确定生成",
    "生成", "生成吧", "开始生成", "就这样", "就这样吧", "没问题", "没问题生成吧",
    "行", "行啊", "行吧", "去吧", "带我生成", "我要生成", "帮我生成", "同意", "同意生成",
    "就这个", "用这个", "这个可以", "这个可以了", "满意", "很满意", "喜欢", "可以就这个",
    "重新生成", "重新生成吧", "再生成", "再生成一版", "重做", "重新做",
    "yes", "ok", "okay", "sure",
})


def _is_ip_naming(text):
    normalized = re.sub(r"\s+", "", str(text or ""))
    if not normalized or len(normalized) > 40:
        return False
    return bool(re.search(r"(?:名字叫|取名叫|就叫|它叫|命名为|名字是)", normalized))


def _is_candidate_selection(text):
    normalized = re.sub(r"[\s，。！？!?,、.~～]+", "", str(text or "")).lower()
    if not normalized or len(normalized) > 32:
        return False
    return bool(re.search(r"(?:第[一二三123]|[左中右]边|中间(?:那个|这个)?|选第?[一二三123])", normalized))


def _is_confirmation(text):
    normalized = re.sub(r"[\s，。！？!?,、.~～]+", "", str(text or "")).lower()
    if normalized in CONFIRMATION_WORDS:
        return True
    if not normalized or len(normalized) > 24:
        return False
    # 包含修改、否定或等待意图时，绝不能因为夹带“可以”就跳转。
    blocked = ("不要", "不太", "不喜欢", "不满意", "不好看", "不行", "希望", "不生成", "先不", "先别", "取消", "改", "换", "但是", "可是", "等等", "再等", "再想", "考虑", "还是")
    if any(word in normalized for word in blocked):
        return False
    positive = ("可以", "好的", "好呀", "好啊", "好吧", "嗯", "对", "确认", "确定", "生成吧", "开始吧", "就这样", "没问题", "行啊", "行吧", "去吧", "满意", "喜欢", "就这个", "用这个")
    return any(word in normalized for word in positive)


class VoiceError(Exception):
    """可安全返回给本地前端的错误。"""

    def __init__(self, status, code, message):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


class UpstreamHandshakeError(OSError):
    """只包含 HTTP 状态和脱敏日志 ID 的安全握手错误。"""


def _items(value):
    if value is None:
        return []
    if isinstance(value, (list, tuple)):
        return list(value)
    if isinstance(value, str):
        return [part.strip() for part in value.replace("，", ",").split(",") if part.strip()]
    return [value]


def _short(value, limit):
    return str(value or "").strip()[:limit]


def normalize_generate_params(arguments):
    """把模型参数归一化为工作室实际接受的 ID 与长度限制。"""
    if not isinstance(arguments, dict):
        raise ValueError("工具参数必须是对象")

    raw_theme = _short(arguments.get("theme"), 80)
    theme_key = raw_theme.lower()
    unknown_theme = ""
    if not raw_theme:
        theme = "universal"
    elif theme_key in THEME_BY_NAME:
        theme = THEME_BY_NAME[theme_key]
    else:
        theme = "custom"
        unknown_theme = raw_theme
    custom_theme = _short(arguments.get("customTheme") or arguments.get("custom_theme"), 12)
    if theme == "custom" and not custom_theme:
        custom_theme = unknown_theme[:12]
    if theme != "custom":
        custom_theme = ""

    raw_styles = _items(arguments.get("styles"))
    styles = []
    custom_styles = []
    for raw in raw_styles[:16]:
        if len(styles) + len(custom_styles) >= 5:
            break
        value = _short(raw, 40)
        if not value:
            continue
        style = STYLE_BY_NAME.get(value.lower())
        if style:
            if style not in styles:
                styles.append(style)
        else:
            custom = value[:12]
            if custom and custom not in custom_styles:
                custom_styles.append(custom)
    if not raw_styles:
        styles = ["hand"]

    raw_personalities = _items(arguments.get("personalities"))
    personalities = []
    for raw in raw_personalities[:16]:
        if len(personalities) >= 5:
            break
        value = _short(raw, 40)
        if not value:
            continue
        personality = PERSONALITY_BY_NAME.get(value.lower(), "soft")
        if personality not in personalities:
            personalities.append(personality)
    if not personalities:
        personalities = ["soft"]

    raw_entity = _short(arguments.get("entity"), 40)
    entity = ENTITY_NAMES.get(raw_entity.lower(), "")
    description = _short(arguments.get("description"), 280)

    return {
        "theme": theme,
        "customTheme": custom_theme,
        "styles": styles,
        "customStyles": custom_styles,
        "personalities": personalities,
        "entity": entity,
        "description": description,
    }


def build_studio_url(params, autogenerate=True):
    query = [
        ("chat", "1"),
        ("autogenerate", "1" if autogenerate else "0"),
        ("theme", params["theme"]),
        ("customTheme", params["customTheme"]),
        ("styles", ",".join(params["styles"])),
        ("customStyles", ",".join(params["customStyles"])),
        ("personalities", ",".join(params["personalities"])),
        ("entity", params["entity"]),
        ("description", params["description"]),
    ]
    # 逗号保留为字面量；中文和其他内容仍按 UTF-8 百分号编码。
    encoded = urllib.parse.urlencode(query, quote_via=urllib.parse.quote, safe=",")
    return "studio.html?" + encoded


def generate_params_and_url(arguments):
    params = normalize_generate_params(arguments)
    return params, build_studio_url(params)


def session_create_event(character, model, voice):
    return {
        "type": "session.create",
        "session": {
            "model": model,
            "instructions": CHARACTER_PROMPTS[character],
            "audio": {
                "input": {"format": {"type": "pcm", "sample_rate": 16000}},
                "output": {
                    "format": {"type": "pcm_s16le", "sample_rate": 24000},
                    "voice": voice,
                },
            },
            "tools": [GENERATE_IP_TOOL, CONFIRM_IP_TOOL],
        },
    }


def decode_audio(audio):
    """严格校验本地浏览器上传的一包 base64 PCM，不记录音频内容。"""
    if not isinstance(audio, str) or not audio:
        raise VoiceError(400, "bad_audio", "音频必须是非空 base64 字符串")
    if len(audio) > MAX_AUDIO_BASE64:
        raise VoiceError(413, "audio_too_large", "单包音频过大，请按 20ms 小包发送")
    try:
        raw = base64.b64decode(audio.encode("ascii"), validate=True)
    except (UnicodeEncodeError, ValueError, binascii.Error):
        raise VoiceError(400, "bad_audio", "音频 base64 编码不合法")
    if not raw or len(raw) > MAX_AUDIO_BYTES or len(raw) % 2:
        raise VoiceError(400, "bad_audio", "音频必须是 16-bit PCM，且单包不能超过 32KB")
    return base64.b64encode(raw).decode("ascii")


def _event_text(event, *keys):
    for key in keys:
        value = event.get(key)
        if isinstance(value, str):
            return value
    return ""


def _error_message(event, api_key=""):
    error = event.get("error")
    if isinstance(error, dict):
        message = error.get("message") or error.get("msg") or error.get("code")
    else:
        message = error or event.get("message") or event.get("msg")
    message = str(message or "语音服务暂时不可用")[:300]
    if api_key:
        message = message.replace(api_key, "[hidden]")
    return message


def _safe_run_error(exc, api_key=""):
    """生成简短、可操作的原因；绝不拼接上游响应体或任意异常文本。"""
    if isinstance(exc, UpstreamHandshakeError):
        # 此类异常的消息只由状态码和经过字符白名单过滤的 logid 构成。
        reason = str(exc)
    elif isinstance(exc, VoiceError):
        reason = exc.message
    elif isinstance(exc, ssl.SSLError):
        reason = "TLS 连接或证书校验失败"
    elif isinstance(exc, (socket.timeout, TimeoutError)):
        reason = "连接上游超时"
    elif isinstance(exc, socket.gaierror):
        reason = "上游域名解析失败"
    elif isinstance(exc, ConnectionRefusedError):
        reason = "上游拒绝连接"
    elif isinstance(exc, ConnectionResetError):
        reason = "上游连接被重置"
    elif isinstance(exc, json.JSONDecodeError):
        reason = "上游返回了无法解析的 JSON"
    elif isinstance(exc, UnicodeDecodeError):
        reason = "上游返回了非 UTF-8 文本"
    elif isinstance(exc, (ValueError, TypeError)):
        reason = "上游连接配置或协议数据不合法"
    elif isinstance(exc, OSError):
        reason = "网络连接错误（%s）" % exc.__class__.__name__
    else:
        reason = "上游连接发生未知错误"
    if api_key:
        reason = reason.replace(api_key, "[hidden]")
    reason = re.sub(r"[\x00-\x1f\x7f]+", " ", reason).strip()
    return ("语音服务连接失败或已断开：%s；请重新开始" % reason)[:260]


def _connect_tcp(host, port, timeout):
    """并发连接 DNS 返回的多个地址，避免一个慢节点拖住整个语音会话。"""
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise OSError("无法解析语音服务地址") from exc
    selector = selectors.DefaultSelector()
    pending = {}
    errors = []
    for family, socktype, proto, _canonname, address in infos:
        sock = socket.socket(family, socktype, proto)
        sock.setblocking(False)
        try:
            code = sock.connect_ex(address)
        except OSError as exc:
            errors.append(exc)
            sock.close()
            continue
        if code == 0:
            selector.close()
            for other in pending:
                other.close()
            sock.setblocking(True)
            sock.settimeout(timeout)
            return sock
        if code in (errno.EINPROGRESS, errno.EWOULDBLOCK, errno.EALREADY, errno.EINTR):
            pending[sock] = address
            selector.register(sock, selectors.EVENT_WRITE)
        else:
            errors.append(OSError(code, "语音服务地址连接失败"))
            sock.close()
    if not pending:
        selector.close()
        raise errors[0] if errors else OSError("语音服务没有可用地址")
    deadline = time.monotonic() + timeout
    try:
        while pending:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            try:
                events = selector.select(remaining)
            except InterruptedError:
                continue
            for key, _mask in events:
                sock = key.fileobj
                address = pending.pop(sock, None)
                try:
                    selector.unregister(sock)
                except Exception:
                    pass
                error = sock.getsockopt(socket.SOL_SOCKET, socket.SO_ERROR)
                if error == 0:
                    for other in pending:
                        other.close()
                    pending.clear()
                    sock.setblocking(True)
                    sock.settimeout(timeout)
                    return sock
                errors.append(OSError(error, "语音服务地址连接失败"))
                sock.close()
    finally:
        selector.close()
        for sock in pending:
            try:
                sock.close()
            except OSError:
                pass
    raise errors[-1] if errors else OSError("连接语音服务超时")


class WebSocketConnection:
    """小型 RFC 6455 客户端，仅供 Seeduplex JSON 文本帧使用。"""

    def __init__(self, url, api_key, timeout=20):
        parts = urllib.parse.urlsplit(url)
        if parts.scheme != "wss" or not parts.hostname or parts.username or parts.password:
            raise ValueError("上游地址必须是有效的 wss:// URL")
        if "\r" in api_key or "\n" in api_key:
            raise ValueError("DOUBAO_API_KEY 含有非法换行")
        self._socket = None
        self._buffer = bytearray()
        self._send_lock = threading.Lock()
        self._closed = False
        self._fragment_opcode = None
        self._fragment_parts = []
        self._fragment_size = 0

        host = parts.hostname
        port = parts.port or 443
        path = urllib.parse.urlunsplit(("", "", parts.path or "/", parts.query, ""))
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        host_header = host if port == 443 else "%s:%d" % (host, port)
        headers = [
            "GET %s HTTP/1.1" % path,
            "Host: %s" % host_header,
            "Upgrade: websocket",
            "Connection: Upgrade",
            "Sec-WebSocket-Key: %s" % key,
            "Sec-WebSocket-Version: 13",
            "X-Api-Key: %s" % api_key,
            "User-Agent: 1moji-voice-bridge/1.0",
            "", "",
        ]
        raw_socket = _connect_tcp(host, port, timeout)
        try:
            context = ssl.create_default_context()
            self._socket = context.wrap_socket(raw_socket, server_hostname=host)
            self._socket.settimeout(timeout)
            self._socket.sendall("\r\n".join(headers).encode("utf-8"))
            response = bytearray()
            while b"\r\n\r\n" not in response:
                chunk = self._socket.recv(4096)
                if not chunk:
                    raise OSError("上游在 WebSocket 握手期间断开")
                response.extend(chunk)
                if len(response) > 32 * 1024:
                    raise OSError("WebSocket 握手响应过大")
            head, extra = bytes(response).split(b"\r\n\r\n", 1)
            lines = head.decode("iso-8859-1").split("\r\n")
            status_parts = lines[0].split(" ", 2)
            response_headers = {}
            for line in lines[1:]:
                if ":" in line:
                    name, value = line.split(":", 1)
                    response_headers[name.strip().lower()] = value.strip()
            status = status_parts[1] if len(status_parts) >= 2 else "unknown"
            if status != "101":
                if not re.fullmatch(r"\d{3}", status):
                    status = "unknown"
                reason = "上游 WebSocket 握手返回 HTTP %s" % status
                log_id = re.sub(
                    r"[^A-Za-z0-9_.:-]", "", response_headers.get("x-tt-logid", "")
                )[:128]
                if log_id:
                    reason += "，x-tt-logid=%s" % log_id
                raise UpstreamHandshakeError(reason)
            expected = base64.b64encode(
                hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode("ascii")).digest()
            ).decode("ascii")
            if not hmac.compare_digest(response_headers.get("sec-websocket-accept", ""), expected):
                raise OSError("WebSocket 握手校验失败")
            if response_headers.get("upgrade", "").lower() != "websocket":
                raise OSError("WebSocket 握手响应不完整")
            self._buffer.extend(extra)
            self._socket.settimeout(0.75)
        except Exception:
            try:
                (self._socket or raw_socket).close()
            except OSError:
                pass
            self._socket = None
            raise

    def send_json(self, payload):
        raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self._send_frame(0x1, raw)

    def _send_frame(self, opcode, payload=b""):
        length = len(payload)
        if length < 126:
            header = struct.pack("!BB", 0x80 | opcode, 0x80 | length)
        elif length <= 0xFFFF:
            header = struct.pack("!BBH", 0x80 | opcode, 0x80 | 126, length)
        else:
            header = struct.pack("!BBQ", 0x80 | opcode, 0x80 | 127, length)
        mask = os.urandom(4)
        masked = bytes(value ^ mask[index % 4] for index, value in enumerate(payload))
        with self._send_lock:
            if self._closed or not self._socket:
                raise OSError("WebSocket 已关闭")
            self._socket.sendall(header + mask + masked)

    def _read_frame(self):
        """缓冲区不足时返回 None；socket timeout 不会丢掉半个帧。"""
        if len(self._buffer) < 2:
            return None
        first, second = self._buffer[0], self._buffer[1]
        fin = bool(first & 0x80)
        opcode = first & 0x0F
        masked = bool(second & 0x80)
        length = second & 0x7F
        offset = 2
        if length == 126:
            if len(self._buffer) < 4:
                return None
            length = struct.unpack("!H", self._buffer[2:4])[0]
            offset = 4
        elif length == 127:
            if len(self._buffer) < 10:
                return None
            length = struct.unpack("!Q", self._buffer[2:10])[0]
            offset = 10
        if length > MAX_UPSTREAM_FRAME or (opcode >= 0x8 and (not fin or length > 125)):
            raise ValueError("上游 WebSocket 帧不合法")
        mask = None
        if masked:
            if len(self._buffer) < offset + 4:
                return None
            mask = bytes(self._buffer[offset:offset + 4])
            offset += 4
        if len(self._buffer) < offset + length:
            return None
        payload = bytes(self._buffer[offset:offset + length])
        del self._buffer[:offset + length]
        if mask:
            payload = bytes(value ^ mask[index % 4] for index, value in enumerate(payload))
        return fin, opcode, payload

    def recv_text(self):
        """返回一个完整文本消息；上游正常关闭时返回 None。"""
        while True:
            frame = self._read_frame()
            if frame is None:
                if self._closed or not self._socket:
                    return None
                try:
                    chunk = self._socket.recv(64 * 1024)
                except (socket.timeout, TimeoutError):
                    continue
                except (BlockingIOError, ssl.SSLWantReadError, ssl.SSLWantWriteError, InterruptedError):
                    # TLS 非阻塞读取暂时没有数据，不代表上游断开。
                    time.sleep(0.01)
                    continue
                if not chunk:
                    return None
                self._buffer.extend(chunk)
                continue
            fin, opcode, payload = frame
            if opcode == 0x8:
                try:
                    self._send_frame(0x8, payload[:125])
                except OSError:
                    pass
                return None
            if opcode == 0x9:
                self._send_frame(0xA, payload)
                continue
            if opcode == 0xA:
                continue
            if opcode == 0x0:
                if self._fragment_opcode is None:
                    raise ValueError("上游发送了意外的 continuation 帧")
                self._fragment_parts.append(payload)
                self._fragment_size += len(payload)
                if self._fragment_size > MAX_UPSTREAM_FRAME:
                    raise ValueError("上游消息过大")
                if not fin:
                    continue
                opcode = self._fragment_opcode
                payload = b"".join(self._fragment_parts)
                self._fragment_opcode = None
                self._fragment_parts = []
                self._fragment_size = 0
            elif opcode in (0x1, 0x2):
                if self._fragment_opcode is not None:
                    raise ValueError("上游 WebSocket 分帧交错")
                if not fin:
                    self._fragment_opcode = opcode
                    self._fragment_parts = [payload]
                    self._fragment_size = len(payload)
                    continue
            else:
                raise ValueError("上游 WebSocket opcode 不支持")
            if opcode == 0x1:
                return payload.decode("utf-8")
            # 协议只使用文本帧；忽略意外的完整二进制消息。

    def close(self):
        with self._send_lock:
            if self._closed:
                return
            self._closed = True
            sock = self._socket
            self._socket = None
        if sock:
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            try:
                sock.close()
            except OSError:
                pass


class VoiceSession:
    def __init__(self, session_id, character, manager):
        self.id = session_id
        self.character = character
        self.manager = manager
        self.created_at = time.monotonic()
        self.last_active = self.created_at
        self.closed_at = None
        self._transport = None
        self._closed = False
        self._lock = threading.RLock()
        self._send_lock = threading.Lock()
        self._events = queue.Queue(maxsize=512)
        self._thread = None
        self._asr_text = ""
        self._pending_generation = None
        self._generation_confirm_pending = False
        self._generation_completed = False
        self._audio_deadline = None
        self._recent_user_texts = []
        self._last_assistant_text = ""
        self._upstream_ready = False
        self._last_generated = None
        self._ip_previewed = False
        self._design_dirty = False
        self._finalize_pending = False
        self._finalize_turn = -1
        self._user_turn = 0
        self._finalized = False
        self._last_user_text = ""
        self._last_completed_item_id = ""
        self._revision_pending = False
        self._revision_feedback = ""
        self._text_history = []
        self._text_reply_busy = False
        self._handling_text_tools = False

    @property
    def closed(self):
        with self._lock:
            return self._closed

    def touch(self):
        with self._lock:
            self.last_active = time.monotonic()

    def current_status_event(self):
        with self._lock:
            if not self._upstream_ready:
                return None
        return {"type": "voice.status", "status": "connected"}

    def start(self):
        self._thread = threading.Thread(target=self._run, name="voice-%s" % self.id[:8], daemon=True)
        self._thread.start()

    def _emit(self, event):
        self.touch()
        try:
            self._events.put_nowait(event)
        except queue.Full:
            # 实时音频不能让慢客户端无限占用内存；丢弃最旧事件，保留最新进度。
            try:
                self._events.get_nowait()
            except queue.Empty:
                pass
            try:
                self._events.put_nowait(event)
            except queue.Full:
                pass

    def next_event(self, timeout=15):
        try:
            return self._events.get(timeout=timeout)
        except queue.Empty:
            return None

    def send_event(self, event):
        with self._send_lock:
            with self._lock:
                if self._closed:
                    raise VoiceError(409, "session_closed", "语音会话已关闭，请重新开始")
                transport = self._transport
            if not transport:
                raise VoiceError(409, "session_not_ready", "语音服务还在连接，请稍等片刻")
            try:
                transport.send_json(event)
            except (OSError, ValueError) as exc:
                raise VoiceError(502, "upstream_unreachable", "语音服务连接已断开，请重新开始") from exc
            self.touch()

    def append_audio(self, audio):
        normalized = decode_audio(audio)
        raw = base64.b64decode(normalized)
        # 浏览器可以批量POST以减少本地请求开销；上游仍按20ms分包。
        now = time.monotonic()
        if self._audio_deadline is None or self._audio_deadline < now - 0.2:
            self._audio_deadline = now
        for offset in range(0, len(raw), AUDIO_PACKET_BYTES):
            chunk = raw[offset:offset + AUDIO_PACKET_BYTES]
            wait = self._audio_deadline - time.monotonic()
            if wait > 0:
                time.sleep(wait)
            self.send_event({
                "type": "input_audio_buffer.append",
                "audio": base64.b64encode(chunk).decode("ascii"),
            })
            # 使用实际时间排程；若已经落后就直接追上，避免延迟逐轮累计。
            self._audio_deadline = max(self._audio_deadline, time.monotonic()) + 0.02

    def commit_audio(self):
        self.send_event({"type": "input_audio_buffer.commit"})

    def mute_audio(self):
        # Seeduplex 要求显式告诉服务端麦克风已关闭，否则会话会继续等待输入。
        self.send_event({"type": "input_audio_mute.commit"})

    def unmute_audio(self):
        self.send_event({"type": "input_audio_unmute.commit"})

    def _is_explicit_generation_request(self, text):
        normalized = re.sub(r"[\s，。！？!?,、.~～]+", "", str(text or "")).lower()
        if any(word in normalized for word in ("不要", "不生成", "先不", "先别", "取消", "再想想", "等等")):
            return False
        if normalized in ("生成", "开始", "开始吧", "生成一下"):
            return True
        commands = ("生成吧", "开始生成", "直接生成", "生成表情包", "制作表情包", "去做表情包", "带我去生成", "帮我生成", "可以生成", "我要生成", "去生成")
        return any(command in normalized for command in commands)

    def _assistant_asks_generation(self):
        text = self._last_assistant_text
        if "生成" not in text:
            return False
        question = any(mark in text for mark in ("吗", "？", "?", "要不要", "是否可以", "确认"))
        return question and any(word in text for word in ("现在", "可以", "要不要", "确认", "开始", "直接"))

    def _confirmed_assistant_description(self):
        text = self._last_assistant_text.strip()
        if not text or not self._assistant_asks_generation():
            return ""
        cleaned = re.sub(r"(?:现在)?(?:要|想要|可以|开始|直接)?(?:生成|制作)(?:表情包|IP|ip|专属IP)?(?:吗|嘛)?[？?]?\s*$", "", text)
        cleaned = re.sub(r"(?:要不要|是否|可以)?(?:现在)?(?:开始)?(?:生成|制作)(?:表情包|IP|ip)?(?:吗|嘛)?[？?]?\s*$", "", cleaned)
        cleaned = re.sub(r"^(?:好的|好呀|嗯|明白了)?\s*(?:我|给你)?(?:已经)?(?:整理|记录|总结)(?:好|下来|了一下)?了?[，,：:\s]*", "", cleaned)
        cleaned = cleaned.strip("，。！？!?、 \n")
        if len(cleaned) < 4 or cleaned in {"设定整理好了", "整理好了", "已经整理好了", "好的", "好呀"}:
            return ""
        return cleaned[:280]

    def _params_from_description(self, description):
        styles = []
        compact_description = re.sub(r"\s+", "", description).lower()
        for keyword, style in (("像素", "pixel"), ("水彩", "watercolor"), ("Q版", "q"), ("q版", "q"), ("萌系", "cute"), ("涂鸦", "doodle"), ("二次元", "anime"), ("极简", "minimal"), ("赛博朋克", "cyberpunk"), ("手绘", "hand")):
            if keyword.replace(" ", "").lower() in compact_description and style not in styles:
                styles.append(style)
        if not styles:
            styles = ["hand"]
        personalities = []
        for keyword, personality in (("摆烂", "lazy"), ("慵懒", "lazy"), ("懒", "lazy"), ("奶凶", "fierce"), ("活泼", "lively"), ("阳光", "sunny"), ("傲娇", "tsundere"), ("搞怪", "wacky"), ("软萌", "soft"), ("可爱", "soft")):
            if keyword in description and personality not in personalities:
                personalities.append(personality)
        if not personalities:
            personalities = ["soft"]
        theme = "universal"
        for keyword, value in (("打工", "work"), ("上班", "work"), ("工作", "work"), ("考试", "study"), ("学习", "study"), ("校园", "study"), ("上学", "study"), ("游戏", "gaming"), ("情侣", "couple"), ("节日", "festival"), ("斗图", "roast"), ("怼人", "roast"), ("群聊", "group")):
            if keyword in description:
                theme = value
                break
        entity = ""
        for keywords, value in ((("猫", "狗", "兔", "熊", "猪", "马", "鸟", "鲨鱼", "鲸鱼", "海豚", "章鱼", "水母", "螃蟹", "虾", "海马", "海星", "动物"), "animal"), (("花", "草", "树", "植物"), "plant"), (("番茄", "土豆", "饭团", "汉堡", "蛋糕", "奶茶", "水果", "食物"), "food"), (("人物", "男孩", "女孩"), "person")):
            if any(keyword in description for keyword in keywords):
                entity = value
                break
        return {
            "theme": theme, "customTheme": "", "styles": styles[:5], "customStyles": [],
            "personalities": personalities[:5], "entity": entity, "description": description,
        }

    def _latest_user_description(self):
        """优先使用用户亲口说出的外形描述，避免模型的短摘要丢掉细节。"""
        for value in reversed(self._recent_user_texts):
            text = str(value or "").strip()
            if len(text) < 8 or _is_confirmation(text):
                continue
            if self._is_explicit_generation_request(text) and len(text) <= 24:
                continue
            return text[:280]
        return ""

    def _fallback_generation_params(self):
        parts = []
        for text in reversed(self._recent_user_texts):
            value = str(text or "").strip()
            if not value or _is_confirmation(value):
                continue
            # A long description often ends with “直接生成”. It is still the
            # only source of the character design, so only skip short commands.
            if self._is_explicit_generation_request(value) and len(value) <= 20:
                continue
            if value.endswith(("吗", "？", "?")) and len(value) < 20:
                continue
            parts.insert(0, value)
            if len("，".join(parts)) >= 24 or len(parts) >= 2:
                break
        description = self._confirmed_assistant_description() or self._latest_user_description() or "，".join(parts).strip()[:280]
        if not description:
            return None
        return self._params_from_description(description)

    def _align_pending_with_confirmation(self):
        if not self._pending_generation or self._pending_generation.get("needsRefresh"):
            return
        summary = self._confirmed_assistant_description()
        if not summary:
            return
        params = self._pending_generation["params"]
        original = str(params.get("description") or "")
        subjects = [word for word in SUBJECT_TERMS if word in original]
        # The assistant sometimes summarizes "鲨鱼" into "一个酷酷的角色".
        # Never let that erase the actual requested subject, but still accept
        # a real correction such as "改成一只皱皱的小纸团".
        explicit = re.search(r"(?:一只|一个|一条|一头|一颗|一棵|一朵|一位|一团|一块|一枚|一株|一根|一盏|一张|一群)\s*([^，。；]{1,18})", summary)
        explicit_subject = explicit.group(1).strip() if explicit else ""
        generic_subject = not explicit_subject or explicit_subject.endswith(("角色", "形象", "小家伙", "朋友", "IP"))
        if subjects and not any(word in summary for word in subjects) and generic_subject:
            summary = original
        derived = self._params_from_description(summary)
        source_text = str(params.get("sourceText") or "")
        explicit = re.search(r"(?:一只|一个|一条|一头|一颗|一棵|一朵|一位|一团|一块|一枚|一株|一根|一盏|一张|一群)\s*([^，。；]{1,18})", summary)
        explicit_subject = explicit.group(1).strip() if explicit else ""
        # 用户原话通常比摘要更有细节；但摘要明确提出一个新主体时，
        # 它可能是在纠正旧描述，此时必须采用摘要。
        if source_text and len(source_text) >= 24 and (
            not explicit_subject or explicit_subject in source_text
        ):
            params["description"] = source_text
        else:
            params["description"] = summary
            params["sourceText"] = summary
        # 只覆盖确认摘要里真正出现的风格 / 性格，避免把已有设定重置为默认值。
        if derived["styles"] != ["hand"] or "手绘" in summary:
            params["styles"] = derived["styles"]
        if derived["personalities"] != ["soft"] or any(word in summary for word in ("软萌", "可爱")):
            params["personalities"] = derived["personalities"]
        if derived["entity"]:
            params["entity"] = derived["entity"]
        if derived["theme"] != "universal":
            params["theme"] = derived["theme"]
        self._pending_generation["studioUrl"] = build_studio_url(params)

    def _revision_params(self):
        if not self._last_generated:
            return None
        base = self._last_generated["params"]
        params = {
            "theme": base.get("theme", "universal"),
            "customTheme": base.get("customTheme", ""),
            "styles": list(base.get("styles") or ["hand"]),
            "customStyles": list(base.get("customStyles") or []),
            "personalities": list(base.get("personalities") or ["soft"]),
            "entity": base.get("entity", ""),
            "description": base.get("description", ""),
        }
        feedback = self._revision_feedback.strip()
        if not feedback:
            return params
        params["description"] = ("%s；修改：%s" % (params["description"], feedback)).strip("；")[:120]
        derived = self._params_from_description(feedback)
        if derived["styles"] != ["hand"] or "手绘" in feedback:
            params["styles"] = derived["styles"]
        if derived["personalities"] != ["soft"] or any(word in feedback for word in ("软萌", "可爱")):
            params["personalities"] = derived["personalities"]
        if derived["entity"]:
            params["entity"] = derived["entity"]
        if derived["theme"] != "universal":
            params["theme"] = derived["theme"]
        return params

    def _assistant_promises_generation(self):
        text = str(self._last_assistant_text or "").strip()
        if not text or any(mark in text for mark in ("？", "?", "吗", "要不要", "是否", "确认一下")):
            return False
        patterns = (
            r"(?:这就|马上|现在|立刻|立即|开始|正在).{0,10}(?:给你|为你|帮你)?.{0,10}(?:重新)?生成",
            r"生成专属.{0,20}(?:IP|形象|主形象)",
            r"(?:重新|再)生成.{0,10}(?:IP|形象|主形象)",
        )
        return any(re.search(pattern, text, re.I) for pattern in patterns)

    def _maybe_fulfill_promised_generation(self):
        if not self._assistant_promises_generation():
            return False
        if self._pending_generation and not self._pending_generation.get("needsRefresh"):
            self._complete_pending_generation()
            return True
        if self._revision_pending and self._last_generated and not self._ip_previewed:
            params = self._revision_params()
            if params:
                self._design_dirty = False
                self._pending_generation = {
                    "params": params,
                    "studioUrl": build_studio_url(params),
                    "needsRefresh": False,
                }
                self._complete_pending_generation()
                return True
        return False

    def _generate_from_recent(self):
        self._generation_confirm_pending = False
        # An explicit “开始生成” after the user paused must still use the
        # already collected brief instead of failing because of a partial turn.
        if self._pending_generation and self._pending_generation.get("params"):
            self._pending_generation["needsRefresh"] = False
            self._complete_pending_generation()
            return True
        params = self._fallback_generation_params()
        if not params:
            self._emit({"type": "voice.error", "message": "先告诉我你想制作的形象，我就能带你去生成", "fatal": False})
            return False
        self._pending_generation = {
            "params": params, "studioUrl": build_studio_url(params), "needsRefresh": False,
        }
        self._complete_pending_generation()
        return True

    def _complete_pending_generation(self):
        if not self._pending_generation:
            return None
        pending = self._pending_generation
        self._pending_generation = None
        self._generation_confirm_pending = False
        self._generation_completed = True
        self._ip_previewed = False
        self._design_dirty = False
        self._finalize_pending = False
        self._finalized = False
        self._revision_pending = False
        self._revision_feedback = ""
        self._last_generated = {
            "params": pending["params"],
            "studioUrl": build_studio_url(pending["params"], autogenerate=False),
        }
        self._emit({
            "type": "voice.generate",
            "params": pending["params"],
            "studioUrl": pending["studioUrl"],
        })
        return pending

    def mark_ip_preview_ready(self):
        with self._lock:
            if not self._last_generated or self._design_dirty or self._finalized:
                return False
            self._ip_previewed = True
            return True

    def _note_user_text(self, text):
        text = str(text or "").strip()
        if not text:
            return
        self._last_user_text = text[:1000]
        self._user_turn += 1
        self._recent_user_texts.append(text[:1000])
        self._recent_user_texts = self._recent_user_texts[-12:]
        self._text_history.append({"role": "user", "content": text[:1000]})
        self._text_history = self._text_history[-20:]
        explicit = self._is_explicit_generation_request(text)
        if self._ip_previewed:
            # Switching between the three visual candidates is not a design
            # modification. Keep the preview ready for the follow-up confirm.
            if _is_candidate_selection(text):
                self._finalize_pending = False
                self._finalize_turn = -1
                self._last_user_text = text[:1000]
                return
            if _is_ip_naming(text):
                self._finalize_pending = False
                self._finalize_turn = -1
                self._last_user_text = text[:1000]
                return
            if _is_confirmation(text):
                if self._finalized:
                    return
                if not self._finalize_pending:
                    # 第一次表示满意：只进入最终确认，不重新生成。
                    self._finalize_pending = True
                    self._finalize_turn = self._user_turn
                    self._emit({
                        "type": "voice.final_confirmation",
                        "params": self._last_generated["params"] if self._last_generated else {},
                    })
                elif self._user_turn > self._finalize_turn:
                    # 第二次明确确认：即使模型漏掉 confirm_ip 也直接进入生成页。
                    self._finalize_generated()
                return
            # 对当前主形象提出修改，旧预览不能再被最终确认。
            self._ip_previewed = False
            self._generation_completed = False
            self._design_dirty = True
            self._finalize_pending = False
            self._revision_pending = True
            self._revision_feedback = text
            self._emit({"type": "voice.revision_confirmation", "feedback": text})
            return
        if self._pending_generation:
            if explicit:
                if self._pending_generation.get("needsRefresh"):
                    self._generate_from_recent()
                else:
                    self._complete_pending_generation()
            elif _is_confirmation(text) and self._generation_confirm_pending:
                if not self._pending_generation.get("needsRefresh"):
                    self._complete_pending_generation()
            else:
                # 修改、反问或取消都要求模型先重新整理，不能确认旧设定。
                self._pending_generation["needsRefresh"] = True
                self._generation_confirm_pending = False
                self._generation_completed = False
            return
        if self._revision_pending:
            if _is_confirmation(text):
                params = self._revision_params()
                if params:
                    self._design_dirty = False
                    self._generation_confirm_pending = False
                    self._pending_generation = {
                        "params": params,
                        "studioUrl": build_studio_url(params),
                        "needsRefresh": False,
                    }
                    self._complete_pending_generation()
            else:
                self._revision_feedback = (self._revision_feedback + "；" + text).strip("；")[:300]
                self._emit({"type": "voice.revision_confirmation", "feedback": self._revision_feedback})
            return
        if self._generation_completed and not _is_confirmation(text):
            # 用户在交接页选择继续聊后，允许用新描述开启下一轮。
            self._generation_completed = False
        elif explicit or (_is_confirmation(text) and self._assistant_asks_generation()):
            # 模型漏掉工具调用时，也允许用户用明确指令或回答确认问题来生成。
            self._generate_from_recent()

    def send_text(self, text):
        if not isinstance(text, str) or not text.strip():
            raise VoiceError(400, "empty_text", "请输入要发送的对话内容")
        text = text.strip()
        if len(text) > MAX_TEXT_LENGTH:
            raise VoiceError(400, "text_too_long", "单条文字最多 %d 字" % MAX_TEXT_LENGTH)
        if self.manager.text_completion:
            with self._lock:
                if self._text_reply_busy:
                    raise VoiceError(409, "text_reply_busy", "上一条文字还在回复，请稍等一下")
                self._text_reply_busy = True
            self._note_user_text(text)
            threading.Thread(target=self._reply_to_text, name="voice-text-reply", daemon=True).start()
            return
        self.send_event({
            "type": "conversation.item.create",
            "items": [{
                "id": uuid.uuid4().hex,
                "type": "message",
                "role": "user",
                "content": [{"type": "input_text", "text": text}],
            }],
        })
        self.send_event({"type": "input_audio_buffer.commit"})
        self._note_user_text(text)

    def _reply_to_text(self):
        """文字专用的一问一答，复用相同人设、工具和确认状态机。"""
        try:
            response = self.manager.text_completion({
                "model": self.manager.text_model,
                "messages": [
                    {"role": "system", "content": CHARACTER_PROMPTS[self.character]},
                    *self._text_history[-20:],
                ],
                "tools": [{
                    "type": "function",
                    "function": {
                        "name": tool["name"],
                        "description": tool["description"],
                        "parameters": tool["parameters"],
                    },
                } for tool in (GENERATE_IP_TOOL, CONFIRM_IP_TOOL)],
                "tool_choice": "auto",
                "temperature": 0.5,
                "max_tokens": 500,
                "stream": False,
            })
            message = response["choices"][0]["message"]
            tool_calls = message.get("tool_calls") or []
            if tool_calls:
                self._handling_text_tools = True
                try:
                    self._function_calls({"items": [{
                        "call_id": call.get("id"),
                        "name": (call.get("function") or {}).get("name"),
                        "arguments": (call.get("function") or {}).get("arguments") or {},
                    } for call in tool_calls]})
                finally:
                    self._handling_text_tools = False
                if self._pending_generation:
                    description = self._pending_generation["params"].get("description") or "你描述的形象"
                    answer = "我记下了：%s。现在生成 3 个候选 IP 形象吗？" % description
                else:
                    answer = "好的，我记下了。"
            else:
                answer = str(message.get("content") or "").strip()
            if answer:
                self._text_history.append({"role": "assistant", "content": answer})
                self._text_history = self._text_history[-20:]
                self.handle_upstream_event({"type": "response.output_text.done", "text": answer})
            elif not self._generation_completed:
                raise VoiceError(502, "empty_text_reply", "这一轮没有收到文字回复，请再发一次")
        except VoiceError as exc:
            self._emit({"type": "voice.error", "message": exc.message, "fatal": False})
        except Exception as exc:
            sys.stderr.write("[1moji] 文字回复异常类型：%s\n" % exc.__class__.__name__)
            self._emit({"type": "voice.error", "message": "文字回复暂时失败，请再发一次；语音对话仍可继续使用", "fatal": False})
        finally:
            with self._lock:
                self._text_reply_busy = False

    def cancel(self):
        self.send_event({"type": "response.cancel"})

    def _tool_result(self, call_id, result):
        if self._handling_text_tools:
            return
        self.send_event({
            "type": "conversation.item.create",
            "items": [{
                "call_id": call_id,
                "role": "tool",
                "content": [{
                    "type": "input_text",
                    "text": json.dumps(result, ensure_ascii=False, separators=(",", ":")),
                }],
            }],
        })

    def _finalize_generated(self):
        if not self._last_generated:
            return None
        generated = self._last_generated
        self._finalize_pending = False
        self._ip_previewed = False
        self._finalized = True
        params = generated["params"]
        studio_url = generated["studioUrl"]
        self._emit({
            "type": "voice.finalize",
            "params": params,
            "studioUrl": studio_url,
        })
        return {"params": params, "studioUrl": studio_url}

    def _confirm_ip(self, call_id):
        if self._finalized:
            self._tool_result(call_id, {
                "ok": True,
                "status": "finalized",
                "message": "形象已经最终确认，系统正在制作全息动效并投放。",
            })
            return
        if not self._ip_previewed or not self._last_generated or self._design_dirty:
            self._tool_result(call_id, {
                "ok": False,
                "status": "preview_required",
                "message": "当前没有可确认的 IP 主形象。请先生成主形象，让用户看到后再确认。",
            })
            return
        if not self._finalize_pending:
            self._finalize_pending = True
            self._finalize_turn = self._user_turn
            params = self._last_generated["params"]
            self._emit({"type": "voice.final_confirmation", "params": params})
            self._tool_result(call_id, {
                "ok": True,
                "status": "awaiting_final_confirmation",
                "message": "请再问用户一次：确认就用这个 IP 做全息动效并投到全息舱吗？等用户再次明确确认后，再调用 confirm_ip。",
            })
            return
        if self._user_turn <= self._finalize_turn:
            self._tool_result(call_id, {
                "ok": True,
                "status": "awaiting_final_confirmation",
                "message": "用户还没有给出新的确认。请先询问，不要连续调用 confirm_ip。",
            })
            return
        finalized = self._finalize_generated()
        self._tool_result(call_id, {
            "ok": True,
            "status": "finalized",
            "params": finalized["params"],
            "studioUrl": finalized["studioUrl"],
        })

    def _function_calls(self, event):
        items = event.get("items") or event.get("function_calls")
        if not isinstance(items, list):
            items = [event]
        for item in items:
            if not isinstance(item, dict):
                continue
            call_id = str(item.get("call_id") or "")
            name = str(item.get("name") or "")
            if not call_id:
                self._emit({"type": "voice.error", "message": "工具调用缺少 call_id", "fatal": False})
                continue
            if name == "confirm_ip":
                self._confirm_ip(call_id)
                continue
            if name != "generate_ip":
                self._tool_result(call_id, {"ok": False, "error": "unsupported_tool"})
                continue
            try:
                arguments = item.get("arguments") or {}
                if isinstance(arguments, str):
                    arguments = json.loads(arguments)
                params = normalize_generate_params(arguments)
                literal = self._latest_user_description()
                if literal and len(literal) >= 10:
                    # 工具参数可能只是模型摘要；用户原话更适合作为生图依据。
                    params["description"] = literal
                    params["sourceText"] = literal
                studio_url = build_studio_url(params)
                if self._generation_completed:
                    self._tool_result(call_id, {
                        "ok": True, "status": "already_generated", "studioUrl": studio_url,
                    })
                    continue
                if not params["description"]:
                    raise ValueError("description 不能为空")
                self._generation_confirm_pending = False
                self._pending_generation = {
                    "params": params, "studioUrl": studio_url, "needsRefresh": False,
                }
                result = {
                    "ok": True,
                    "status": "awaiting_confirmation",
                    "confirmationRequired": True,
                    "params": params,
                    "message": "设定已整理。请简要复述并明确询问用户“现在要生成吗？”。用户另行明确确认后，系统会自动跳转，不需要你重复调用工具。",
                }
                self._tool_result(call_id, result)
                self._emit({"type": "voice.confirmation", "params": params})
            except (ValueError, TypeError, json.JSONDecodeError) as exc:
                self._tool_result(call_id, {"ok": False, "error": "invalid_arguments"})
                self._emit({"type": "voice.error", "message": "生成参数暂时没听清，请再描述一次", "fatal": False})
            except VoiceError:
                raise

    def _asr_delta_text(self, event):
        # 与官方 demo 一致：delta 是当前识别结果，直接替换，不能累加拼接。
        full = _event_text(event, "text", "delta", "transcript")
        if full:
            self._asr_text = full
        return self._asr_text

    def _transcription_event(self, phase, event, text):
        payload = {"type": "voice.transcript", "phase": phase, "text": text}
        item_id = event.get("item_id") or event.get("itemId") or event.get("question_id")
        if item_id:
            payload["itemId"] = str(item_id)
        return payload

    def _audio_event(self, kind, event, audio=False):
        payload = {"type": kind}
        response_id = event.get("response_id") or event.get("responseId")
        if response_id:
            payload["responseId"] = str(response_id)
        if audio:
            payload["audio"] = event.get("audio") or event.get("delta") or ""
        return payload

    def handle_upstream_event(self, event):
        if not isinstance(event, dict):
            raise ValueError("上游事件不是对象")
        self.touch()
        kind = event.get("type")
        if kind == "session.created":
            with self._lock:
                self._upstream_ready = True
            self._emit({"type": "voice.status", "status": "connected"})
        elif kind == "conversation.item.input_audio_transcription.started":
            self._asr_text = _event_text(event, "text", "transcript")
            self._emit(self._transcription_event("started", event, self._asr_text))
        elif kind == "conversation.item.input_audio_transcription.delta":
            self._emit(self._transcription_event("delta", event, self._asr_delta_text(event)))
        elif kind == "conversation.item.input_audio_transcription.completed":
            item_id = str(event.get("item_id") or event.get("itemId") or event.get("question_id") or "")
            if item_id and item_id == self._last_completed_item_id:
                return
            if item_id:
                self._last_completed_item_id = item_id
            completed_text = _event_text(event, "transcript", "text") or self._asr_text
            self._asr_text = completed_text
            self._emit(self._transcription_event("completed", event, completed_text))
            self._note_user_text(completed_text)
        elif kind == "conversation.item.input_audio_transcription.failed":
            self._emit(self._transcription_event("failed", event, _error_message(event, self.manager.api_key)))
        elif kind == "response.output_text.delta":
            payload = self._audio_event("voice.text", event)
            payload.update({"phase": "delta", "text": _event_text(event, "delta", "text")})
            self._emit(payload)
        elif kind == "response.output_text.done":
            payload = self._audio_event("voice.text", event)
            payload.update({"phase": "done", "text": _event_text(event, "text", "delta")})
            self._last_assistant_text = payload["text"] or self._last_assistant_text
            if not self._text_reply_busy and payload["text"]:
                self._text_history.append({"role": "assistant", "content": payload["text"]})
                self._text_history = self._text_history[-20:]
            self._align_pending_with_confirmation()
            if self._pending_generation and self._assistant_asks_generation():
                self._generation_confirm_pending = True
            self._emit(payload)
        elif kind == "response.output_audio.started":
            self._emit(self._audio_event("voice.audio_start", event))
        elif kind == "response.output_audio.delta":
            audio = event.get("audio") or event.get("delta")
            if isinstance(audio, str) and audio:
                self._emit(self._audio_event("voice.audio", event, audio=True))
        elif kind == "response.output_audio.done":
            self._emit(self._audio_event("voice.audio_done", event))
        elif kind == "response.function_call_arguments.done":
            self._function_calls(event)
        elif kind == "error":
            self._emit({"type": "voice.error", "message": _error_message(event, self.manager.api_key), "fatal": True})
        elif kind == "session.closed":
            self.close(notify_upstream=False)
        # response.done、response.canceled、buffer ack 等事件无需暴露给前端。

    def _run(self):
        transport = None
        failure_message = None
        try:
            transport = self.manager.transport_factory(self.manager.ws_url, self.manager.api_key)
            with self._lock:
                if self._closed:
                    transport.close()
                    return
                self._transport = transport
            self.send_event(session_create_event(
                self.character, self.manager.model, self.manager.voice
            ))
            while not self.closed:
                try:
                    message = transport.recv_text()
                except (socket.timeout, TimeoutError, BlockingIOError, ssl.SSLWantReadError, ssl.SSLWantWriteError, InterruptedError):
                    continue
                if message is None:
                    break
                event = json.loads(message)
                self.handle_upstream_event(event)
        except Exception as exc:
            # 不把任意异常文本写入 SSE 或线程日志，避免泄露 Key / 上游响应体。
            failure_message = _safe_run_error(exc, self.manager.api_key)
        finally:
            if failure_message and not self.closed:
                self._emit({"type": "voice.error", "message": failure_message, "fatal": True})
            self.close(notify_upstream=False)

    def close(self, message=None, notify_upstream=True):
        with self._lock:
            if self._closed:
                return
            transport = self._transport
        if transport and notify_upstream:
            try:
                transport.send_json({"type": "session.close"})
            except (OSError, ValueError):
                pass
        with self._lock:
            self._closed = True
            self._upstream_ready = False
            self.closed_at = time.monotonic()
        if transport:
            try:
                transport.close()
            except OSError:
                pass
        if message:
            self._emit({"type": "voice.error", "message": message, "fatal": True})
        self._emit({"type": "voice.closed"})


class VoiceManager:
    def __init__(
        self, api_key="", enabled=True, model=DEFAULT_MODEL, voice=DEFAULT_VOICE,
        ws_url=DEFAULT_WS_URL, transport_factory=None, session_ttl=30 * 60,
        cleanup_interval=60, max_sessions=32, text_completion=None, text_model="",
    ):
        self.api_key = api_key or ""
        self.api_allowed = bool(enabled)
        self.model = model or DEFAULT_MODEL
        self.voice = voice or DEFAULT_VOICE
        self.ws_url = ws_url or DEFAULT_WS_URL
        self.transport_factory = transport_factory or WebSocketConnection
        self.session_ttl = session_ttl
        self.cleanup_interval = cleanup_interval
        self.max_sessions = max_sessions
        self.text_completion = text_completion
        self.text_model = text_model
        self._sessions = {}
        self._lock = threading.RLock()
        self._stop = threading.Event()
        self._cleaner = threading.Thread(target=self._cleaner_loop, name="voice-cleaner", daemon=True)
        self._cleaner.start()

    @property
    def enabled(self):
        return self.api_allowed and bool(self.api_key)

    def config(self):
        return {
            "ok": True,
            "enabled": self.enabled,
            "reason": "ok" if self.enabled else ("disabled" if not self.api_allowed else "missing_key"),
            "model": self.model,
            "voice": self.voice,
            "outputFormat": "pcm_s16le",
        }

    def require_enabled(self):
        if not self.api_allowed:
            raise VoiceError(403, "voice_disabled", "语音接口在当前启动方式下已关闭")
        if not self.api_key:
            raise VoiceError(503, "missing_key", "还没有配置 DOUBAO_API_KEY")

    def create(self, character):
        self.require_enabled()
        if character not in CHARACTER_PROMPTS:
            raise VoiceError(400, "bad_character", "character 必须是 maodan、mamie 或 potato")
        self.cleanup()
        session_id = uuid.uuid4().hex
        session = VoiceSession(session_id, character, self)
        with self._lock:
            if len(self._sessions) >= self.max_sessions:
                oldest = min(self._sessions.values(), key=lambda item: item.created_at)
                oldest.close(message="语音会话数量已达上限，请重新开始")
                self._sessions.pop(oldest.id, None)
            self._sessions[session_id] = session
        session.start()
        return session_id

    def get(self, session_id):
        if not isinstance(session_id, str) or not session_id:
            raise VoiceError(400, "bad_session_id", "缺少 session_id")
        with self._lock:
            session = self._sessions.get(session_id)
        if not session:
            raise VoiceError(404, "session_not_found", "语音会话不存在或已过期")
        return session

    def append_audio(self, session_id, audio):
        self.get(session_id).append_audio(audio)

    def commit_audio(self, session_id):
        self.get(session_id).commit_audio()

    def mute_audio(self, session_id):
        self.get(session_id).mute_audio()

    def unmute_audio(self, session_id):
        self.get(session_id).unmute_audio()

    def send_text(self, session_id, text):
        self.get(session_id).send_text(text)

    def mark_ip_preview_ready(self, session_id):
        return self.get(session_id).mark_ip_preview_ready()

    def cancel(self, session_id):
        self.get(session_id).cancel()

    def close_session(self, session_id):
        self.get(session_id).close()

    def cleanup(self):
        now = time.monotonic()
        expired = []
        with self._lock:
            for session_id, session in list(self._sessions.items()):
                if session.closed:
                    if session.closed_at and now - session.closed_at > 300:
                        self._sessions.pop(session_id, None)
                elif now - session.last_active > self.session_ttl:
                    expired.append(session)
        for session in expired:
            session.close(message="语音会话已过期，请重新开始", notify_upstream=False)

    def _cleaner_loop(self):
        while not self._stop.wait(self.cleanup_interval):
            self.cleanup()

    def close(self):
        self._stop.set()
        with self._lock:
            sessions = list(self._sessions.values())
        for session in sessions:
            session.close()
