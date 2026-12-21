#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1moji 公开作品 / IP 内容、上下架与图片素材存储。"""

import json
import os
import re
import sqlite3
import time
import uuid

from auth import AuthError


MOODS = ("开心", "无语", "生气", "委屈", "摸鱼", "懵圈")
PRESETS = ["今天不想上班", "收到，马上摆烂", "好耶！", "啊？", "我裂开了", "晚安世界", "先睡为敬", "别惹我"]
QUOTES = {
    "开心": ["好耶，今天也赚到了！", "快乐已经满格。", "这件事我能笑一天。", "收到，立刻开心。"],
    "无语": ["就这？", "你开心就好。", "我选择沉默。", "哦，是吗。"],
    "生气": ["一点就炸。", "别惹我，我今天是地雷。", "气到冒烟。", "我需要冷静三分钟。"],
    "委屈": ["不是我，真的不是我。", "眼泪自己掉下来了。", "可以抱抱我吗。", "我又做错什么了。"],
    "摸鱼": ["先摸五分钟。", "人在工位，心在度假。", "忙，但不知道在忙什么。", "已下线，勿扰。"],
    "懵圈": ["啊？", "等等，我脑子没转过来。", "什么情况。", "我是谁，我在哪。"],
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_STICKERS_PER_WORK = 24
ASSET_URL_PREFIX = "/api/content/assets/"

SEED_WORKS = [
    {
        "id": "maodan", "no": "01", "name": "小毛蛋", "latin": "MAODAN",
        "subtitle": "打工人日常",
        "tagline": "圆滚滚的身体里，装着一整个不想上班的灵魂。",
        "description": "一只软乎乎、圆滚滚、每天只想躺平的小毛蛋。用它替你说出那些不好意思开口的摆烂心声：就这？先睡为敬。",
        "note": "软乎乎 · 摆烂担当", "color": "yellow", "theme": "#F9E5A6",
        "cover": "assets/img/covers/maodan.webp", "avatarKey": "happy",
        "tags": ["软乎乎", "打工人", "摆烂"], "isNew": True,
        "defaults": {"开心": "好耶！", "无语": "就这？", "生气": "炸毛了", "委屈": "破防了", "摸鱼": "先睡为敬", "懵圈": "啊？"},
        "stickers": [
            ("smug", "就这？", ["无语"]), ("cry", "破防了", ["委屈"]),
            ("shocked", "啊？", ["懵圈"]), ("happy", "好耶！", ["开心"]),
            ("flat", "无语", ["无语", "摸鱼"]), ("sleep", "先睡为敬", ["摸鱼"]),
            ("nervous", "慌得一批", ["懵圈", "生气"]), ("angry", "炸毛了", ["生气"]),
        ],
    },
    {
        "id": "mamie", "no": "02", "name": "马咩猪", "latin": "MAMIE",
        "subtitle": "上学日记",
        "tagline": "小马不是独角兽！马咩猪的校园生存日记。",
        "description": "早八、奶茶、写不完的作业和永远睡不够的课间。马咩猪走可爱校园路线，记录每一个学生党都懂的瞬间。",
        "note": "校园 · 干饭担当", "color": "pink", "theme": "#F7D4DC",
        "cover": "assets/img/covers/mamie.webp", "avatarKey": "boba",
        "tags": ["校园", "干饭", "可爱"], "isNew": False,
        "defaults": {"开心": "满分！", "无语": "书山有路", "生气": "作业写不完", "委屈": "困到变形", "摸鱼": "已下线", "懵圈": "早八魂"},
        "stickers": [
            ("hello", "本猪登场", ["开心"]), ("study", "早八魂", ["懵圈"]),
            ("yawn", "困到变形", ["委屈", "摸鱼"]), ("books", "书山有路", ["无语"]),
            ("boba", "奶茶续命", ["开心", "摸鱼"]), ("sleep", "已下线", ["摸鱼"]),
            ("full", "满分！", ["开心"]), ("homework", "作业写不完", ["生气", "无语"]),
        ],
    },
    {
        "id": "potato", "no": "03", "name": "土豆地雷", "latin": "POTATO",
        "subtitle": "炸毛日常",
        "tagline": "一点就炸，但炸完还是会给你比心。",
        "description": "致敬童年游戏里埋在土里的呆萌土豆地雷。看着凶巴巴，其实很好哄；炸完以后，还是会偷偷给你比个心。",
        "note": "游戏 · 炸毛担当", "color": "blue", "theme": "#CBDDF3",
        "cover": "assets/img/covers/potato.webp", "avatarKey": "happy",
        "tags": ["游戏", "炸毛", "反差萌"], "isNew": False,
        "defaults": {"开心": "比心", "无语": "气鼓鼓", "生气": "一点就炸", "委屈": "委屈巴巴", "摸鱼": "蔫了", "懵圈": "吓死宝宝"},
        "stickers": [
            ("angry", "一点就炸", ["生气"]), ("grumpy", "气鼓鼓", ["无语", "生气"]),
            ("blush", "嘿嘿", ["开心"]), ("cry", "委屈巴巴", ["委屈"]),
            ("shocked", "吓死宝宝", ["懵圈"]), ("surprised", "哦？", ["懵圈"]),
            ("happy", "比心", ["开心"]), ("sad", "蔫了", ["委屈", "摸鱼"]),
        ],
    },
]


class ContentStore:
    def __init__(self, database_path):
        self.path = os.path.abspath(database_path)
        self.assets_dir = os.path.join(os.path.dirname(self.path), "content_assets")
        os.makedirs(self.assets_dir, exist_ok=True)
        self._initialize()

    def _connect(self):
        connection = sqlite3.connect(self.path, timeout=8)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection

    def _initialize(self):
        with self._connect() as connection:
            connection.execute("PRAGMA journal_mode = WAL")
            connection.executescript("""
                CREATE TABLE IF NOT EXISTS works (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    subtitle TEXT NOT NULL,
                    tagline TEXT NOT NULL,
                    description TEXT NOT NULL,
                    cover_url TEXT NOT NULL,
                    metadata_json TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'published',
                    sort_order INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS stickers (
                    work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
                    key TEXT NOT NULL,
                    label TEXT NOT NULL,
                    moods_json TEXT NOT NULL,
                    src TEXT NOT NULL,
                    sort_order INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL,
                    PRIMARY KEY (work_id, key)
                );
                CREATE TABLE IF NOT EXISTS content_assets (
                    id TEXT PRIMARY KEY,
                    content_type TEXT NOT NULL,
                    path TEXT NOT NULL,
                    size INTEGER NOT NULL,
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS works_status_order_idx ON works(status, sort_order);
                CREATE INDEX IF NOT EXISTS stickers_work_order_idx ON stickers(work_id, sort_order);
            """)
            connection.execute("BEGIN IMMEDIATE")
            if connection.execute("SELECT COUNT(*) FROM works").fetchone()[0] == 0:
                self._seed(connection)

    def _seed(self, connection):
        now = int(time.time())
        for work_index, work in enumerate(SEED_WORKS):
            metadata = {key: value for key, value in work.items() if key not in (
                "name", "subtitle", "tagline", "description", "cover", "stickers",
            )}
            connection.execute("""
                INSERT INTO works (id, name, subtitle, tagline, description, cover_url,
                    metadata_json, status, sort_order, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)
            """, (
                work["id"], work["name"], work["subtitle"], work["tagline"], work["description"],
                work["cover"], json.dumps(metadata, ensure_ascii=False), work_index, now,
            ))
            for sticker_index, (key, label, moods) in enumerate(work["stickers"]):
                src = "assets/img/stickers/%s/%s.png" % (work["id"], key)
                connection.execute("""
                    INSERT INTO stickers (work_id, key, label, moods_json, src, sort_order, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (work["id"], key, label, json.dumps(moods, ensure_ascii=False), src, sticker_index, now))

    @staticmethod
    def _text(value, field, maximum, required=True):
        if not isinstance(value, str):
            raise AuthError(400, "invalid_content", "%s格式不正确" % field)
        value = value.strip()
        if required and not value:
            raise AuthError(400, "invalid_content", "%s不能为空" % field)
        if len(value) > maximum:
            raise AuthError(400, "invalid_content", "%s不能超过 %d 个字符" % (field, maximum))
        return value

    @staticmethod
    def _moods(value):
        if not isinstance(value, list):
            raise AuthError(400, "invalid_moods", "请选择表情心情")
        result = []
        for mood in value:
            if mood in MOODS and mood not in result:
                result.append(mood)
        if not 1 <= len(result) <= 3:
            raise AuthError(400, "invalid_moods", "每枚表情请选择 1–3 个心情")
        return result

    def _work_row(self, connection, work_id):
        row = connection.execute("SELECT * FROM works WHERE id = ?", (work_id,)).fetchone()
        if row is None:
            raise AuthError(404, "work_not_found", "作品不存在")
        return row

    def _serialize_work(self, connection, row):
        stickers = connection.execute(
            "SELECT * FROM stickers WHERE work_id = ? ORDER BY sort_order, key", (row["id"],)
        ).fetchall()
        metadata = json.loads(row["metadata_json"])
        sticker_items = [{
            "id": sticker["key"], "label": sticker["label"],
            "moods": json.loads(sticker["moods_json"]), "src": sticker["src"],
        } for sticker in stickers]
        avatar_key = metadata.pop("avatarKey", None)
        avatar = next((item["src"] for item in sticker_items if item["id"] == avatar_key), None)
        if not avatar:
            avatar = sticker_items[0]["src"] if sticker_items else row["cover_url"]
        defaults = metadata.pop("defaults", None)
        if not defaults:
            defaults = {}
            for item in sticker_items:
                for mood in item["moods"]:
                    defaults.setdefault(mood, item["label"])
        # 用户导入或后台新增的作品可能没有内置作品的全部展示元数据。
        # 首页渲染依赖这些字段，缺失时必须补默认值，不能让整套作品消失。
        metadata.setdefault("latin", "ORIGINAL")
        metadata.setdefault("note", "原创 IP")
        metadata.setdefault("color", "yellow")
        metadata.setdefault("theme", "#F9E5A6")
        metadata.setdefault("tags", ["原创", "作品"])
        metadata.setdefault("isNew", False)
        character = dict(metadata)
        character.update({
            "id": row["id"], "name": row["name"],
            "no": metadata.get("no") or str(int(row["sort_order"]) + 1).zfill(2),
            "title": "%s · %s" % (row["name"], row["subtitle"]),
            "subtitle": row["subtitle"], "tagline": row["tagline"],
            "description": row["description"], "cover": row["cover_url"], "avatar": avatar,
            "count": len(sticker_items), "stickers": sticker_items, "defaults": defaults,
            "status": row["status"], "sortOrder": row["sort_order"], "updatedAt": row["updated_at"],
        })
        return character

    def list_works(self, published_only=False):
        with self._connect() as connection:
            where = "WHERE status = 'published'" if published_only else ""
            rows = connection.execute(
                "SELECT * FROM works %s ORDER BY sort_order, id" % where
            ).fetchall()
            return [self._serialize_work(connection, row) for row in rows]

    def payload(self):
        works = self.list_works()
        published = [work for work in works if work["status"] == "published"]
        return {
            "works": works,
            "summary": {
                "totalWorks": len(works), "publishedWorks": len(published),
                "totalStickers": sum(work["count"] for work in works),
                "publishedStickers": sum(work["count"] for work in published),
            },
            "generatedAt": int(time.time()),
        }

    def public_data(self):
        works = self.list_works(published_only=True)
        characters = {work["id"]: work for work in works}
        for work in characters.values():
            work.pop("status", None)
            work.pop("sortOrder", None)
            work.pop("updatedAt", None)
            work.pop("source", None)
        clips = []
        maodan = characters.get("maodan")
        if maodan:
            for sticker in maodan["stickers"][:8]:
                clips.append({
                    "title": "%s · %s" % (maodan["name"], sticker["label"]),
                    "tag": "#" + sticker["moods"][0], "sticker": sticker["id"],
                })
        return {
            "characters": characters, "order": [work["id"] for work in works],
            "clips": clips, "moods": list(MOODS), "presets": PRESETS, "quotes": QUOTES,
            "totalStickers": sum(work["count"] for work in works),
        }

    @staticmethod
    def _log(connection, admin_id, work_name, action, detail):
        detail = dict(detail)
        detail["workName"] = work_name
        connection.execute("""
            INSERT INTO admin_logs (admin_user_id, target_user_id, action, detail_json, created_at)
            VALUES (?, NULL, ?, ?, ?)
        """, (admin_id, action, json.dumps(detail, ensure_ascii=False), int(time.time())))

    @staticmethod
    def _touch(connection, work_id):
        connection.execute("UPDATE works SET updated_at = ? WHERE id = ?", (int(time.time()), work_id))

    def create_user_work(self, admin_id, name, subtitle, tagline, description, cover_image, stickers, source=None):
        """把管理员选中的用户作品复制为公开作品管理中的草稿。"""
        name = self._text(name, "作品名称", 30)
        subtitle = self._text(subtitle, "作品副标题", 40)
        tagline = self._text(tagline, "一句话介绍", 120)
        description = self._text(description, "作品介绍", 500)
        if not cover_image:
            raise AuthError(409, "image_required", "用户作品里没有可上传的图片素材")
        stickers = stickers[:MAX_STICKERS_PER_WORK]
        if not stickers:
            raise AuthError(409, "sticker_required", "用户作品里没有可上传的表情图片")
        new_files = []
        try:
            with self._connect() as connection:
                connection.execute("BEGIN IMMEDIATE")
                work_id = "user-" + uuid.uuid4().hex[:16]
                cover_url, cover_file = self._save_asset(connection, *cover_image)
                new_files.append(cover_file)
                sticker_rows = []
                for index, (label, moods, image) in enumerate(stickers):
                    url, file_path = self._save_asset(connection, *image)
                    new_files.append(file_path)
                    sticker_rows.append((work_id, uuid.uuid4().hex[:12],
                                         self._text(label, "表情文案", 20)[:20],
                                         json.dumps(self._moods(moods), ensure_ascii=False),
                                         url, index, int(time.time())))
                sort_order = connection.execute("SELECT COALESCE(MAX(sort_order), -1) + 1 FROM works").fetchone()[0]
                metadata = {
                    "latin": "USER",
                    "note": "用户作品",
                    "source": source or {},
                }
                now = int(time.time())
                connection.execute("""
                    INSERT INTO works (id, name, subtitle, tagline, description, cover_url,
                        metadata_json, status, sort_order, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'unpublished', ?, ?)
                """, (work_id, name, subtitle, tagline, description, cover_url,
                      json.dumps(metadata, ensure_ascii=False), sort_order, now))
                for row in sticker_rows:
                    connection.execute("""
                        INSERT INTO stickers (work_id, key, label, moods_json, src, sort_order, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, row)
                self._log(connection, admin_id, name, "content.work.import_user", {
                    "workId": work_id, "source": source or {},
                })
                result = self._serialize_work(connection, self._work_row(connection, work_id))
        except Exception:
            for path in new_files:
                self._discard_new_file(path)
            raise
        return result

    def update_work(self, admin_id, work_id, values):
        if not isinstance(values, dict):
            raise AuthError(400, "invalid_content", "作品信息不完整")
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            row = self._work_row(connection, work_id)
            fields = {
                "name": self._text(values.get("name", row["name"]), "作品名称", 30),
                "subtitle": self._text(values.get("subtitle", row["subtitle"]), "作品副标题", 40),
                "tagline": self._text(values.get("tagline", row["tagline"]), "一句话介绍", 120),
                "description": self._text(values.get("description", row["description"]), "作品介绍", 500),
            }
            connection.execute("""
                UPDATE works SET name = ?, subtitle = ?, tagline = ?, description = ?, updated_at = ?
                WHERE id = ?
            """, (*fields.values(), int(time.time()), work_id))
            self._log(connection, admin_id, fields["name"], "content.work.update", {"workId": work_id, "fields": list(fields)})
            result = self._serialize_work(connection, self._work_row(connection, work_id))
        return result

    def set_status(self, admin_id, work_id, status):
        if status not in ("published", "unpublished"):
            raise AuthError(400, "invalid_status", "不支持的上下架状态")
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            row = self._work_row(connection, work_id)
            if status == "published":
                if not row["cover_url"]:
                    raise AuthError(409, "cover_required", "上架前请先设置作品封面")
                count = connection.execute("SELECT COUNT(*) FROM stickers WHERE work_id = ?", (work_id,)).fetchone()[0]
                if count < 1:
                    raise AuthError(409, "sticker_required", "上架前请至少保留一枚表情")
            else:
                others = connection.execute(
                    "SELECT COUNT(*) FROM works WHERE status = 'published' AND id != ?", (work_id,)
                ).fetchone()[0]
                if others == 0:
                    raise AuthError(409, "last_work_required", "首页至少需要保留一套上架作品")
            connection.execute("UPDATE works SET status = ?, updated_at = ? WHERE id = ?", (status, int(time.time()), work_id))
            self._log(connection, admin_id, row["name"], "content.work.status", {"workId": work_id, "from": row["status"], "to": status})
            result = self._serialize_work(connection, self._work_row(connection, work_id))
        return result

    def reorder_works(self, admin_id, order):
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            current = [row["id"] for row in connection.execute("SELECT id FROM works ORDER BY sort_order, id")]
            if not isinstance(order, list) or any(not isinstance(item, str) for item in order) or len(order) != len(current) or set(order) != set(current):
                raise AuthError(400, "invalid_order", "作品排序列表不完整")
            for index, work_id in enumerate(order):
                connection.execute("UPDATE works SET sort_order = ? WHERE id = ?", (index, work_id))
            first = self._work_row(connection, order[0])
            self._log(connection, admin_id, first["name"], "content.work.order", {"order": order})

    def reorder_stickers(self, admin_id, work_id, order):
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            work = self._work_row(connection, work_id)
            current = [row["key"] for row in connection.execute(
                "SELECT key FROM stickers WHERE work_id = ? ORDER BY sort_order, key", (work_id,)
            )]
            if not isinstance(order, list) or any(not isinstance(item, str) for item in order) or len(order) != len(current) or set(order) != set(current):
                raise AuthError(400, "invalid_order", "表情排序列表不完整")
            for index, key in enumerate(order):
                connection.execute("UPDATE stickers SET sort_order = ?, updated_at = ? WHERE work_id = ? AND key = ?", (index, int(time.time()), work_id, key))
            self._touch(connection, work_id)
            self._log(connection, admin_id, work["name"], "content.sticker.order", {"workId": work_id, "order": order})

    @staticmethod
    def _check_image(raw, content_type):
        signatures = {
            "image/png": raw.startswith(b"\x89PNG\r\n\x1a\n"),
            "image/jpeg": raw.startswith(b"\xff\xd8\xff"),
            "image/webp": len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP",
        }
        if content_type not in signatures or not raw or len(raw) > MAX_IMAGE_BYTES or not signatures[content_type]:
            raise AuthError(400, "invalid_image", "只支持 5MB 以内的 PNG、JPEG、WebP 图片")

    def _save_asset(self, connection, raw, content_type):
        self._check_image(raw, content_type)
        asset_id = uuid.uuid4().hex
        extension = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp"}[content_type]
        filename = asset_id + extension
        full_path = os.path.join(self.assets_dir, filename)
        try:
            with open(full_path, "xb") as handle:
                handle.write(raw)
            connection.execute(
                "INSERT INTO content_assets (id, content_type, path, size, created_at) VALUES (?, ?, ?, ?, ?)",
                (asset_id, content_type, filename, len(raw), int(time.time())),
            )
        except Exception:
            try:
                os.remove(full_path)
            except OSError:
                pass
            raise
        return ASSET_URL_PREFIX + asset_id, full_path

    def _discard_new_file(self, full_path):
        if full_path:
            try:
                os.remove(full_path)
            except OSError:
                pass

    def _cleanup_old_urls(self, urls):
        for url in set(urls):
            if not isinstance(url, str) or not url.startswith(ASSET_URL_PREFIX):
                continue
            asset_id = url[len(ASSET_URL_PREFIX):]
            if not re.fullmatch(r"[a-f0-9]{32}", asset_id):
                continue
            with self._connect() as connection:
                used = connection.execute(
                    "SELECT COUNT(*) FROM works WHERE cover_url = ?", (url,)
                ).fetchone()[0]
                used += connection.execute(
                    "SELECT COUNT(*) FROM stickers WHERE src = ?", (url,)
                ).fetchone()[0]
                if used:
                    continue
                row = connection.execute("SELECT path FROM content_assets WHERE id = ?", (asset_id,)).fetchone()
                if row:
                    connection.execute("DELETE FROM content_assets WHERE id = ?", (asset_id,))
            if row:
                try:
                    os.remove(os.path.join(self.assets_dir, os.path.basename(row["path"])))
                except OSError:
                    pass

    def _safe_cleanup_old_urls(self, urls):
        # 主事务已提交后，清理失败会留下无引用文件，但不能把成功操作误报为失败。
        # 当前没有定期回收器；这些文件可在后续维护任务中单独清理。
        try:
            self._cleanup_old_urls(urls)
        except sqlite3.Error:
            pass

    def update_cover(self, admin_id, work_id, raw, content_type):
        new_file = None
        old_url = None
        try:
            with self._connect() as connection:
                connection.execute("BEGIN IMMEDIATE")
                row = self._work_row(connection, work_id)
                old_url = row["cover_url"]
                url, new_file = self._save_asset(connection, raw, content_type)
                connection.execute("UPDATE works SET cover_url = ?, updated_at = ? WHERE id = ?", (url, int(time.time()), work_id))
                self._log(connection, admin_id, row["name"], "content.work.cover", {"workId": work_id})
                result = self._serialize_work(connection, self._work_row(connection, work_id))
        except Exception:
            self._discard_new_file(new_file)
            raise
        self._safe_cleanup_old_urls([old_url])
        return result

    def add_sticker(self, admin_id, work_id, label, moods, raw, content_type):
        label = self._text(label, "表情文案", 20)
        moods = self._moods(moods)
        new_file = None
        try:
            with self._connect() as connection:
                connection.execute("BEGIN IMMEDIATE")
                work = self._work_row(connection, work_id)
                count = connection.execute("SELECT COUNT(*) FROM stickers WHERE work_id = ?", (work_id,)).fetchone()[0]
                if count >= MAX_STICKERS_PER_WORK:
                    raise AuthError(409, "sticker_limit", "每套作品最多保留 24 枚表情")
                url, new_file = self._save_asset(connection, raw, content_type)
                key = uuid.uuid4().hex[:12]
                connection.execute("""
                    INSERT INTO stickers (work_id, key, label, moods_json, src, sort_order, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (work_id, key, label, json.dumps(moods, ensure_ascii=False), url, count, int(time.time())))
                self._touch(connection, work_id)
                self._log(connection, admin_id, work["name"], "content.sticker.add", {"workId": work_id, "sticker": key, "label": label})
                result = self._serialize_work(connection, self._work_row(connection, work_id))
        except Exception:
            self._discard_new_file(new_file)
            raise
        return result

    def update_sticker(self, admin_id, work_id, key, label, moods, raw=None, content_type=None):
        label = self._text(label, "表情文案", 20)
        moods = self._moods(moods)
        new_file = None
        old_url = None
        try:
            with self._connect() as connection:
                connection.execute("BEGIN IMMEDIATE")
                work = self._work_row(connection, work_id)
                sticker = connection.execute("SELECT * FROM stickers WHERE work_id = ? AND key = ?", (work_id, key)).fetchone()
                if sticker is None:
                    raise AuthError(404, "sticker_not_found", "表情不存在")
                url = sticker["src"]
                if raw is not None:
                    old_url = url
                    url, new_file = self._save_asset(connection, raw, content_type)
                connection.execute("""
                    UPDATE stickers SET label = ?, moods_json = ?, src = ?, updated_at = ?
                    WHERE work_id = ? AND key = ?
                """, (label, json.dumps(moods, ensure_ascii=False), url, int(time.time()), work_id, key))
                metadata = json.loads(work["metadata_json"])
                defaults = metadata.get("defaults", {})
                old_moods = set(json.loads(sticker["moods_json"]))
                new_moods = set(moods)
                others = connection.execute(
                    "SELECT label, moods_json FROM stickers WHERE work_id = ? AND key != ? ORDER BY sort_order, key",
                    (work_id, key),
                ).fetchall()
                for mood in old_moods - new_moods:
                    if defaults.get(mood) == sticker["label"]:
                        replacement = next((row for row in others if mood in json.loads(row["moods_json"])), None)
                        if replacement:
                            defaults[mood] = replacement["label"]
                        else:
                            defaults.pop(mood, None)
                for mood in old_moods & new_moods:
                    if defaults.get(mood) == sticker["label"]:
                        defaults[mood] = label
                for mood in new_moods:
                    defaults.setdefault(mood, label)
                metadata["defaults"] = defaults
                connection.execute("UPDATE works SET metadata_json = ? WHERE id = ?", (json.dumps(metadata, ensure_ascii=False), work_id))
                self._touch(connection, work_id)
                self._log(connection, admin_id, work["name"], "content.sticker.update", {"workId": work_id, "sticker": key, "label": label})
                result = self._serialize_work(connection, self._work_row(connection, work_id))
        except Exception:
            self._discard_new_file(new_file)
            raise
        self._safe_cleanup_old_urls([old_url])
        return result

    def delete_sticker(self, admin_id, work_id, key):
        with self._connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            work = self._work_row(connection, work_id)
            sticker = connection.execute("SELECT * FROM stickers WHERE work_id = ? AND key = ?", (work_id, key)).fetchone()
            if sticker is None:
                raise AuthError(404, "sticker_not_found", "表情不存在")
            count = connection.execute("SELECT COUNT(*) FROM stickers WHERE work_id = ?", (work_id,)).fetchone()[0]
            if count <= 1:
                raise AuthError(409, "last_sticker_required", "每套作品至少需要保留一枚表情")
            connection.execute("DELETE FROM stickers WHERE work_id = ? AND key = ?", (work_id, key))
            remaining = connection.execute(
                "SELECT key, label, moods_json FROM stickers WHERE work_id = ? ORDER BY sort_order, key", (work_id,)
            ).fetchall()
            for index, row in enumerate(remaining):
                connection.execute("UPDATE stickers SET sort_order = ? WHERE work_id = ? AND key = ?", (index, work_id, row["key"]))
            metadata = json.loads(work["metadata_json"])
            defaults = metadata.get("defaults", {})
            for mood, default_label in list(defaults.items()):
                if default_label == sticker["label"]:
                    replacement = next((row for row in remaining if mood in json.loads(row["moods_json"])), None)
                    if replacement:
                        defaults[mood] = replacement["label"]
                    else:
                        defaults.pop(mood, None)
            metadata["defaults"] = defaults
            connection.execute("UPDATE works SET metadata_json = ? WHERE id = ?", (json.dumps(metadata, ensure_ascii=False), work_id))
            self._touch(connection, work_id)
            self._log(connection, admin_id, work["name"], "content.sticker.delete", {"workId": work_id, "sticker": key, "label": sticker["label"]})
        self._safe_cleanup_old_urls([sticker["src"]])

    def asset_path(self, asset_id):
        if not re.fullmatch(r"[a-f0-9]{32}", asset_id or ""):
            return None
        with self._connect() as connection:
            row = connection.execute("SELECT * FROM content_assets WHERE id = ?", (asset_id,)).fetchone()
        if not row:
            return None
        full_path = os.path.realpath(os.path.join(self.assets_dir, os.path.basename(row["path"])))
        if not full_path.startswith(os.path.realpath(self.assets_dir) + os.sep) or not os.path.isfile(full_path):
            return None
        return full_path, row["content_type"], row["size"]
