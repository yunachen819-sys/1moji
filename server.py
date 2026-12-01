#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1moji · 表情包制造所 本地服务器

= 静态站点 + TokenHub 生图 / 视频生成代理（API Key 只留在本机 .env，不进浏览器）。

用法:
    python3 server.py                      # http://127.0.0.1:8787
    python3 server.py --bind 0.0.0.0       # 局域网可访问
    python3 server.py --no-ai-api          # 关闭所有 AI 接口（公网临时预览用）

配置写在同目录 .env（参考 .env.example），环境变量优先。
"""

import argparse
import json
import os
import posixpath
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import uuid
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
ENV_FILE = os.path.join(ROOT, ".env")

DEFAULTS = {
    "TOKENHUB_API_KEY": "",
    "TOKENHUB_BASE_URL": "https://tokenhub.tencentmaas.com",
    "TOKENHUB_VIDEO_MODEL": "minimax-video-h3-lite",
    "TOKENHUB_TIMEOUT": "150",
    "TOKENHUB_IMAGE_API_KEY": "",
    "TOKENHUB_IMAGE_MODEL": "seedream-image-v5.0-pro",
    "TOKENHUB_IMAGE_TIMEOUT": "240",
}

DURATION_MIN = 4
DURATION_MAX = 15
RESOLUTIONS = ("480P", "768P")
RATIOS = ("21:9", "16:9", "4:3", "1:1", "3:4", "9:16")

MAX_PROMPT = 7000
MAX_BODY = 24 * 1024 * 1024          # 24MB，base64 首帧 / 参考图足够
MAX_VIDEO_BODY = 200 * 1024 * 1024   # 下载时压缩的原始短片上限 200MB
MAX_FRAME = 10 * 1024 * 1024         # 首帧图片 ≤ 10MB（文档约束）
IMAGE_PROMPT_MAX = 600
IMAGE_SIZES = ("1K", "1.5K", "2K")
IMAGE_MAX_REFS = 3
REMOTE_URL_HOST = re.compile(
    r"^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.(?:myqcloud\.com|tencentmaas\.com|tencentmaas\.cn)$",
    re.I,
)

BLOCKED_FILES = {".env", ".env.example", ".gitignore", "server.py", "requirements.txt"}
BLOCKED_SUFFIX = (".py", ".pyc", ".log", ".env")


_ENV_CACHE = None


def load_env(path=ENV_FILE, use_cache=True):
    """极简 .env 解析：KEY=VALUE、支持引号和 # 注释。"""
    global _ENV_CACHE
    if use_cache and _ENV_CACHE is not None:
        return _ENV_CACHE
    values = {}
    if not os.path.exists(path):
        return values
    try:
        with open(path, "r", encoding="utf-8") as fh:
            for raw in fh:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.strip()
                if key.startswith("export "):
                    key = key[7:].strip()
                value = value.strip()
                if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                    value = value[1:-1]
                values[key] = value
    except OSError as exc:
        print("[1moji] 读取 .env 失败：%s" % exc, file=sys.stderr)
    if use_cache:
        _ENV_CACHE = values
    return values


def env(name, default=""):
    return os.environ.get(name) or load_env().get(name) or default


def json_bytes(payload):
    return json.dumps(payload, ensure_ascii=False).encode("utf-8")


def upstream_error_message(body):
    """把 TokenHub / 网关的错误体转成一句人话。"""
    try:
        data = json.loads(body.decode("utf-8", "replace"))
    except (ValueError, AttributeError):
        return (body or b"").decode("utf-8", "replace")[:300] or "上游没有返回内容"

    if isinstance(data, dict):
        err = data.get("error")
        if isinstance(err, dict):
            for key in ("message_zh", "message", "msg"):
                if err.get(key):
                    return str(err[key])
        for key in ("message_zh", "message", "msg", "Message"):
            if data.get(key):
                return str(data[key])
        base = data.get("base_resp") or data.get("Response", {}).get("Error", {})
        if isinstance(base, dict) and (base.get("status_msg") or base.get("Message")):
            return str(base.get("status_msg") or base.get("Message"))
    return json.dumps(data, ensure_ascii=False)[:300]


class MojiServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, address, handler, video_api=True):
        super().__init__(address, handler)
        self.video_api = video_api
        self.video_api_key = env("TOKENHUB_API_KEY")
        self.video_enabled = video_api and bool(self.video_api_key)
        self.model = env("TOKENHUB_VIDEO_MODEL", DEFAULTS["TOKENHUB_VIDEO_MODEL"])
        self.base_url = env("TOKENHUB_BASE_URL", DEFAULTS["TOKENHUB_BASE_URL"]).rstrip("/")
        self.timeout = float(env("TOKENHUB_TIMEOUT", DEFAULTS["TOKENHUB_TIMEOUT"]))
        # 生图单独一把 Key，没配就复用视频的 Key
        self.image_api_key = env("TOKENHUB_IMAGE_API_KEY") or self.video_api_key
        self.image_enabled = video_api and bool(self.image_api_key)
        self.image_model = env("TOKENHUB_IMAGE_MODEL", DEFAULTS["TOKENHUB_IMAGE_MODEL"])
        self.image_timeout = float(env("TOKENHUB_IMAGE_TIMEOUT", DEFAULTS["TOKENHUB_IMAGE_TIMEOUT"]))
        self.tasks = {}          # task_id -> {"url": ..., "saved_at": ...}
        self.images = {}         # image_id -> {"url": ..., "format": ..., "size": ...}
        self.busy = 0

    # ---- TokenHub ----

    def _headers(self, key=None):
        return {
            "Authorization": "Bearer %s" % (key or self.video_api_key),
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def _open(self, request, timeout):
        return urllib.request.urlopen(request, timeout=timeout)

    def tokenhub_json(self, method, path, payload=None, key=None, timeout=None):
        url = self.base_url + path
        data = json_bytes(payload) if payload is not None else None
        req = urllib.request.Request(url, data=data, headers=self._headers(key), method=method)
        with self._open(req, timeout or self.timeout) as resp:
            raw = resp.read()
        return json.loads(raw.decode("utf-8", "replace"))

    def create_task(self, payload):
        return self.tokenhub_json("POST", "/v1/wand/minimax-video-v2/generation", payload)

    def get_task(self, task_id):
        return self.tokenhub_json(
            "GET", "/v1/wand/minimax-video-v2/tasks/%s" % urllib.parse.quote(task_id, safe="")
        )

    def create_image(self, payload):
        return self.tokenhub_json(
            "POST",
            "/v1/wand/si-image/generation",
            payload,
            key=self.image_api_key,
            timeout=self.image_timeout,
        )

    def remember_task(self, task_id, url):
        if len(self.tasks) > 120:
            self.tasks.clear()
        self.tasks[task_id] = {"url": url, "saved_at": int(time.time())}

    def remember_image(self, image_id, url, fmt, size):
        if len(self.images) > 120:
            self.images.clear()
        self.images[image_id] = {
            "url": url,
            "format": (fmt or "png").lower(),
            "size": size or "",
            "saved_at": int(time.time()),
        }


class Handler(SimpleHTTPRequestHandler):
    server_version = "1moji/1.0"
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, directory=None, **kwargs):
        super().__init__(*args, directory=ROOT if directory is None else directory, **kwargs)

    # ---------- helpers ----------

    def send_json(self, status, payload):
        body = json_bytes(payload)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def fail(self, status, code, message, extra=None):
        payload = {"ok": False, "error": {"code": code, "message": message}}
        if extra:
            payload["error"].update(extra)
        self.send_json(status, payload)

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return None
        if length > MAX_BODY:
            raise ValueError("请求体过大（上限 24MB），请换更小的首帧图片")
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except ValueError:
            raise ValueError("请求体不是合法 JSON")

    def api_path(self):
        parsed = urllib.parse.urlparse(self.path)
        return parsed.path, urllib.parse.parse_qs(parsed.query)

    # ---------- HTTP methods ----------

    def do_GET(self):
        path, query = self.api_path()
        if path.startswith("/api/"):
            self.handle_api_get(path, query)
            return
        super().do_GET()

    def do_HEAD(self):
        path, _ = self.api_path()
        if path.startswith("/api/"):
            self.send_response(200)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        super().do_HEAD()

    def do_POST(self):
        path, query = self.api_path()
        if not path.startswith("/api/"):
            self.send_error(405, "Method Not Allowed")
            return
        if path == "/api/video/generate":
            self.handle_generate()
            return
        if path == "/api/video/compress":
            self.handle_video_compress(query)
            return
        if path == "/api/image/generate":
            self.handle_image_generate()
            return
        self.send_error(404, "Not Found")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Allow", "GET, POST, HEAD, OPTIONS")
        self.send_header("Content-Length", "0")
        self.end_headers()

    # ---------- API ----------

    def require_video_api(self):
        srv = self.server
        if not srv.video_api:
            self.fail(
                403,
                "video_disabled",
                "视频生成接口在这个启动方式下已关闭（公网预览不转发 API Key）。本机请用 start.command。",
            )
            return False
        if not srv.video_enabled:
            self.fail(
                503,
                "missing_key",
                "还没有配置 TokenHub API Key。把 .env.example 复制成 .env 并填入 TOKENHUB_API_KEY，然后重启服务。",
            )
            return False
        return True

    def require_image_api(self):
        srv = self.server
        if not srv.video_api:
            self.fail(
                403,
                "image_disabled",
                "生图接口在这个启动方式下已关闭（公网预览不转发 API Key）。本机请用 start.command。",
            )
            return False
        if not srv.image_enabled:
            self.fail(
                503,
                "missing_key",
                "还没有配置生图 Key。在 .env 里填 TOKENHUB_IMAGE_API_KEY（或复用 TOKENHUB_API_KEY），然后重启服务。",
            )
            return False
        return True

    def handle_api_get(self, path, query):
        srv = self.server

        if path == "/api/image/config":
            self.send_json(
                200,
                {
                    "ok": True,
                    "enabled": bool(srv.image_enabled),
                    "reason": "ok" if srv.image_enabled else ("disabled" if not srv.video_api else "missing_key"),
                    "model": srv.image_model,
                    "limits": {
                        "sizes": list(IMAGE_SIZES),
                        "maxPrompt": IMAGE_PROMPT_MAX,
                        "maxRefs": IMAGE_MAX_REFS,
                        "maxRefBytes": MAX_FRAME,
                    },
                },
            )
            return

        image_match = re.match(r"^/api/image/([a-f0-9]{8,64})/file$", path)
        if image_match:
            if not self.require_image_api():
                return
            self.serve_image_file(image_match.group(1), query)
            return

        if path == "/api/video/config":
            self.send_json(
                200,
                {
                    "ok": True,
                    "enabled": bool(srv.video_enabled),
                    "reason": "ok" if srv.video_enabled else ("disabled" if not srv.video_api else "missing_key"),
                    "model": srv.model,
                    "baseUrl": srv.base_url,
                    "limits": {
                        "duration": [DURATION_MIN, DURATION_MAX],
                        "resolutions": list(RESOLUTIONS),
                        "ratios": list(RATIOS),
                        "maxPrompt": MAX_PROMPT,
                        "maxFrameBytes": MAX_FRAME,
                    },
                },
            )
            return

        match = re.match(r"^/api/video/tasks/([^/]+?)(/file)?$", path)
        if not match:
            self.send_json(404, {"ok": False, "error": {"code": "not_found", "message": "接口不存在"}})
            return

        if not self.require_video_api():
            return

        task_id = urllib.parse.unquote(match.group(1))
        if not re.match(r"^[A-Za-z0-9._:-]{8,160}$", task_id):
            self.fail(400, "bad_task_id", "任务 ID 不合法")
            return

        if match.group(2):
            self.serve_video_file(task_id, query)
            return

        try:
            data = srv.get_task(task_id)
        except urllib.error.HTTPError as exc:
            body = exc.read() if hasattr(exc, "read") else b""
            self.fail(exc.code, "upstream_http_error", upstream_error_message(body))
            return
        except (urllib.error.URLError, socket.timeout, OSError) as exc:
            self.fail(502, "upstream_unreachable", "连不上 TokenHub：%s" % exc)
            return

        task = data.get("task") or {}
        status = str(task.get("status") or "").lower()
        content = task.get("content") or {}
        video_url = content.get("url") if isinstance(content, dict) else None
        if video_url:
            srv.remember_task(task_id, video_url)

        self.send_json(
            200,
            {
                "ok": True,
                "task": {
                    "id": task.get("id") or task_id,
                    "status": status,
                    "model": task.get("model") or srv.model,
                    "duration": task.get("duration"),
                    "resolution": task.get("resolution"),
                    "ratio": task.get("ratio"),
                    "videoUrl": video_url,
                    "error": task.get("error") or task.get("base_resp") or None,
                    "usage": task.get("usage") or None,
                },
                "requestId": data.get("request_id"),
            },
        )

    def handle_generate(self):
        srv = self.server
        if not self.require_video_api():
            return

        try:
            payload = self.read_json()
        except ValueError as exc:
            self.fail(400, "bad_request", str(exc))
            return
        if not isinstance(payload, dict):
            self.fail(400, "bad_request", "缺少请求体")
            return

        prompt = str(payload.get("prompt") or "").strip()
        if not prompt:
            self.fail(400, "empty_prompt", "请先在上方选好表情、动作和文案，再生成短片")
            return
        if len(prompt) > MAX_PROMPT:
            self.fail(400, "prompt_too_long", "生成提示最多 %d 个字符" % MAX_PROMPT)
            return

        try:
            duration = int(payload.get("duration") or DURATION_MIN)
        except (TypeError, ValueError):
            duration = DURATION_MIN
        duration = max(DURATION_MIN, min(DURATION_MAX, duration))

        resolution = str(payload.get("resolution") or "480P").upper()
        if resolution not in RESOLUTIONS:
            resolution = "480P"

        ratio = str(payload.get("ratio") or "1:1")
        if ratio not in RATIOS:
            ratio = "1:1"

        frame = payload.get("firstFrame")
        content = [{"type": "text", "text": prompt}]
        if frame:
            if not isinstance(frame, str) or not frame.startswith("data:image/"):
                self.fail(400, "bad_frame", "首帧必须是 PNG / JPEG 的 data URL")
                return
            if len(frame) > MAX_FRAME * 1.4:
                self.fail(400, "frame_too_large", "首帧图片太大，请换小一点的图")
                return
            content.append(
                {
                    "type": "image_url",
                    "image_url": {"url": frame},
                    "role": "first_frame",
                }
            )

        if srv.busy >= 3:
            self.fail(429, "busy", "本机同时最多跑 3 个视频任务，等一个完成再试")
            return

        body = {
            "model": srv.model,
            "content": content,
            "resolution": resolution,
            "duration": duration,
            "aigc_watermark": bool(payload.get("watermark")),
        }
        # 图生视频的画幅由首帧决定；文生视频必须显式指定且不能是 adaptive
        if not frame:
            body["ratio"] = ratio

        srv.busy += 1
        try:
            data = srv.create_task(body)
        except urllib.error.HTTPError as exc:
            raw = exc.read() if hasattr(exc, "read") else b""
            self.fail(
                exc.code if exc.code >= 400 else 502,
                "upstream_http_error",
                upstream_error_message(raw),
                {"upstreamStatus": exc.code},
            )
            return
        except (urllib.error.URLError, socket.timeout, OSError) as exc:
            self.fail(502, "upstream_unreachable", "连不上 TokenHub：%s" % exc)
            return
        finally:
            srv.busy -= 1

        task_id = data.get("task_id")
        if not task_id:
            self.fail(502, "no_task_id", "TokenHub 没有返回 task_id：%s" % json.dumps(data, ensure_ascii=False)[:300])
            return

        self.send_json(
            200,
            {
                "ok": True,
                "taskId": task_id,
                "requestId": data.get("request_id"),
                "model": srv.model,
                "duration": duration,
                "resolution": resolution,
                "hasFirstFrame": bool(frame),
            },
        )

    def handle_image_generate(self):
        srv = self.server
        if not self.require_image_api():
            return

        try:
            payload = self.read_json()
        except ValueError as exc:
            self.fail(400, "bad_request", str(exc))
            return
        if not isinstance(payload, dict):
            self.fail(400, "bad_request", "缺少请求体")
            return

        prompt = str(payload.get("prompt") or "").strip()
        if not prompt:
            self.fail(400, "empty_prompt", "请先在上方选好表情、动作和文案，再生成图片")
            return
        if len(prompt) > IMAGE_PROMPT_MAX:
            self.fail(400, "prompt_too_long", "生成提示最多 %d 个字符" % IMAGE_PROMPT_MAX)
            return

        size = str(payload.get("size") or "1K").upper()
        if size == "1.5K":
            size = "1.5K"
        if size not in IMAGE_SIZES:
            size = "1K"

        transparent = bool(payload.get("transparent"))

        refs = payload.get("references")
        if refs is None:
            single = payload.get("reference")
            refs = [single] if single else []
        if not isinstance(refs, list):
            self.fail(400, "bad_reference", "参考图参数格式不对")
            return
        refs = [ref for ref in refs if ref]
        if len(refs) > IMAGE_MAX_REFS:
            self.fail(400, "too_many_references", "最多同时带 %d 张参考图" % IMAGE_MAX_REFS)
            return
        for ref in refs:
            if not isinstance(ref, str) or not ref.startswith("data:image/"):
                self.fail(400, "bad_reference", "参考图必须是 PNG / JPEG 的 data URL")
                return
            if len(ref) > MAX_FRAME * 1.4:
                self.fail(400, "reference_too_large", "参考图太大，换一张小一点的")
                return

        body = {
            "model": srv.image_model,
            "prompt": prompt,
            "size": size,
            "response_format": "url",
            "watermark": bool(payload.get("watermark")),
        }
        if transparent:
            body["background"] = "transparent"
            body["output_format"] = "png"
        if refs:
            body["images"] = refs

        srv.busy += 1
        try:
            data = srv.create_image(body)
        except urllib.error.HTTPError as exc:
            raw = exc.read() if hasattr(exc, "read") else b""
            self.fail(
                exc.code if exc.code >= 400 else 502,
                "upstream_http_error",
                upstream_error_message(raw),
                {"upstreamStatus": exc.code},
            )
            return
        except (urllib.error.URLError, socket.timeout, OSError) as exc:
            self.fail(502, "upstream_unreachable", "连不上 TokenHub：%s" % exc)
            return
        finally:
            srv.busy -= 1

        items = data.get("data") if isinstance(data, dict) else None
        if not items:
            self.fail(
                502,
                "no_image",
                "TokenHub 没有返回图片：%s" % json.dumps(data, ensure_ascii=False)[:300],
            )
            return
        item = items[0] or {}
        url = item.get("url")
        if not url:
            self.fail(502, "no_image_url", "TokenHub 没有返回图片地址，请重试")
            return

        image_id = uuid.uuid4().hex
        fmt = (item.get("output_format") or ("png" if transparent else "jpeg")).lower()
        srv.remember_image(image_id, url, fmt, item.get("size"))

        self.send_json(
            200,
            {
                "ok": True,
                "id": image_id,
                "model": data.get("model") or srv.image_model,
                "size": item.get("size"),
                "format": fmt,
                "background": item.get("background"),
                "requestId": data.get("request_id"),
                "usage": data.get("tokenhub_usage"),
            },
        )

    def handle_video_compress(self, query):
        """只在用户点击下载时压缩；生成与预览始终使用原始视频。"""
        srv = self.server
        if not srv.video_api:
            self.fail(403, "compression_disabled", "当前启动方式关闭了视频压缩，本机请用 start.command。")
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            self.fail(400, "empty_video", "没有收到原始视频")
            return
        if length > MAX_VIDEO_BODY:
            self.fail(413, "video_too_large", "原始视频超过 200MB，无法在本机压缩")
            return

        avconvert = shutil.which("avconvert")
        ffmpeg = shutil.which("ffmpeg")
        if not avconvert and not ffmpeg:
            self.fail(501, "compression_unavailable", "这台电脑没有可用的视频编码器，请使用“原版下载”。")
            return

        raw = self.rfile.read(length)
        if len(raw) != length:
            self.fail(400, "incomplete_video", "原始视频没有传完整，请再试一次")
            return
        name = (query.get("name") or ["1moji-ai-video-compressed.mp4"])[0]
        name = re.sub(r"[^\w\u4e00-\u9fa5.-]+", "-", name)[:80] or "1moji-ai-video-compressed.mp4"
        if not name.lower().endswith(".mp4"):
            name += ".mp4"

        try:
            with tempfile.TemporaryDirectory(prefix="1moji-video-") as folder:
                source = os.path.join(folder, "original.mp4")
                output = os.path.join(folder, "compressed.mp4")
                with open(source, "wb") as fh:
                    fh.write(raw)
                if avconvert:
                    command = [
                        avconvert,
                        "--source", source,
                        "--preset", "PresetMediumQuality",
                        "--output", output,
                        "--replace",
                    ]
                else:
                    command = [
                        ffmpeg,
                        "-hide_banner", "-loglevel", "error", "-y",
                        "-i", source,
                        "-vf", "scale='min(640,iw)':-2",
                        "-c:v", "libx264", "-preset", "medium", "-crf", "28",
                        "-c:a", "aac", "-b:a", "96k",
                        "-movflags", "+faststart",
                        output,
                    ]
                try:
                    result = subprocess.run(
                        command,
                        stdout=subprocess.PIPE,
                        stderr=subprocess.PIPE,
                        timeout=180,
                        check=False,
                    )
                except subprocess.TimeoutExpired:
                    self.fail(504, "compression_timeout", "压缩超过 3 分钟，请改用“原版下载”。")
                    return
                if result.returncode != 0 or not os.path.exists(output) or os.path.getsize(output) == 0:
                    detail = (result.stderr or result.stdout or b"").decode("utf-8", "replace")[-240:]
                    self.fail(500, "compression_failed", "视频压缩失败，请改用“原版下载”。%s" % detail)
                    return
                with open(output, "rb") as fh:
                    compressed = fh.read()
        except OSError as exc:
            self.fail(500, "compression_io_error", "压缩时读写文件失败：%s" % exc)
            return

        ascii_name = name.encode("ascii", "ignore").decode("ascii").strip("-._ ") or "1moji-ai-video-compressed.mp4"
        self.send_response(200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Content-Length", str(len(compressed)))
        self.send_header("X-Original-Size", str(len(raw)))
        self.send_header("X-Compressed-Size", str(len(compressed)))
        self.send_header(
            "Content-Disposition",
            'attachment; filename="%s"; filename*=UTF-8\'\'%s' % (ascii_name, urllib.parse.quote(name)),
        )
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(compressed)
        except (BrokenPipeError, ConnectionResetError):
            return

    def serve_video_file(self, task_id, query):
        srv = self.server
        record = srv.tasks.get(task_id)
        if not record or not record.get("url"):
            try:
                data = srv.get_task(task_id)
            except urllib.error.HTTPError as exc:
                body = exc.read() if hasattr(exc, "read") else b""
                self.fail(exc.code, "upstream_http_error", upstream_error_message(body))
                return
            except (urllib.error.URLError, socket.timeout, OSError) as exc:
                self.fail(502, "upstream_unreachable", "连不上 TokenHub：%s" % exc)
                return
            task = data.get("task") or {}
            url = (task.get("content") or {}).get("url")
            if not url:
                self.fail(409, "video_not_ready", "视频还没生成完，稍后再试")
                return
            srv.remember_task(task_id, url)
            record = srv.tasks[task_id]

        name = (query.get("name") or ["1moji-ai-video.mp4"])[0]
        name = re.sub(r"[^\w\u4e00-\u9fa5.-]+", "-", name)[:80] or "1moji-ai-video.mp4"
        if not name.lower().endswith(".mp4"):
            name += ".mp4"
        self._stream_remote(record["url"], name, "1moji-ai-video.mp4", "video/mp4")

    def serve_image_file(self, image_id, query):
        srv = self.server
        record = srv.images.get(image_id)
        if not record or not record.get("url"):
            self.fail(404, "image_expired", "这张图已经过期了，重新生成一次吧")
            return

        fmt = record.get("format") or "png"
        ext = "jpg" if fmt in ("jpg", "jpeg") else "png"
        mime = "image/jpeg" if ext == "jpg" else "image/png"
        name = (query.get("name") or ["1moji-ai-image.%s" % ext])[0]
        name = re.sub(r"[^\w\u4e00-\u9fa5.-]+", "-", name)[:80] or "1moji-ai-image.%s" % ext
        if not name.lower().endswith((".png", ".jpg", ".jpeg")):
            name += ".%s" % ext
        self._stream_remote(record["url"], name, "1moji-ai-image.%s" % ext, mime)

    def _stream_remote(self, url, name, fallback_name, mime_fallback):
        parts = urllib.parse.urlsplit(url)
        if parts.scheme != "https" or not REMOTE_URL_HOST.match(parts.hostname or ""):
            self.fail(400, "untrusted_host", "文件地址不在可信域名内，已拒绝下载")
            return

        headers = {"User-Agent": "1moji/1.0"}
        range_header = self.headers.get("Range")
        if range_header:
            headers["Range"] = range_header

        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            resp = urllib.request.urlopen(req, timeout=60)
        except urllib.error.HTTPError as exc:
            self.fail(exc.code, "remote_fetch_failed", "文件下载失败（HTTP %s）" % exc.code)
            return
        except (urllib.error.URLError, socket.timeout, OSError) as exc:
            self.fail(502, "remote_fetch_failed", "文件下载失败：%s" % exc)
            return

        with resp:
            status = getattr(resp, "status", 200)
            self.send_response(status if status in (200, 206) else 200)
            self.send_header("Content-Type", resp.headers.get("Content-Type", mime_fallback))
            length = resp.headers.get("Content-Length")
            if length:
                self.send_header("Content-Length", length)
            else:
                self.close_connection = True
                self.send_header("Connection", "close")
            content_range = resp.headers.get("Content-Range")
            if content_range:
                self.send_header("Content-Range", content_range)
            self.send_header("Accept-Ranges", "bytes")
            ascii_name = name.encode("ascii", "ignore").decode("ascii").strip("-._ ")
            if not ascii_name:
                ascii_name = fallback_name
            self.send_header(
                "Content-Disposition",
                'attachment; filename="%s"; filename*=UTF-8\'\'%s'
                % (ascii_name, urllib.parse.quote(name)),
            )
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            try:
                while True:
                    chunk = resp.read(64 * 1024)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError):
                return

    # ---------- static files ----------

    def translate_path(self, path):
        # 去掉 query，交给父类做目录拼接
        path = path.split("?", 1)[0].split("#", 1)[0]
        path = posixpath.normpath(urllib.parse.unquote(path))
        parts = [part for part in path.split("/") if part and part not in (".", "..")]
        if not parts:
            return os.path.join(ROOT, "index.html")
        base = parts[-1]
        if base in BLOCKED_FILES or base.startswith(".") or base.lower().endswith(BLOCKED_SUFFIX):
            return os.path.join(ROOT, ".blocked-not-found")
        if ".git" in parts:
            return os.path.join(ROOT, ".blocked-not-found")
        target = os.path.join(ROOT, *parts)
        if os.path.isdir(target):
            target = os.path.join(target, "index.html")
        return target

    def end_headers(self):
        path = self.path.split("?", 1)[0]
        if not path.startswith("/api/"):
            if path.endswith((".html", ".js", ".css")) or path in ("/", ""):
                self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        verb = getattr(self, "command", None) or "-"
        if "/api/" in self.path:
            sys.stderr.write("[1moji] %s %s\n" % (verb, self.path))
        elif verb != "GET":
            sys.stderr.write("[1moji] %s %s\n" % (verb, self.path))


