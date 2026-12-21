#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1moji · 表情包制造所 本地服务器

= 静态站点 + SQLite 账号会话 / 公开作品内容 + fal 视频 / FLUX.2 Pro Edit 生图代理（API Key 只留在本机 .env，不进浏览器）。

用法:
    python3 server.py                      # http://127.0.0.1:8787
    python3 server.py --bind 0.0.0.0       # 局域网可访问
    python3 server.py --ssl-cert server.crt --ssl-key server.key  # HTTPS
    python3 server.py --no-ai-api          # 关闭所有 AI 接口（公网临时预览用）

配置写在同目录 .env（参考 .env.example），环境变量优先。
"""

import argparse
import base64
import binascii
import hashlib
import http.cookies
import json
import os
import posixpath
import re
import shutil
import socket
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import uuid
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import auth
import content as content_module
import creations_store
import ip_description
import voice_bridge

ROOT = os.path.dirname(os.path.abspath(__file__))
ENV_FILE = os.path.join(ROOT, ".env")
HOLO_DIR = os.path.join(ROOT, "runtime", "holographic")
HOLO_STATE_FILE = os.path.join(HOLO_DIR, "state.json")
HOLO_LOCK = threading.Lock()


def read_holographic_state():
    with HOLO_LOCK:
        try:
            with open(HOLO_STATE_FILE, "r", encoding="utf-8") as handle:
                state = json.load(handle)
                if isinstance(state, dict):
                    return state
        except (OSError, ValueError):
            pass
        return {"version": 0, "video": None, "audio": {"enabled": True, "volume": 1}}


def write_holographic_state(state):
    os.makedirs(HOLO_DIR, exist_ok=True)
    target = HOLO_STATE_FILE
    temp_path = target + ".tmp"
    with HOLO_LOCK:
        with open(temp_path, "w", encoding="utf-8") as handle:
            json.dump(state, handle, ensure_ascii=False)
        os.replace(temp_path, target)

DEFAULTS = {
    "VIDEO_PROVIDER": "fal",
    "FAL_KEY": "",
    "FAL_MODEL": "minimax/h3-max-turbo/text-to-video",
    "FAL_IMAGE_MODEL": "minimax/h3-max-turbo/image-to-video",
    "FAL_TIMEOUT": "60",
    "FAL_UPLOAD_TIMEOUT": "90",
    "IMAGE_PROVIDER": "fal",
    "FAL_FLUX_EDIT_MODEL": "fal-ai/flux-2-pro/edit",
    "FAL_CANDIDATE_MODEL": "fal-ai/flux-2-pro/edit",
    "FAL_CANDIDATE_FALLBACK_MODEL": "fal-ai/flux/schnell",
    "FAL_IMAGE_TIMEOUT": "240",
    "TOKENHUB_API_KEY": "",
    "TOKENHUB_BASE_URL": "https://tokenhub.tencentmaas.com",
    "TOKENHUB_VIDEO_MODEL": "minimax-video-h3-lite",
    "TOKENHUB_TIMEOUT": "150",
    "TOKENHUB_IMAGE_API_KEY": "",
    "TOKENHUB_IMAGE_MODEL": "seedream-image-v5.0-pro",
    "TOKENHUB_IMAGE_TIMEOUT": "240",
    "TOKENHUB_TEXT_API_KEY": "",
    "TOKENHUB_TEXT_MODEL": ip_description.DEFAULT_MODEL,
    "TOKENHUB_TEXT_TIMEOUT": "60",
}

FAL_QUEUE_BASE = "https://queue.fal.run"
FAL_REST_BASE = "https://rest.fal.ai"
DURATION_MIN = 2
DURATION_MAX = 15
RESOLUTIONS = ("480P", "768P")
RATIOS = ("21:9", "16:9", "4:3", "1:1", "3:4", "9:16")

MAX_PROMPT = 7000
MAX_BODY = 24 * 1024 * 1024          # 24MB，base64 首帧 / 参考图足够
MAX_VIDEO_BODY = 200 * 1024 * 1024   # 下载时压缩的原始短片上限 200MB
MAX_FRAME = 10 * 1024 * 1024         # 首帧图片 ≤ 10MB（文档约束）
IMAGE_PROMPT_MAX = 900
IMAGE_SIZES = ("1K", "1.5K", "2K")
IMAGE_MAX_REFS = 3
REMOTE_URL_HOST = re.compile(
    r"^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:myqcloud\.com|tencentmaas\.com|tencentmaas\.cn|fal\.media)$",
    re.I,
)

BLOCKED_FILES = {".env", ".env.example", ".gitignore", "server.py", "requirements.txt"}
BLOCKED_SUFFIX = (
    ".py", ".pyc", ".log", ".env", ".db", ".sqlite", ".sqlite3",
    ".db-wal", ".db-shm", ".db-journal",
)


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


def decode_data_url_image(value):
    """校验并解码浏览器首帧，只允许文档约定的三种图片格式。"""
    match = re.match(r"^data:(image/(?:png|jpeg|webp));base64,(.+)$", value or "", re.S)
    if not match:
        raise ValueError("首帧必须是 PNG / JPG / WebP 的 base64 data URL")
    content_type, encoded = match.groups()
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("首帧图片的 base64 内容不完整")
    if not raw:
        raise ValueError("首帧图片为空")
    if len(raw) > MAX_FRAME:
        raise ValueError("首帧图片不能超过 10MB")
    signatures = {
        "image/png": raw.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/jpeg": raw.startswith(b"\xff\xd8\xff"),
        "image/webp": len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP",
    }
    if not signatures[content_type]:
        raise ValueError("首帧图片内容与声明的格式不一致")
    return raw, content_type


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
        for key in ("message_zh", "message", "msg", "Message", "detail"):
            if data.get(key):
                return str(data[key])
        base = data.get("base_resp") or data.get("Response", {}).get("Error", {})
        if isinstance(base, dict) and (base.get("status_msg") or base.get("Message")):
            return str(base.get("status_msg") or base.get("Message"))
    return json.dumps(data, ensure_ascii=False)[:300]


class MojiServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, address, handler, video_api=True, auth_db_path=None, auth_iterations=260000):
        super().__init__(address, handler)
        self.video_api = video_api
        self.tls_enabled = False
        self.auth_db_path = auth_db_path or os.path.join(ROOT, "data", "moji.db")
        self.auth = auth.AuthStore(self.auth_db_path, iterations=auth_iterations)
        self.content = content_module.ContentStore(self.auth_db_path)
        self.creations = creations_store.CreationStore(self.auth_db_path)
        self.auth_rate = {}
        self.auth_rate_lock = threading.Lock()
        self.video_provider = env("VIDEO_PROVIDER", DEFAULTS["VIDEO_PROVIDER"]).strip().lower()
        if self.video_provider not in ("fal", "tokenhub"):
            self.video_provider = "fal"
        self.video_api_key = env("TOKENHUB_API_KEY")
        self.fal_api_key = env("FAL_KEY")
        self.fal_model = env("FAL_MODEL", DEFAULTS["FAL_MODEL"]).strip("/")
        self.fal_image_model = env("FAL_IMAGE_MODEL", DEFAULTS["FAL_IMAGE_MODEL"]).strip("/")
        self.upload_timeout = float(env("FAL_UPLOAD_TIMEOUT", DEFAULTS["FAL_UPLOAD_TIMEOUT"]))
        # TokenHub 生图地址必须独立于视频 base_url；视频切到 fal 后也不能改写生图上游。
        self.tokenhub_base_url = env("TOKENHUB_BASE_URL", DEFAULTS["TOKENHUB_BASE_URL"]).rstrip("/")
        if self.video_provider == "fal":
            self.video_enabled = video_api and bool(self.fal_api_key)
            self.model = self.fal_model
            self.base_url = FAL_QUEUE_BASE
            self.timeout = float(env("FAL_TIMEOUT", DEFAULTS["FAL_TIMEOUT"]))
        else:
            self.video_enabled = video_api and bool(self.video_api_key)
            self.model = env("TOKENHUB_VIDEO_MODEL", DEFAULTS["TOKENHUB_VIDEO_MODEL"])
            self.base_url = self.tokenhub_base_url
            self.timeout = float(env("TOKENHUB_TIMEOUT", DEFAULTS["TOKENHUB_TIMEOUT"]))
        # 生图默认使用 fal FLUX.2 Pro Edit；TokenHub Key 仍供文本模型和生图回退使用。
        self.image_provider = env("IMAGE_PROVIDER", DEFAULTS["IMAGE_PROVIDER"]).strip().lower()
        if self.image_provider not in ("fal", "tokenhub"):
            self.image_provider = "fal"
        self.image_api_key = env("TOKENHUB_IMAGE_API_KEY") or self.video_api_key
        if self.image_provider == "fal":
            self.image_enabled = video_api and bool(self.fal_api_key)
            self.image_model = env("FAL_FLUX_EDIT_MODEL", DEFAULTS["FAL_FLUX_EDIT_MODEL"]).strip("/")
            self.candidate_image_model = env("FAL_CANDIDATE_MODEL", DEFAULTS["FAL_CANDIDATE_MODEL"]).strip("/")
            self.candidate_fallback_model = env("FAL_CANDIDATE_FALLBACK_MODEL", DEFAULTS["FAL_CANDIDATE_FALLBACK_MODEL"]).strip("/")
            self.image_timeout = float(env("FAL_IMAGE_TIMEOUT", DEFAULTS["FAL_IMAGE_TIMEOUT"]))
        else:
            self.image_enabled = video_api and bool(self.image_api_key)
            self.image_model = env("TOKENHUB_IMAGE_MODEL", DEFAULTS["TOKENHUB_IMAGE_MODEL"])
            self.candidate_image_model = self.image_model
            self.image_timeout = float(env("TOKENHUB_IMAGE_TIMEOUT", DEFAULTS["TOKENHUB_IMAGE_TIMEOUT"]))
        self.flux_base_url = None
        # 随机描述使用 TokenHub 文本模型；独立 Key 优先，也可复用生图 / 通用 Key。
        self.text_api_key = env("TOKENHUB_TEXT_API_KEY") or self.image_api_key
        self.text_enabled = video_api and bool(self.text_api_key)
        self.text_model = env("TOKENHUB_TEXT_MODEL", DEFAULTS["TOKENHUB_TEXT_MODEL"])
        self.text_timeout = float(env("TOKENHUB_TEXT_TIMEOUT", DEFAULTS["TOKENHUB_TEXT_TIMEOUT"]))
        self.description_generator = ip_description.DescriptionGenerator(
            self.create_chat_completion,
            model=self.text_model,
        )
        self.tasks = {}          # task_id -> 上游地址、模型、参数、视频 URL 等
        self.images = {}         # image_id -> {"url": ..., "format": ..., "size": ...}
        self.upload_cache = {}   # 图片 SHA-256 -> fal CDN URL 与上传时间
        self.busy = 0
        # 语音 Key 与 TokenHub 完全分离，绝不从浏览器请求中读取。
        self.voice_manager = voice_bridge.VoiceManager(
            api_key=env("DOUBAO_API_KEY"),
            enabled=video_api,
            model=env("DOUBAO_VOICE_MODEL", voice_bridge.DEFAULT_MODEL),
            voice=env("DOUBAO_VOICE_ID", voice_bridge.DEFAULT_VOICE),
            ws_url=env("DOUBAO_VOICE_WS_URL", voice_bridge.DEFAULT_WS_URL),
            text_completion=self.create_chat_completion if self.text_enabled else None,
            text_model=self.text_model,
        )

    def server_close(self):
        self.voice_manager.close()
        super().server_close()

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
        url = self.tokenhub_base_url + path
        data = json_bytes(payload) if payload is not None else None
        req = urllib.request.Request(url, data=data, headers=self._headers(key), method=method)
        with self._open(req, timeout or self.timeout) as resp:
            raw = resp.read()
        return json.loads(raw.decode("utf-8", "replace"))

    # ---- fal（异步队列 + CDN 首帧上传） ----

    def _fal_headers(self):
        return {
            "Authorization": "Key %s" % self.fal_api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "1moji/1.0",
        }

    def _checked_fal_service_url(self, url):
        parts = urllib.parse.urlsplit(url or "")
        if parts.scheme != "https" or (parts.hostname or "").lower() not in ("queue.fal.run", "rest.fal.ai"):
            raise urllib.error.URLError("fal 返回了不受信任的 API 地址")
        return url

    def fal_json(self, method, url, payload=None, timeout=None):
        url = self._checked_fal_service_url(url)
        data = json_bytes(payload) if payload is not None else None
        req = urllib.request.Request(url, data=data, headers=self._fal_headers(), method=method)
        with self._open(req, timeout or self.timeout) as resp:
            raw = resp.read()
        return json.loads(raw.decode("utf-8", "replace")) if raw else {}

    def fal_upload_image(self, raw, content_type):
        """小图单次上传到 fal CDN，返回模型可读取的 HTTPS URL。"""
        extension = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}[content_type]
        initiated = self.fal_json(
            "POST",
            FAL_REST_BASE + "/storage/upload/initiate?storage_type=fal-cdn-v3",
            {"file_name": "1moji-%s.%s" % (uuid.uuid4().hex, extension), "content_type": content_type},
            timeout=getattr(self, "upload_timeout", self.timeout),
        )
        upload_url = initiated.get("upload_url")
        file_url = initiated.get("file_url")
        if not upload_url or not file_url:
            raise urllib.error.URLError("fal 上传接口没有返回 upload_url / file_url")
        if urllib.parse.urlsplit(upload_url).scheme != "https":
            raise urllib.error.URLError("fal 返回了不安全的上传地址")
        parts = urllib.parse.urlsplit(file_url)
        if parts.scheme != "https" or not REMOTE_URL_HOST.match(parts.hostname or ""):
            raise urllib.error.URLError("fal 返回了不受信任的图片地址")
        req = urllib.request.Request(
            upload_url,
            data=raw,
            headers={"Content-Type": content_type, "User-Agent": "1moji/1.0"},
            method="PUT",
        )
        with self._open(req, getattr(self, "upload_timeout", self.timeout)) as resp:
            resp.read()
        return file_url

    def fal_upload_image_cached(self, raw, content_type):
        """同图短期复用；仅上传阶段可重试，绝不在这里提交模型任务。"""
        digest = hashlib.sha256(raw).hexdigest()
        cache = getattr(self, "upload_cache", None)
        if cache is None:
            cache = self.upload_cache = {}
        now = time.time()
        record = cache.get(digest)
        if record and now - record["saved_at"] < 6 * 3600:
            return record["url"]
        last_error = None
        for attempt in range(2):
            try:
                url = self.fal_upload_image(raw, content_type)
                if len(cache) >= 48:
                    cache.clear()
                cache[digest] = {"url": url, "saved_at": now}
                return url
            except urllib.error.HTTPError as exc:
                # 鉴权或参数错误重试无意义；限流和服务端故障才允许再传一次。
                if exc.code != 429 and exc.code < 500:
                    raise
                last_error = exc
            except (urllib.error.URLError, socket.timeout, OSError) as exc:
                last_error = exc
            if attempt == 0:
                sys.stderr.write("[1moji] fal 首帧上传失败，1 秒后仅重试上传（未提交模型任务）\n")
                time.sleep(1)
        raise last_error

    def create_fal_task(self, model, payload):
        return self.fal_json("POST", FAL_QUEUE_BASE + "/" + model.strip("/"), payload)

    def create_task(self, payload):
        return self.tokenhub_json("POST", "/v1/wand/minimax-video-v2/generation", payload)

    def get_fal_task(self, task_id):
        record = self.tasks.get(task_id) or {}
        request_id = task_id.split(":", 1)[1] if ":" in task_id else task_id
        model = record.get("model") or (self.fal_image_model if task_id.startswith("fal-i2v:") else self.fal_model)
        base = FAL_QUEUE_BASE + "/" + model + "/requests/" + urllib.parse.quote(request_id, safe="")
        status_url = record.get("status_url") or base + "/status"
        status = self.fal_json("GET", status_url)
        upstream_status = str(status.get("status") or "").upper()
        response_url = status.get("response_url") or record.get("response_url") or base
        task = {
            "id": task_id,
            "model": model,
            "duration": record.get("duration"),
            "resolution": record.get("resolution"),
            "ratio": record.get("ratio"),
            "queuePosition": status.get("queue_position"),
        }
        if upstream_status == "IN_QUEUE":
            task["status"] = "queued"
        elif upstream_status == "IN_PROGRESS":
            task["status"] = "running"
        elif upstream_status == "COMPLETED" and status.get("error"):
            task["status"] = "failed"
            task["error"] = status.get("error")
        elif upstream_status == "COMPLETED":
            result = self.fal_json("GET", response_url)
            video = result.get("video") if isinstance(result, dict) else None
            video_url = video.get("url") if isinstance(video, dict) else None
            if not video_url:
                task["status"] = "failed"
                task["error"] = "fal 任务已完成，但结果中没有 video.url"
            else:
                task["status"] = "succeeded"
                task["content"] = {"url": video_url}
                task["usage"] = {"timings": result.get("timings"), "metrics": status.get("metrics")}
                self.remember_task(task_id, video_url)
                if not record.get("completed_logged"):
                    record["completed_logged"] = True
                    sys.stderr.write(
                        "[1moji] fal completed request_id=%s model=%s duration=%s resolution=%s\n"
                        % (request_id, model, record.get("duration"), record.get("resolution"))
                    )
        else:
            task["status"] = "failed"
            task["error"] = "fal 返回了未知任务状态：%s" % (upstream_status or "空状态")
        record.update({"status_url": status_url, "response_url": response_url, "saved_at": int(time.time())})
        self.tasks[task_id] = record
        return {"task": task, "request_id": status.get("request_id") or request_id}

    def get_task(self, task_id):
        if task_id.startswith(("fal-i2v:", "fal-t2v:")):
            return self.get_fal_task(task_id)
        return self.tokenhub_json(
            "GET", "/v1/wand/minimax-video-v2/tasks/%s" % urllib.parse.quote(task_id, safe="")
        )

    def fal_wait_result(self, model, submission, timeout=None):
        """等待一个 fal 队列任务，只重试查询，不重复提交付费请求。"""
        request_id = str(submission.get("request_id") or "")
        if not re.match(r"^[A-Za-z0-9._:-]{8,160}$", request_id):
            raise urllib.error.URLError("fal 没有返回有效的 request_id")
        base = FAL_QUEUE_BASE + "/" + model + "/requests/" + urllib.parse.quote(request_id, safe="")
        status_url = submission.get("status_url") or base + "/status"
        response_url = submission.get("response_url") or base
        deadline = time.monotonic() + float(timeout or self.image_timeout)
        while True:
            status = self.fal_json("GET", status_url, timeout=self.image_timeout)
            response_url = status.get("response_url") or response_url
            state = str(status.get("status") or "").upper()
            if state == "COMPLETED":
                if status.get("error"):
                    raise urllib.error.URLError("fal 生图失败：%s" % status.get("error"))
                result = self.fal_json("GET", response_url, timeout=self.image_timeout)
                return result, request_id, status
            if state not in ("IN_QUEUE", "IN_PROGRESS"):
                raise urllib.error.URLError("fal 返回了未知生图状态：%s" % (state or "空状态"))
            if time.monotonic() >= deadline:
                raise socket.timeout("fal 生图等待超时，请稍后在 fal 控制台查看任务")
            time.sleep(1)

    def default_flux_image_url(self):
        """没有参考图时使用 1024×1024 白底，满足 Edit 必须输入图片的约束。"""
        if self.flux_base_url:
            return self.flux_base_url
        with open(os.path.join(ROOT, "assets", "img", "flux-edit-base.png"), "rb") as fh:
            raw = fh.read()
        self.flux_base_url = self.fal_upload_image(raw, "image/png")
        return self.flux_base_url

    def create_flux_edit(self, payload):
        started = time.monotonic()
        image_urls = []
        for reference in payload.get("images") or []:
            raw, content_type = decode_data_url_image(reference)
            image_urls.append(self.fal_upload_image_cached(raw, content_type))
        if not image_urls:
            image_urls = [self.default_flux_image_url()]
        upload_seconds = time.monotonic() - started

        transparent = payload.get("background") == "transparent" or payload.get("output_format") == "png"
        prompt = payload["prompt"]
        if transparent:
            prompt += (
                "\nOutput the isolated subject with a genuinely transparent alpha-channel background "
                "and clean edges. Do not draw a checkerboard or a white background."
            )
        body = {
            "prompt": prompt,
            "image_urls": image_urls,
            "image_size": "auto",
            "safety_tolerance": "2",
            "enable_safety_checker": True,
            "output_format": "png" if transparent else "jpeg",
            "sync_mode": False,
        }
        model_started = time.monotonic()
        submission = self.create_fal_task(self.image_model, body)
        result, request_id, status = self.fal_wait_result(self.image_model, submission)
        model_seconds = time.monotonic() - model_started
        sys.stderr.write(
            "[1moji] fal image completed request_id=%s model=%s refs=%d upload=%.2fs model=%.2fs\n"
            % (request_id, self.image_model, len(image_urls), upload_seconds, model_seconds)
        )
        images = result.get("images") if isinstance(result, dict) else None
        item = images[0] if images else {}
        width, height = item.get("width"), item.get("height")
        size = "%sx%s" % (width, height) if width and height else "auto"
        return {
            "data": [{
                "url": item.get("url"),
                "output_format": "png" if transparent else "jpeg",
                "size": size,
            }] if item.get("url") else [],
            "model": self.image_model,
            "request_id": request_id,
            "seed": result.get("seed") if isinstance(result, dict) else None,
            "fal_usage": {
                "uploadSeconds": round(upload_seconds, 3),
                "modelSeconds": round(model_seconds, 3),
                "totalServerSeconds": round(time.monotonic() - started, 3),
                "metrics": status.get("metrics"),
            },
        }

    def create_flux_candidate(self, payload):
        """无参考图的候选 IP：使用更快的纯文本生图模型，避免 edit 模型排队。"""
        started = time.monotonic()
        model = getattr(self, "candidate_image_model", "") or self.image_model
        fallback = getattr(self, "candidate_fallback_model", "")
        body = {
            "prompt": payload["prompt"],
            "image_size": "square_hd",
            "num_images": 3 if payload.get("candidateBatch") else 1,
            "sync_mode": False,
            "output_format": "jpeg",
            "enable_safety_checker": True,
        }
        try:
            result, request_id, status, used_model = self._run_candidate_model(model, body)
        except Exception:
            if not fallback or fallback == model:
                raise
            result, request_id, status, used_model = self._run_candidate_model(fallback, body)
        model_seconds = time.monotonic() - started
        sys.stderr.write(
            "[1moji] fal candidate completed request_id=%s model=%s model=%.2fs\n"
            % (request_id, used_model, model_seconds)
        )
        images = result.get("images") if isinstance(result, dict) else None
        items = []
        for item in images or []:
            if not item.get("url"):
                continue
            width, height = item.get("width"), item.get("height")
            items.append({
                "url": item["url"],
                "output_format": "jpeg",
                "size": "%sx%s" % (width, height) if width and height else "auto",
            })
        return {
            "data": items,
            "model": used_model,
            "request_id": request_id,
            "seed": result.get("seed") if isinstance(result, dict) else None,
            "fal_usage": {
                "uploadSeconds": 0,
                "modelSeconds": round(model_seconds, 3),
                "totalServerSeconds": round(time.monotonic() - started, 3),
                "metrics": status.get("metrics"),
            },
        }

    def _run_candidate_model(self, model, body):
        submission = self.create_fal_task(model, body)
        result, request_id, status = self.fal_wait_result(model, submission)
        return result, request_id, status, model

    def create_image(self, payload, fast_candidate=False):
        candidate_model = getattr(self, "candidate_image_model", "")
        if fast_candidate and self.image_provider == "fal" and not payload.get("images"):
            if candidate_model.endswith("/edit"):
                return self.create_flux_edit(payload)
            return self.create_flux_candidate(payload)
        if self.image_provider == "fal":
            return self.create_flux_edit(payload)
        return self.tokenhub_json(
            "POST",
            "/v1/wand/si-image/generation",
            payload,
            key=self.image_api_key,
            timeout=self.image_timeout,
        )

    def create_chat_completion(self, payload):
        return self.tokenhub_json(
            "POST",
            "/v1/chat/completions",
            payload,
            key=self.text_api_key,
            timeout=self.text_timeout,
        )

    def remember_task(self, task_id, url):
        if len(self.tasks) > 120:
            self.tasks.clear()
        record = self.tasks.get(task_id) or {}
        if url:
            record["url"] = url
        record["saved_at"] = int(time.time())
        self.tasks[task_id] = record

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

    def send_json(self, status, payload, headers=None):
        body = json_bytes(payload)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def fail(self, status, code, message, extra=None):
        payload = {"ok": False, "error": {"code": code, "message": message}}
        if extra:
            payload["error"].update(extra)
        self.send_json(status, payload)

    def read_json(self, max_bytes=MAX_BODY, too_large_message="请求体过大（上限 24MB），请换更小的首帧图片"):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return None
        if length > max_bytes:
            raise ValueError(too_large_message)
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
        if path == "/assets/js/data.js":
            self.serve_content_data()
            return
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
        if path.startswith("/api/admin/"):
            self.handle_admin_post(path)
            return
        if path.startswith("/api/auth/"):
            self.handle_auth_post(path)
            return
        if path == "/api/creation-objects" and not self.handle_creation_object_upload():
            return
        if path.startswith("/api/creations") or path.startswith("/api/creation-history"):
            self.handle_creations_post(path)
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
        if path == "/api/ip-description/random":
            self.handle_random_description()
            return
        if path.startswith("/api/voice/"):
            self.handle_voice_post(path)
            return
        if path in ("/api/holographic/select", "/api/holographic/upload", "/api/holographic/audio"):
            self.handle_holographic_post(path, query)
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
            message = (
                "还没有配置 fal API Key。在 .env 里填入 FAL_KEY，然后重启服务。"
                if srv.video_provider == "fal"
                else "还没有配置 TokenHub API Key。在 .env 里填入 TOKENHUB_API_KEY，然后重启服务。"
            )
            self.fail(503, "missing_key", message)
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
            message = (
                "还没有配置 fal API Key。在 .env 里填入 FAL_KEY，然后重启服务。"
                if srv.image_provider == "fal"
                else "还没有配置生图 Key。在 .env 里填 TOKENHUB_IMAGE_API_KEY（或复用 TOKENHUB_API_KEY），然后重启服务。"
            )
            self.fail(503, "missing_key", message)
            return False
        return True

    def require_description_api(self):
        srv = self.server
        if not srv.video_api:
            self.fail(403, "description_disabled", "随机描述接口在当前启动方式下已关闭，本机请用 start.command。")
            return False
        if not srv.text_enabled:
            self.fail(
                503,
                "missing_key",
                "还没有配置文本模型 Key。在 .env 里填 TOKENHUB_TEXT_API_KEY（或复用 TOKENHUB_IMAGE_API_KEY / TOKENHUB_API_KEY），然后重启服务。",
            )
            return False
        return True

    def require_voice_api(self):
        try:
            self.server.voice_manager.require_enabled()
            return True
        except voice_bridge.VoiceError as exc:
            self.fail(exc.status, exc.code, exc.message)
            return False

    # ---- 登录用户的作品数据库 / 本地对象存储 ----

    def _creation_user(self, require_json=False):
        if not self._require_auth_request(require_json=require_json):
            return None
        try:
            user = self.server.auth.user_for_session(self._auth_session_token())
        except sqlite3.Error:
            self.fail(503, "database_unavailable", "作品数据库暂时不可用，请稍后重试")
            return None
        if not user:
            self.fail(401, "auth_required", "登录后可把创作保存到账号数据库")
            return None
        return user

    def handle_creation_object_upload(self):
        user = self._creation_user(require_json=False)
        if not user:
            return True
        content_type = self.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            self.fail(400, "empty_object", "请选择要上传的文件")
            return True
        if length > 200 * 1024 * 1024:
            self.fail(413, "object_too_large", "单个文件不能超过 200MB")
            return True
        try:
            data = self.rfile.read(length)
            if len(data) != length:
                raise auth.AuthError(400, "incomplete_object", "文件上传不完整，请重试")
            obj = self.server.creations.put_object(user["id"], data, content_type)
            self.send_json(201, {"ok": True, "object": obj})
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except sqlite3.Error:
            self.fail(503, "database_unavailable", "文件索引暂时无法写入，请稍后重试")
        return True

    def _serve_creation_object(self, obj):
        size = obj["size"]
        start, end = 0, size - 1
        partial = False
        range_header = self.headers.get("Range", "")
        match = re.fullmatch(r"bytes=(\d+)-(\d*)", range_header)
        if match:
            start = int(match.group(1))
            end = min(size - 1, int(match.group(2)) if match.group(2) else size - 1)
            if start >= size or end < start:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % size)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            partial = True
        self.send_response(206 if partial else 200)
        self.send_header("Content-Type", obj["contentType"])
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "private, max-age=3600")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'; sandbox")
        if partial:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.end_headers()
        with open(obj["path"], "rb") as handle:
            handle.seek(start)
            remaining = end - start + 1
            while remaining:
                chunk = handle.read(min(1024 * 1024, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    def handle_creation_object_get(self, object_id):
        user = self._creation_user()
        if not user:
            return
        try:
            obj = self.server.creations.get_object(user["id"], object_id)
            self._serve_creation_object(obj)
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except (OSError, sqlite3.Error):
            self.fail(503, "object_unavailable", "文件暂时无法读取，请稍后重试")

    def handle_admin_creation_object_get(self, object_id):
        admin = self._require_admin()
        if not admin:
            return
        try:
            obj = self.server.creations.get_object_any(object_id)
            self._serve_creation_object(obj)
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except (OSError, sqlite3.Error):
            self.fail(503, "object_unavailable", "文件暂时无法读取，请稍后重试")

    def handle_creations_get(self, path, query):
        user = self._creation_user()
        if not user:
            return
        try:
            store = self.server.creations
            if path == "/api/creations":
                self.send_json(200, {"ok": True, "records": store.list_creations(user["id"]), "stats": store.stats(user["id"])})
            elif path == "/api/creation-history":
                self.send_json(200, {"ok": True, "history": store.list_history(user["id"])})
            else:
                self.fail(404, "not_found", "作品接口不存在")
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except sqlite3.Error:
            self.fail(503, "database_unavailable", "作品数据库暂时不可用，请稍后重试")

    def handle_creations_post(self, path):
        user = self._creation_user(require_json=True)
        if not user:
            return
        try:
            payload = self.read_json(max_bytes=2 * 1024 * 1024, too_large_message="作品记录过大，请先上传文件再保存记录")
            if not isinstance(payload, dict):
                raise auth.AuthError(400, "invalid_request", "作品请求内容不完整")
            store = self.server.creations
            if path == "/api/creations/save":
                record = store.upsert_creation(user["id"], payload.get("record"))
                self.send_json(200, {"ok": True, "record": record})
            elif path == "/api/creations/delete":
                removed = store.delete_creation(user["id"], payload.get("id"))
                self.send_json(200, {"ok": True, "removed": removed})
            elif path == "/api/creations/clear":
                self.send_json(200, {"ok": True, "removed": store.clear_creations(user["id"])})
            elif path == "/api/creation-history/view":
                store.add_history(user["id"], payload.get("id"))
                self.send_json(200, {"ok": True, "history": store.list_history(user["id"])})
            elif path == "/api/creation-history/clear":
                store.clear_history(user["id"])
                self.send_json(200, {"ok": True})
            else:
                self.fail(404, "not_found", "作品接口不存在")
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except ValueError as exc:
            self.fail(400, "invalid_request", str(exc))
        except sqlite3.Error:
            self.fail(503, "database_unavailable", "作品数据库暂时不可用，请稍后重试")

    # ---- 本地账号 / 会话 ----

    def _auth_rate_begin(self, action, identifier=None):
        """原子化检查并预留一次尝试，避免并发请求同时绕过限流。"""
        now = time.time()
        if action == "login":
            normalized = identifier.strip().casefold()[:254] if isinstance(identifier, str) else "<invalid>"
            rules = [
                ((self.client_address[0], "login-account", normalized), 10),
                ((self.client_address[0], "login-ip"), 30),
            ]
        else:
            rules = [((self.client_address[0], "register"), 12)]

        with self.server.auth_rate_lock:
            allowed = True
            for key, limit in rules:
                attempts = [stamp for stamp in self.server.auth_rate.get(key, []) if now - stamp < 600]
                self.server.auth_rate[key] = attempts
                if len(attempts) >= limit:
                    allowed = False
            if allowed:
                for key, _ in rules:
                    self.server.auth_rate[key].append(now)
        if not allowed:
            self.fail(429, "too_many_attempts", "尝试次数较多，请 10 分钟后再试")
            return None
        return [key for key, _ in rules]

    def _auth_rate_login_success(self, keys):
        """只清理当前账号，并撤回本次 IP 预留；其他账号的失败记录不受影响。"""
        with self.server.auth_rate_lock:
            for key in keys:
                if key[1] == "login-account":
                    self.server.auth_rate.pop(key, None)
                elif key[1] == "login-ip":
                    attempts = self.server.auth_rate.get(key, [])
                    if attempts:
                        attempts.pop()
                    if attempts:
                        self.server.auth_rate[key] = attempts
                    else:
                        self.server.auth_rate.pop(key, None)

    def _require_auth_request(self, require_json=True):
        origin = self.headers.get("Origin")
        if origin:
            host = self.headers.get("Host", "").strip()
            try:
                origin_host = urllib.parse.urlsplit(origin).netloc
            except ValueError:
                origin_host = ""
            if not host or origin_host.lower() != host.lower():
                self.fail(403, "cross_origin_forbidden", "账号接口只允许同源网页调用")
                return False
        if require_json:
            content_type = self.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
            if content_type != "application/json":
                self.fail(415, "json_required", "账号接口只接受 JSON 请求")
                return False
        return True

    def _auth_session_token(self):
        raw = self.headers.get("Cookie", "")
        jar = http.cookies.SimpleCookie()
        try:
            jar.load(raw)
        except http.cookies.CookieError:
            return None
        morsel = jar.get("moji_session")
        return morsel.value if morsel else None

    def _auth_cookie(self, token="", remember=False, clear=False):
        jar = http.cookies.SimpleCookie()
        jar["moji_session"] = token
        morsel = jar["moji_session"]
        morsel["path"] = "/"
        morsel["httponly"] = True
        morsel["samesite"] = "Lax"
        if clear:
            morsel["max-age"] = 0
            morsel["expires"] = "Thu, 01 Jan 1970 00:00:00 GMT"
        elif remember:
            morsel["max-age"] = auth.SESSION_LONG_SECONDS
        forwarded_proto = self.headers.get("X-Forwarded-Proto", "").split(",", 1)[0].strip().lower()
        if forwarded_proto == "https" or getattr(self.server, "tls_enabled", False):
            morsel["secure"] = True
        return jar.output(header="").strip()

    def _send_authenticated(self, user, remember=False, status=200):
        token, expires_at = self.server.auth.create_session(user["id"], remember=remember)
        self.send_json(
            status,
            {"ok": True, "user": user, "sessionExpiresAt": expires_at},
            headers={"Set-Cookie": self._auth_cookie(token, remember=remember)},
        )

    def handle_auth_post(self, path):
        if path not in ("/api/auth/register", "/api/auth/login", "/api/auth/logout"):
            self.fail(404, "not_found", "账号接口不存在")
            return
        if not self._require_auth_request(require_json=path != "/api/auth/logout"):
            return
        action = path.rsplit("/", 1)[-1]
        rate_keys = None

        try:
            payload = self.read_json(
                max_bytes=16 * 1024,
                too_large_message="账号请求内容过大",
            ) if action != "logout" else None
            if action != "logout" and not isinstance(payload, dict):
                raise auth.AuthError(400, "invalid_request", "请求内容不完整")
            if action in ("login", "register"):
                rate_keys = self._auth_rate_begin(action, payload.get("identifier"))
                if rate_keys is None:
                    return

            if action == "register":
                user = self.server.auth.register(
                    mode=payload.get("mode"),
                    username=payload.get("username"),
                    email=payload.get("email"),
                    password=payload.get("password"),
                    confirm_password=payload.get("confirmPassword"),
                    accepted_terms=payload.get("acceptedTerms"),
                )
                self._send_authenticated(user, remember=False, status=201)
                return

            if action == "login":
                user = self.server.auth.login(payload.get("identifier"), payload.get("password"))
                self._auth_rate_login_success(rate_keys)
                self._send_authenticated(user, remember=payload.get("remember") is True)
                return

            self.server.auth.revoke_session(self._auth_session_token())
            self.send_json(
                200,
                {"ok": True},
                headers={"Set-Cookie": self._auth_cookie(clear=True)},
            )
        except auth.AuthError as exc:
            extra = {"field": exc.field} if exc.field else None
            self.fail(exc.status, exc.code, exc.message, extra=extra)
        except ValueError as exc:
            self.fail(400, "invalid_request", str(exc))
        except sqlite3.Error:
            sys.stderr.write("[1moji] 账号数据库暂时不可用\n")
            self.fail(503, "auth_unavailable", "账号服务暂时不可用，请稍后重试")

    # ---- 管理后台（所有数据接口都要求有效管理员会话） ----

    def _require_admin(self):
        try:
            user = self.server.auth.user_for_session(self._auth_session_token())
        except sqlite3.Error:
            self.fail(503, "auth_unavailable", "账号服务暂时不可用，请稍后重试")
            return None
        if not user:
            self.fail(401, "admin_auth_required", "请先登录管理员账号")
            return None
        if not user.get("isAdmin"):
            self.fail(403, "admin_forbidden", "当前账号没有管理后台权限")
            return None
        return user

    def handle_admin_get(self, path, query):
        if path == "/api/admin/config":
            self.send_json(200, {"ok": True, "features": ["overview", "users", "roles", "status", "logs", "content", "creations"]})
            return
        admin = self._require_admin()
        if not admin:
            return
        try:
            if path == "/api/admin/content":
                self.send_json(200, {"ok": True, **self.server.content.payload()})
                return
            if path == "/api/admin/creations":
                def admin_argument(name, default=""):
                    values = query.get(name)
                    return values[0] if values else default
                records = self.server.creations.admin_list_creations(
                    kind=admin_argument("kind"),
                    query=admin_argument("query"),
                    limit=500,
                )
                self.send_json(200, {
                    "ok": True,
                    "records": records,
                    "stats": self.server.creations.admin_stats(),
                })
                return
            if path == "/api/admin/overview":
                self.send_json(200, {"ok": True, **self.server.auth.admin_overview()})
                return
            if path == "/api/admin/users":
                def argument(name, default=""):
                    values = query.get(name)
                    return values[0] if values else default

                result = self.server.auth.list_users(
                    query=argument("query"),
                    status=argument("status"),
                    role=argument("role"),
                    page=argument("page", "1"),
                    page_size=argument("pageSize", "20"),
                )
                self.send_json(200, {"ok": True, **result})
                return
            self.fail(404, "not_found", "管理接口不存在")
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except sqlite3.Error:
            self.fail(503, "admin_unavailable", "后台数据暂时无法读取，请稍后重试")

    def _creation_image_sources(self, record):
        kind = record.get("kind")
        if kind == "video":
            return [("AI 短片封面", record.get("poster") or record.get("ipImage") or record.get("cover") or record.get("dataUrl"))]
        if kind == "pack":
            found = []
            for item in record.get("items") or []:
                if not isinstance(item, dict):
                    continue
                source = item.get("dataUrl") or item.get("thumb") or item.get("image")
                if source:
                    found.append((item.get("label") or "表情", source))
            if not found:
                found = [("主形象", record.get("ipImage") or record.get("ipOriginal") or record.get("dataUrl"))]
            return found
        return [("主形象", record.get("ipImage") or record.get("ipOriginal") or record.get("dataUrl") or record.get("poster"))]

    def _decode_creation_image(self, source):
        if not isinstance(source, str) or not source:
            raise ValueError("用户作品中没有可上传的图片")
        match = re.fullmatch(r"/api/(?:admin/)?creation-objects/([a-f0-9]{32})", source)
        if match:
            obj = self.server.creations.get_object_any(match.group(1))
            if obj["size"] > content_module.MAX_IMAGE_BYTES:
                raise ValueError("图片超过公开作品 5MB 限制，请先在用户作品里换一张更小的图")
            with open(obj["path"], "rb") as handle:
                raw = handle.read()
            return raw, obj["contentType"]
        if source.startswith("data:image/"):
            raw, content_type = decode_data_url_image(source)
            if len(raw) > content_module.MAX_IMAGE_BYTES:
                raise ValueError("图片超过公开作品 5MB 限制")
            return raw, content_type
        raise ValueError("用户作品图片地址不受支持，无法上传到公开作品")

    def _handle_creation_publish(self, payload, admin):
        try:
            owner_id = int(payload.get("ownerUserId"))
            record_id = payload.get("id")
            if owner_id <= 0 or not isinstance(record_id, str):
                raise auth.AuthError(400, "invalid_creation", "请选择要上传的用户作品")
            item = self.server.creations.get_creation(owner_id, record_id)
            record = item["record"]
            include_children = payload.get("includeChildren", True) is not False
            children = []
            if include_children and item.get("kind") == "ip":
                children = [
                    child for child in self.server.creations.list_creations(owner_id, 1000)
                    if isinstance(child, dict) and child.get("ipId") == record_id
                ]
            ip_sources = []
            seen = set()
            for label, source in self._creation_image_sources(record):
                if source and source not in seen:
                    seen.add(source)
                    ip_sources.append((label, source))
            sticker_sources = []
            for child in children:
                if child.get("kind") != "pack":
                    continue
                for label, source in self._creation_image_sources(child):
                    if source and source not in seen:
                        seen.add(source)
                        sticker_sources.append((label, source))
            if not sticker_sources:
                sticker_sources = ip_sources
            if not ip_sources or not sticker_sources:
                raise auth.AuthError(409, "no_creation_image", "这条用户作品没有可上传的图片素材")
            images = []
            for label, source in sticker_sources[:content_module.MAX_STICKERS_PER_WORK]:
                raw, content_type = self._decode_creation_image(source)
                images.append((label or "表情", ["开心"], (raw, content_type)))
            cover_raw, cover_type = self._decode_creation_image(ip_sources[0][1])
            name = str(record.get("characterName") or record.get("title") or item.get("title") or "用户作品")[:30]
            work = self.server.content.create_user_work(
                admin["id"], name, "用户作品",
                "来自用户的原创 IP 作品", "由管理员从用户作品导入，可在公开作品管理中继续编辑和发布。",
                (cover_raw, cover_type), images,
                {"ownerUserId": owner_id, "recordId": record_id, "kind": item.get("kind")},
            )
            warning = ""
            if item.get("kind") == "video":
                warning = "AI 短片已按封面静帧导入公开作品；当前公开作品支持图片表情素材，原视频仍保留在用户作品中。"
            self.send_json(200, {
                "ok": True,
                "work": work,
                "warning": warning,
                "works": self.server.content.list_works(),
            })
        except ValueError as exc:
            self.fail(400, "bad_creation_image", str(exc))
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except sqlite3.Error:
            self.fail(503, "database_unavailable", "作品数据库暂时不可用，请稍后重试")
        except (OSError, AttributeError):
            self.fail(503, "content_unavailable", "公开作品素材暂时无法写入，请稍后重试")

    def _content_image(self, payload, required=True):
        image = payload.get("image")
        if image is None and not required:
            return None, None
        if not isinstance(image, dict):
            raise auth.AuthError(400, "invalid_image", "请选择要上传的图片")
        try:
            raw, content_type = decode_data_url_image(image.get("dataUrl"))
        except ValueError as exc:
            raise auth.AuthError(400, "invalid_image", str(exc))
        if len(raw) > content_module.MAX_IMAGE_BYTES:
            raise auth.AuthError(400, "invalid_image", "图片不能超过 5MB")
        return raw, content_type

    def _handle_content_post(self, path, payload, admin):
        store = self.server.content
        work_id = payload.get("workId")
        if path == "/api/admin/content/work":
            store.update_work(admin["id"], work_id, payload)
        elif path == "/api/admin/content/work/status":
            store.set_status(admin["id"], work_id, payload.get("status"))
        elif path == "/api/admin/content/work/order":
            store.reorder_works(admin["id"], payload.get("order"))
        elif path == "/api/admin/content/work/cover":
            raw, content_type = self._content_image(payload)
            store.update_cover(admin["id"], work_id, raw, content_type)
        elif path == "/api/admin/content/sticker":
            raw, content_type = self._content_image(payload)
            store.add_sticker(admin["id"], work_id, payload.get("label"), payload.get("moods"), raw, content_type)
        elif path == "/api/admin/content/sticker/update":
            raw, content_type = self._content_image(payload, required=False)
            store.update_sticker(
                admin["id"], work_id, payload.get("stickerKey"), payload.get("label"),
                payload.get("moods"), raw=raw, content_type=content_type,
            )
        elif path == "/api/admin/content/sticker/delete":
            store.delete_sticker(admin["id"], work_id, payload.get("stickerKey"))
        elif path == "/api/admin/content/sticker/order":
            store.reorder_stickers(admin["id"], work_id, payload.get("order"))
        else:
            raise auth.AuthError(404, "not_found", "内容管理接口不存在")
        try:
            result = store.payload()
        except sqlite3.Error:
            # 写事务已经返回并提交，不能把后续读取失败说成“操作没有保存”。
            result = {
                "works": None,
                "refreshRequired": True,
                "warning": "操作已保存，但最新内容暂时无法读取，请刷新后再确认",
            }
        self.send_json(200, {"ok": True, "saved": True, **result})

    def handle_admin_post(self, path):
        allowed = (
            "/api/admin/users/status", "/api/admin/users/role",
            "/api/admin/content/work", "/api/admin/content/work/status",
            "/api/admin/content/work/order", "/api/admin/content/work/cover",
            "/api/admin/content/sticker", "/api/admin/content/sticker/update",
            "/api/admin/content/sticker/delete", "/api/admin/content/sticker/order",
            "/api/admin/creations/publish",
        )
        if path not in allowed:
            self.fail(404, "not_found", "管理接口不存在")
            return
        if not self._require_auth_request(require_json=True):
            return
        admin = self._require_admin()
        if not admin:
            return
        try:
            is_content = path.startswith("/api/admin/content/")
            payload = self.read_json(
                max_bytes=8 * 1024 * 1024 if is_content else 16 * 1024,
                too_large_message="图片或请求内容过大" if is_content else "管理请求内容过大",
            )
            if not isinstance(payload, dict):
                raise auth.AuthError(400, "invalid_request", "请求内容不完整")
            if path == "/api/admin/creations/publish":
                self._handle_creation_publish(payload, admin)
                return
            if is_content:
                self._handle_content_post(path, payload, admin)
                return
            raw_id = payload.get("userId")
            if isinstance(raw_id, bool):
                raise auth.AuthError(400, "invalid_user_id", "用户 ID 不正确")
            if isinstance(raw_id, int):
                target_id = raw_id
            elif isinstance(raw_id, str) and re.fullmatch(r"[1-9][0-9]{0,18}", raw_id.strip()):
                target_id = int(raw_id.strip())
            else:
                raise auth.AuthError(400, "invalid_user_id", "用户 ID 不正确")
            if not 1 <= target_id <= 9223372036854775807:
                raise auth.AuthError(400, "invalid_user_id", "用户 ID 不正确")
            if path.endswith("/status"):
                user = self.server.auth.set_user_status(admin["id"], target_id, payload.get("status"))
            else:
                user = self.server.auth.set_user_role(admin["id"], target_id, payload.get("role"))
            self.send_json(200, {"ok": True, "user": user})
        except auth.AuthError as exc:
            self.fail(exc.status, exc.code, exc.message)
        except ValueError as exc:
            self.fail(400, "invalid_request", str(exc))
        except sqlite3.Error:
            self.fail(503, "admin_unavailable", "操作没有保存，请稍后重试")

    def handle_api_get(self, path, query):
        srv = self.server

        if path == "/api/holographic/current":
            state = read_holographic_state()
            self.send_json(200, {"ok": True, **state})
            return
        media_match = re.fullmatch(r"/api/holographic/media/([a-f0-9]{32}\.(?:mp4|webm))", path)
        if media_match:
            self.serve_holographic_media(media_match.group(1))
            return

        if path == "/api/content/config":
            self.send_json(200, {"ok": True, "dynamicData": True, "uploadFormats": ["png", "jpeg", "webp"], "maxImageBytes": content_module.MAX_IMAGE_BYTES})
            return

        asset_match = re.fullmatch(r"/api/content/assets/([a-f0-9]{32})", path)
        if asset_match:
            self.serve_content_asset(asset_match.group(1))
            return

        if path in ("/api/creations", "/api/creation-history"):
            self.handle_creations_get(path, query)
            return
        object_match = re.fullmatch(r"/api/creation-objects/([a-f0-9]{32})", path)
        if object_match:
            self.handle_creation_object_get(object_match.group(1))
            return

        if path.startswith("/api/admin/"):
            admin_object = re.fullmatch(r"/api/admin/creation-objects/([a-f0-9]{32})", path)
            if admin_object:
                self.handle_admin_creation_object_get(admin_object.group(1))
            else:
                self.handle_admin_get(path, query)
            return

        if path == "/api/auth/config":
            self.send_json(
                200,
                {
                    "ok": True,
                    "registrationMethods": ["username", "email"],
                    "guestMode": True,
                    "emailVerification": False,
                    "password": {"minLength": 8, "maxLength": 64},
                },
            )
            return

        if path == "/api/auth/me":
            try:
                user = srv.auth.user_for_session(self._auth_session_token())
            except sqlite3.Error:
                self.fail(503, "auth_unavailable", "账号服务暂时不可用，请稍后重试")
                return
            self.send_json(200, {"ok": True, "authenticated": bool(user), "user": user})
            return

        if path == "/api/voice/config":
            self.send_json(200, srv.voice_manager.config())
            return

        if path == "/api/ip-description/config":
            self.send_json(
                200,
                {
                    "ok": True,
                    "enabled": bool(srv.text_enabled),
                    "reason": "ok" if srv.text_enabled else ("disabled" if not srv.video_api else "missing_key"),
                    "model": srv.text_model,
                    "limits": {"maxDescription": ip_description.MAX_DESCRIPTION},
                },
            )
            return

        if path == "/api/voice/events":
            if self.require_voice_api():
                self.handle_voice_events(query)
            return

        if path == "/api/image/config":
            self.send_json(
                200,
                {
                    "ok": True,
                    "enabled": bool(srv.image_enabled),
                    "reason": "ok" if srv.image_enabled else ("disabled" if not srv.video_api else "missing_key"),
                    "provider": srv.image_provider,
                    "model": srv.image_model,
                    "candidateModel": getattr(srv, "candidate_image_model", srv.image_model),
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
                    "provider": srv.video_provider,
                    "model": srv.model,
                    "textModel": srv.fal_model if srv.video_provider == "fal" else srv.model,
                    "imageModel": srv.fal_image_model if srv.video_provider == "fal" else srv.model,
                    "baseUrl": srv.base_url,
                    "limits": {
                        "duration": [DURATION_MIN if srv.video_provider == "fal" else 4, DURATION_MAX],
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
            self.fail(502, "upstream_unreachable", "连不上视频服务：%s" % exc)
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

    # ---------- DeepSeek random IP description ----------

    def handle_random_description(self):
        origin = self.headers.get("Origin")
        if origin is not None:
            host = self.headers.get("Host", "").strip()
            try:
                origin_netloc = urllib.parse.urlsplit(origin).netloc
            except ValueError:
                origin_netloc = ""
            if not host or origin_netloc.lower() != host.lower():
                self.close_connection = True
                self.fail(403, "cross_origin_forbidden", "随机描述接口只允许同源网页调用")
                return
        if not self.require_description_api():
            return
        try:
            payload = self.read_json(max_bytes=16 * 1024, too_large_message="随机描述请求体过大")
            result = self.server.description_generator.generate(payload)
        except ValueError as exc:
            self.fail(400, "bad_request", str(exc))
            return
        except ip_description.DescriptionError as exc:
            self.fail(exc.status, exc.code, exc.message)
            return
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
            self.fail(502, "upstream_unreachable", "连不上文本模型服务：%s" % exc)
            return
        self.send_json(200, {"ok": True, **result})

    # ---------- Seeduplex voice bridge ----------

    def handle_voice_events(self, query):
        try:
            session_id = (query.get("session_id") or [""])[0]
            session = self.server.voice_manager.get(session_id)
        except voice_bridge.VoiceError as exc:
            self.fail(exc.status, exc.code, exc.message)
            return

        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache, no-store")
        self.send_header("Connection", "keep-alive")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        disconnected = False
        try:
            self.wfile.write(b"retry: 3000\n\n")
            initial_status = session.current_status_event()
            if initial_status:
                self.wfile.write(b"data: " + json_bytes(initial_status) + b"\n\n")
            self.wfile.flush()
            while True:
                event = session.next_event(timeout=15)
                if event is None:
                    if session.closed:
                        event = {"type": "voice.closed"}
                    else:
                        self.wfile.write(b": ping\n\n")
                        self.wfile.flush()
                        continue
                raw = json_bytes(event)
                self.wfile.write(b"data: " + raw + b"\n\n")
                self.wfile.flush()
                if event.get("type") == "voice.closed":
                    break
        except (BrokenPipeError, ConnectionResetError, OSError):
            disconnected = True
        finally:
            self.close_connection = True
            if disconnected:
                # 浏览器事件流消失后停止上游会话，避免无人接收时继续产生音频费用。
                session.close()

    def handle_voice_post(self, path):
        if path not in (
            "/api/voice/session", "/api/voice/audio", "/api/voice/audio_commit",
            "/api/voice/mute", "/api/voice/unmute",
            "/api/voice/text", "/api/voice/ip_ready", "/api/voice/cancel", "/api/voice/close",
        ):
            self.fail(404, "not_found", "接口不存在")
            return
        origin = self.headers.get("Origin")
        if origin is not None:
            host = self.headers.get("Host", "").strip()
            try:
                origin_netloc = urllib.parse.urlsplit(origin).netloc
            except ValueError:
                origin_netloc = ""
            if not host or origin_netloc.lower() != host.lower():
                # 请求体尚未读取，关闭连接，避免残留 body 被当作下一条请求解析。
                self.close_connection = True
                self.fail(403, "cross_origin_forbidden", "语音接口只允许同源网页调用")
                return
        if not self.require_voice_api():
            return
        try:
            payload = self.read_json(
                max_bytes=voice_bridge.MAX_VOICE_BODY,
                too_large_message="语音请求体过大，请按 20ms 小包发送音频",
            )
            if not isinstance(payload, dict):
                raise voice_bridge.VoiceError(400, "bad_request", "缺少合法 JSON 请求体")
            # 即使浏览器误传，也明确拒绝，密钥只允许来自 DOUBAO_API_KEY 配置。
            if any(key in payload for key in ("apiKey", "api_key", "key", "DOUBAO_API_KEY")):
                raise voice_bridge.VoiceError(400, "browser_key_forbidden", "浏览器请求不能携带 API Key")

            manager = self.server.voice_manager
            if path == "/api/voice/session":
                character = payload.get("character")
                session_id = manager.create(character)
                self.send_json(200, {"ok": True, "session_id": session_id})
                return

            session_id = payload.get("session_id")
            if path == "/api/voice/audio":
                manager.append_audio(session_id, payload.get("audio"))
            elif path == "/api/voice/audio_commit":
                manager.commit_audio(session_id)
            elif path == "/api/voice/mute":
                manager.mute_audio(session_id)
            elif path == "/api/voice/unmute":
                manager.unmute_audio(session_id)
            elif path == "/api/voice/text":
                manager.send_text(session_id, payload.get("text"))
            elif path == "/api/voice/ip_ready":
                if not manager.mark_ip_preview_ready(session_id):
                    raise voice_bridge.VoiceError(409, "preview_not_ready", "IP 主形象尚未就绪，不能进入最终确认")
            elif path == "/api/voice/cancel":
                manager.cancel(session_id)
            elif path == "/api/voice/close":
                manager.close_session(session_id)
            self.send_json(200, {"ok": True})
        except ValueError as exc:
            self.fail(400, "bad_request", str(exc))
        except voice_bridge.VoiceError as exc:
            self.fail(exc.status, exc.code, exc.message)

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

        duration_min = DURATION_MIN if srv.video_provider == "fal" else 4
        try:
            duration = int(payload.get("duration") or duration_min)
        except (TypeError, ValueError):
            duration = duration_min
        duration = max(duration_min, min(DURATION_MAX, duration))

        resolution = str(payload.get("resolution") or "480P").upper()
        if resolution not in RESOLUTIONS:
            resolution = "480P"

        ratio = str(payload.get("ratio") or "1:1")
        if ratio not in RATIOS:
            ratio = "1:1"

        frame = payload.get("firstFrame")
        content = [{"type": "text", "text": prompt}]
        frame_data = None
        if frame:
            if not isinstance(frame, str) or not frame.startswith("data:image/"):
                self.fail(400, "bad_frame", "首帧必须是 PNG / JPG / WebP 的 data URL")
                return
            if len(frame) > MAX_FRAME * 1.4:
                self.fail(400, "frame_too_large", "首帧图片太大，请换小一点的图")
                return
            if srv.video_provider == "fal":
                try:
                    frame_data = decode_data_url_image(frame)
                except ValueError as exc:
                    self.fail(400, "bad_frame", str(exc))
                    return
            elif frame.startswith("data:image/webp"):
                self.fail(400, "bad_frame", "TokenHub 回顾模式只支持 PNG / JPG 首帧")
                return
            content.append(
                {
                    "type": "image_url",
                    "image_url": {"url": frame},
                    "role": "first_frame",
                }
            )

        if srv.busy >= 3:
            self.fail(429, "busy", "本机同时最多提交 3 个视频任务，等一个提交完成再试")
            return

        srv.busy += 1
        stage = "video_submit"
        try:
            if srv.video_provider == "fal":
                stage = "frame_upload"
                upload_started = time.monotonic()
                image_url = srv.fal_upload_image_cached(*frame_data) if frame_data else None
                upload_seconds = time.monotonic() - upload_started
                model = srv.fal_image_model if image_url else srv.fal_model
                body = {
                    "prompt": prompt,
                    "duration": duration,
                    "resolution": resolution,
                    "prompt_expansion_mode": "balanced",
                }
                if image_url:
                    body["image_url"] = image_url
                else:
                    body["aspect_ratio"] = ratio
                stage = "video_submit"
                submit_started = time.monotonic()
                data = srv.create_fal_task(model, body)
                submit_seconds = time.monotonic() - submit_started
                request_id = data.get("request_id")
                if not request_id or not re.match(r"^[A-Za-z0-9._:-]{8,160}$", str(request_id)):
                    self.fail(502, "no_task_id", "fal 没有返回有效的 request_id")
                    return
                request_id = str(request_id)
                task_id = "fal-%s:%s" % ("i2v" if image_url else "t2v", request_id)
                if len(srv.tasks) > 120:
                    srv.tasks.clear()
                srv.tasks[task_id] = {
                    "provider": "fal",
                    "model": model,
                    "duration": duration,
                    "resolution": resolution,
                    "ratio": ratio,
                    "status_url": data.get("status_url"),
                    "response_url": data.get("response_url"),
                    "saved_at": int(time.time()),
                }
                sys.stderr.write(
                    "[1moji] fal submitted request_id=%s model=%s duration=%s resolution=%s upload=%.2fs submit=%.2fs\n"
                    % (request_id, model, duration, resolution, upload_seconds, submit_seconds)
                )
            else:
                model = srv.model
                body = {
                    "model": model,
                    "content": content,
                    "resolution": resolution,
                    "duration": duration,
                    "aigc_watermark": bool(payload.get("watermark")),
                }
                # 图生视频画幅跟随首帧；文生视频必须显式指定 ratio。
                if not frame:
                    body["ratio"] = ratio
                data = srv.create_task(body)
                task_id = data.get("task_id")
                request_id = data.get("request_id")
                if not task_id:
                    self.fail(502, "no_task_id", "TokenHub 没有返回 task_id")
                    return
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
            if stage == "frame_upload":
                self.fail(
                    502,
                    "frame_upload_failed",
                    "首帧上传到 fal 时网络超时或连接中断。此次没有创建视频任务，也未产生视频生成费用；请重试，持续失败时请检查网络或代理。%s" % exc,
                )
            else:
                self.fail(
                    502,
                    "video_submit_failed",
                    "向 fal 提交视频任务时网络异常。为避免重复扣费，系统没有自动重复提交；请先在 fal 控制台确认任务是否已创建，再重试。%s" % exc,
                )
            return
        finally:
            srv.busy -= 1

        self.send_json(
            200,
            {
                "ok": True,
                "taskId": task_id,
                "requestId": request_id,
                "provider": srv.video_provider,
                "model": model,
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
        if payload.get("purpose") == "ip-character":
            # 浏览器只提交正向提示词；固定排除项由后端追加，且不接受客户端覆盖。
            if bool(payload.get("transparent")):
                self.fail(400, "ip_background_conflict", "白底 IP 角色生成不能同时请求透明背景，请改用 ip-cutout 去背")
                return
            try:
                ip_description.validate_image_prompt(prompt)
                prompt = ip_description.append_fixed_negative_prompt(prompt, IMAGE_PROMPT_MAX)
            except ip_description.DescriptionError as exc:
                self.fail(exc.status, exc.code, exc.message)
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
        if payload.get("candidateBatch"):
            body["candidateBatch"] = True

        srv.busy += 1
        try:
            fast_candidate = bool(
                payload.get("purpose") == "ip-character" and not refs and not transparent
            )
            data = srv.create_image(body, fast_candidate=fast_candidate)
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
            self.fail(502, "upstream_unreachable", "连不上生图服务：%s" % exc)
            return
        finally:
            srv.busy -= 1

        items = data.get("data") if isinstance(data, dict) else None
        if not items:
            self.fail(
                502,
                "no_image",
                "生图服务没有返回图片：%s" % json.dumps(data, ensure_ascii=False)[:300],
            )
            return
        item = items[0] or {}
        url = item.get("url")
        if not url:
            self.fail(502, "no_image_url", "生图服务没有返回图片地址，请重试")
            return

        stored_images = []
        for candidate in items:
            candidate_url = candidate.get("url") if isinstance(candidate, dict) else ""
            if not candidate_url:
                continue
            image_id = uuid.uuid4().hex
            fmt = (candidate.get("output_format") or ("png" if transparent else "jpeg")).lower()
            srv.remember_image(image_id, candidate_url, fmt, candidate.get("size"))
            stored_images.append({
                "id": image_id,
                "url": "/api/image/" + image_id + "/file",
                "format": fmt,
                "size": candidate.get("size"),
            })
        if not stored_images:
            self.fail(502, "no_image_url", "生图服务没有返回图片地址，请重试")
            return

        self.send_json(
            200,
            {
                "ok": True,
                "id": stored_images[0]["id"],
                "images": stored_images,
                "provider": srv.image_provider,
                "model": data.get("model") or srv.image_model,
                "size": item.get("size"),
                "format": stored_images[0]["format"],
                "background": item.get("background"),
                "requestId": data.get("request_id"),
                "seed": data.get("seed"),
                "usage": data.get("fal_usage") or data.get("tokenhub_usage"),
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
                self.fail(502, "upstream_unreachable", "连不上视频服务：%s" % exc)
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

    # ---------- dynamic public content / uploaded assets ----------

    def serve_content_data(self):
        try:
            body = (
                b"/* 1moji dynamic public content; generated from SQLite. */\n"
                b"window.MOJI = (function () {\n  return "
                + json_bytes(self.server.content.public_data())
                + b";\n})();\n"
            )
        except sqlite3.Error:
            # 不能回退到包含全部旧作品的静态 data.js，否则已下架内容会重新公开。
            self.fail(503, "content_unavailable", "作品内容暂时无法读取，请稍后重试")
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            return

    def handle_holographic_post(self, path, query):
        if path == "/api/holographic/select":
            try:
                payload = self.read_json(max_bytes=16 * 1024, too_large_message="全息选择参数过大")
            except ValueError as exc:
                self.fail(400, "invalid_request", str(exc))
                return
            if not isinstance(payload, dict):
                self.fail(400, "invalid_request", "缺少选择参数")
                return
            url = str(payload.get("url") or "").strip()
            title = str(payload.get("title") or "全息动图").strip()[:120]
            source = str(payload.get("source") or "").strip()[:30]
            key = str(payload.get("key") or "").strip()[:240]
            if not (url.startswith("/assets/video/") or re.fullmatch(r"/api/holographic/media/[a-f0-9]{32}\.(?:mp4|webm)", url)):
                self.fail(400, "invalid_video_url", "只允许选择站内动图或已上传的全息视频")
                return
            state = read_holographic_state()
            version = int(state.get("version") or 0) + 1
            audio = state.get("audio") if isinstance(state.get("audio"), dict) else {"enabled": True, "volume": 1}
            video = {"url": url, "title": title, "source": source, "key": key, "updatedAt": int(time.time() * 1000), "version": version}
            write_holographic_state({"version": version, "video": video, "audio": audio})
            self.send_json(200, {"ok": True, "video": video})
            return

        if path == "/api/holographic/audio":
            try:
                payload = self.read_json(max_bytes=8 * 1024, too_large_message="声音参数过大")
            except ValueError as exc:
                self.fail(400, "invalid_request", str(exc))
                return
            state = read_holographic_state()
            audio = state.get("audio") if isinstance(state.get("audio"), dict) else {}
            enabled = bool(payload.get("enabled", audio.get("enabled", True))) if isinstance(payload, dict) else True
            try:
                volume = float(payload.get("volume", audio.get("volume", 1))) if isinstance(payload, dict) else 1
            except (TypeError, ValueError):
                volume = 1
            volume = max(0.0, min(1.0, volume))
            state["audio"] = {"enabled": enabled, "volume": volume}
            write_holographic_state(state)
            self.send_json(200, {"ok": True, "audio": state["audio"]})
            return

        if path == "/api/holographic/upload":
            raw_length = int(self.headers.get("Content-Length") or 0)
            if raw_length <= 0:
                self.fail(400, "empty_video", "没有收到视频内容")
                return
            if raw_length > 30 * 1024 * 1024:
                self.fail(413, "video_too_large", "视频不能超过 30MB")
                return
            content_type = (self.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower()
            if content_type not in ("video/mp4", "video/webm", "application/octet-stream"):
                self.fail(415, "unsupported_video", "只支持 MP4 或 WebM 视频")
                return
            ext = "webm" if content_type == "video/webm" else "mp4"
            filename = uuid.uuid4().hex + "." + ext
            os.makedirs(HOLO_DIR, exist_ok=True)
            target = os.path.join(HOLO_DIR, filename)
            try:
                with open(target, "wb") as handle:
                    remaining = raw_length
                    while remaining > 0:
                        chunk = self.rfile.read(min(64 * 1024, remaining))
                        if not chunk:
                            raise OSError("上传中断")
                        handle.write(chunk)
                        remaining -= len(chunk)
            except OSError as exc:
                try:
                    os.remove(target)
                except OSError:
                    pass
                self.fail(500, "upload_failed", "视频保存失败：%s" % exc)
                return
            self.send_json(200, {
                "ok": True,
                "url": "/api/holographic/media/" + filename,
                "title": str((query.get("title") or ["全息动图"])[0])[:120],
            })
            return

        self.fail(404, "not_found", "接口不存在")

    def serve_holographic_media(self, filename):
        target = os.path.join(HOLO_DIR, filename)
        if not os.path.isfile(target):
            self.fail(404, "not_found", "视频不存在")
            return
        size = os.path.getsize(target)
        start, end = 0, size - 1
        status = 200
        range_header = self.headers.get("Range") or ""
        match = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header.strip())
        if match:
            if match.group(1):
                start = int(match.group(1))
            if match.group(2):
                end = int(match.group(2))
            if start >= size:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % size)
                self.end_headers()
                return
            end = min(end, size - 1)
            status = 206
        length = end - start + 1
        self.send_response(status)
        self.send_header("Content-Type", "video/webm" if filename.endswith(".webm") else "video/mp4")
        self.send_header("Content-Length", str(length))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        if status == 206:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.end_headers()
        try:
            with open(target, "rb") as handle:
                handle.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = handle.read(min(64 * 1024, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, OSError):
            return

    def serve_content_asset(self, asset_id):
        asset = self.server.content.asset_path(asset_id)
        if not asset:
            self.fail(404, "asset_not_found", "图片不存在")
            return
        full_path, content_type, _ = asset
        try:
            with open(full_path, "rb") as handle:
                raw = handle.read()
        except OSError:
            self.fail(404, "asset_not_found", "图片不存在")
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        try:
            self.wfile.write(raw)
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
        if parts[0] == "data":
            return os.path.join(ROOT, ".blocked-not-found")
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
        if self.path in ("/api/voice/audio", "/api/voice/audio_commit"):
            return
        if "/api/" in self.path:
            sys.stderr.write("[1moji] %s %s\n" % (verb, self.path))
        elif verb != "GET":
            sys.stderr.write("[1moji] %s %s\n" % (verb, self.path))


def main():
    parser = argparse.ArgumentParser(description="1moji 本地站点 + 账号会话 + AI 服务代理")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--ssl-cert", help="PEM 格式的 TLS 证书路径")
    parser.add_argument("--ssl-key", help="PEM 格式的 TLS 私钥路径")
    parser.add_argument(
        "--no-video-api",
        "--no-ai-api",
        action="store_true",
        dest="no_ai",
        help="关闭所有 AI 接口（公网预览用）",
    )
    args = parser.parse_args()
    if bool(args.ssl_cert) != bool(args.ssl_key):
        parser.error("--ssl-cert 和 --ssl-key 必须一起提供")

    tls_context = None
    if args.ssl_cert:
        tls_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls_context.load_cert_chain(args.ssl_cert, args.ssl_key)

    server = MojiServer((args.bind, args.port), Handler, video_api=not args.no_ai)
    if tls_context is not None:
        try:
            server.socket = tls_context.wrap_socket(server.socket, server_side=True)
            server.tls_enabled = True
        except Exception:
            server.server_close()
            raise
    shown_host = "127.0.0.1" if args.bind in ("", "0.0.0.0") else args.bind
    scheme = "https" if tls_context is not None else "http"
    url = "%s://%s:%d/index.html" % (scheme, shown_host, args.port)

    print("")
    print("  1moji · 本地服务已启动")
    print("  站点：%s" % url)
    if args.bind == "0.0.0.0":
        print("  局域网内其他设备可以用本机 IP:%d 访问" % args.port)
    if not server.video_api:
        print("  AI 接口：已关闭（--no-ai-api）")
    else:
        if server.video_enabled:
            print("  视频生成：已启用 · %s · %s · %s" % (server.video_provider, server.model, server.base_url))
        elif server.video_provider == "fal":
            print("  视频生成：未配置 FAL_KEY（在 .env 填写后重启）")
        else:
            print("  视频生成：未配置 TOKENHUB_API_KEY（在 .env 填写后重启）")
        if server.image_enabled:
            print("  AI 生图：已启用 · %s · %s" % (server.image_provider, server.image_model))
        elif server.image_provider == "fal":
            print("  AI 生图：未配置 FAL_KEY（在 .env 填写后重启）")
        else:
            print("  AI 生图：未配置 API Key（TOKENHUB_IMAGE_API_KEY）")
        if server.text_enabled:
            print("  随机描述：已启用 · %s" % server.text_model)
        else:
            print("  随机描述：未配置 API Key（TOKENHUB_TEXT_API_KEY）")
        if server.voice_manager.enabled:
            print("  实时语音：已启用 · %s · %s" % (server.voice_manager.model, server.voice_manager.voice))
        else:
            print("  实时语音：未配置 API Key（DOUBAO_API_KEY）")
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