def main():
    parser = argparse.ArgumentParser(description="1moji 本地静态站 + TokenHub 视频代理")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument(
        "--no-video-api",
        "--no-ai-api",
        action="store_true",
        dest="no_ai",
        help="关闭所有 AI 接口（公网预览用）",
    )
    args = parser.parse_args()

    server = MojiServer((args.bind, args.port), Handler, video_api=not args.no_ai)
    shown_host = "127.0.0.1" if args.bind in ("", "0.0.0.0") else args.bind
    url = "http://%s:%d/index.html" % (shown_host, args.port)

    print("")
    print("  1moji · 本地服务已启动")
    print("  站点：%s" % url)
    if args.bind == "0.0.0.0":
        print("  局域网内其他设备可以用本机 IP:%d 访问" % args.port)
    if not server.video_api:
        print("  AI 接口：已关闭（--no-ai-api）")
    else:
        if server.video_enabled:
            print("  视频生成：已启用 · %s · %s" % (server.model, server.base_url))
        else:
            print("  视频生成：未配置 API Key（复制 .env.example 为 .env 并填写）")
        if server.image_enabled:
            print("  AI 生图：已启用 · %s" % server.image_model)
        else:
            print("  AI 生图：未配置 API Key（TOKENHUB_IMAGE_API_KEY）")
    print("")
    sys.stdout.flush()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  已停止 1moji 本地服务。")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
