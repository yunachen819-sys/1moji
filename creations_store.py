#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1moji 用户作品、浏览历史与私有媒体对象的本地存储。"""

import hashlib
import json
import math
import os
import re
import sqlite3
import tempfile
import time
import uuid
from contextlib import contextmanager

from auth import AuthError


MAX_RECORD_BYTES = 2 * 1024 * 1024
MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_VIDEO_BYTES = 200 * 1024 * 1024
HISTORY_LIMIT = 12
OBJECT_URL_PREFIX = "/api/creation-objects/"

CREATION_ID_RE = re.compile(r"[A-Za-z0-9._:-]{1,128}\Z", re.ASCII)
HISTORY_ID_RE = re.compile(r"[A-Za-z0-9_-]{1,64}\Z", re.ASCII)
OBJECT_ID_RE = re.compile(r"[0-9a-f]{32}\Z", re.ASCII)
DATA_MEDIA_RE = re.compile(r"data:(?:image|video)/[^;\s]*;base64", re.IGNORECASE)
CONTENT_TYPES = {
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
}


class CreationStore:
    """每个操作使用独立连接；所有多步写入均在同一事务中完成。"""

    def __init__(self, database_path, object_root=None):
        try:
            self.path = os.path.abspath(os.fspath(database_path))
            self.object_root = os.path.realpath(os.path.abspath(os.fspath(
                object_root if object_root is not None
                else os.path.join(os.path.dirname(self.path), "objects")
            )))
        except TypeError as exc:
            raise AuthError(400, "invalid_storage_path", "存储路径格式不正确") from exc
        parent = os.path.dirname(self.path)
        if parent:
            os.makedirs(parent, exist_ok=True)
        os.makedirs(self.object_root, exist_ok=True)
        self._initialize()

    def _connect(self):
        connection = sqlite3.connect(self.path, timeout=8)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA busy_timeout = 8000")
        return connection

    @contextmanager
    def _connection(self, write=False):
        connection = self._connect()
        try:
            if write:
                connection.execute("BEGIN IMMEDIATE")
            yield connection
            if write:
                connection.commit()
        except BaseException:
            if write:
                try:
                    connection.rollback()
                except sqlite3.Error:
                    pass
            raise
        finally:
            connection.close()

    def _initialize(self):
        connection = self._connect()
        try:
            connection.execute("PRAGMA journal_mode = WAL")
            connection.executescript(
                """
                BEGIN IMMEDIATE;
                CREATE TABLE IF NOT EXISTS creations (
                    owner_user_id INTEGER NOT NULL
                        REFERENCES users(id) ON DELETE CASCADE,
                    id TEXT NOT NULL,
                    kind TEXT NOT NULL CHECK (kind IN ('ip', 'pack', 'video')),
                    title TEXT NOT NULL DEFAULT '',
                    record_json TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    updated_at INTEGER NOT NULL,
                    PRIMARY KEY (owner_user_id, id)
                );
                CREATE INDEX IF NOT EXISTS creations_owner_updated_idx
                    ON creations(owner_user_id, updated_at DESC);

                CREATE TABLE IF NOT EXISTS creation_history (
                    owner_user_id INTEGER NOT NULL
                        REFERENCES users(id) ON DELETE CASCADE,
                    id TEXT NOT NULL,
                    viewed_at INTEGER NOT NULL,
                    PRIMARY KEY (owner_user_id, id)
                );
                CREATE INDEX IF NOT EXISTS creation_history_owner_viewed_idx
                    ON creation_history(owner_user_id, viewed_at DESC);

                CREATE TABLE IF NOT EXISTS creation_objects (
                    id TEXT PRIMARY KEY,
                    owner_user_id INTEGER NOT NULL
                        REFERENCES users(id) ON DELETE CASCADE,
                    content_type TEXT NOT NULL,
                    byte_size INTEGER NOT NULL,
                    sha256 TEXT NOT NULL,
                    storage_path TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS creation_objects_owner_idx
                    ON creation_objects(owner_user_id);
                COMMIT;
                """
            )
        except BaseException:
            try:
                connection.rollback()
            except sqlite3.Error:
                pass
            raise
        finally:
            connection.close()

    @staticmethod
    def _user_id(value):
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise AuthError(400, "invalid_user_id", "用户 ID 格式不正确")
        return value

    @staticmethod
    def _require_user(connection, user_id):
        if connection.execute(
            "SELECT 1 FROM users WHERE id = ?", (user_id,)
        ).fetchone() is None:
            raise AuthError(404, "user_not_found", "用户不存在")

    @staticmethod
    def _now():
        return int(time.time() * 1000)

    @staticmethod
    def _creation_id(value):
        if not isinstance(value, str) or CREATION_ID_RE.fullmatch(value) is None:
            raise AuthError(
                400, "invalid_creation_id",
                "作品 ID 需为 1–128 位 ASCII 字母、数字或 ._:-", "id",
            )
        return value

    @staticmethod
    def _history_id(value):
        if not isinstance(value, str) or HISTORY_ID_RE.fullmatch(value) is None:
            raise AuthError(
                400, "invalid_history_id",
                "历史记录 ID 需为 1–64 位字母、数字、下划线或短横线", "id",
            )
        return value

    @staticmethod
    def _object_id(value):
        if not isinstance(value, str) or OBJECT_ID_RE.fullmatch(value) is None:
            raise AuthError(400, "invalid_object_id", "对象 ID 需为 32 位小写十六进制 UUID", "id")
        return value

    @staticmethod
    def _encode_record(record):
        try:
            encoded = json.dumps(
                record, ensure_ascii=False, separators=(",", ":"), allow_nan=False,
            ).encode("utf-8")
        except (TypeError, ValueError, OverflowError, RecursionError) as exc:
            raise AuthError(400, "invalid_record", "作品记录必须是可序列化的 JSON 对象") from exc
        if len(encoded) > MAX_RECORD_BYTES:
            raise AuthError(413, "record_too_large", "作品 JSON 不能超过 2MB")
        return encoded.decode("utf-8")

    @classmethod
    def _walk_strings(cls, value, on_string):
        """迭代遍历，避免用户构造的深层 JSON 触发 Python 递归限制。"""
        stack = [value]
        while stack:
            item = stack.pop()
            if isinstance(item, str):
                on_string(item)
            elif isinstance(item, dict):
                for key, child in item.items():
                    stack.append(key)
                    stack.append(child)
            elif isinstance(item, list):
                stack.extend(item)

    @classmethod
    def _object_references(cls, record):
        references = set()

        def inspect(value):
            if DATA_MEDIA_RE.search(value):
                raise AuthError(
                    400, "embedded_media_forbidden",
                    "图片和视频请先上传，不能在作品 JSON 中保存 base64 data URL",
                )
            if value.startswith(OBJECT_URL_PREFIX):
                object_id = value[len(OBJECT_URL_PREFIX):len(OBJECT_URL_PREFIX) + 32]
                if OBJECT_ID_RE.fullmatch(object_id) is None:
                    raise AuthError(400, "invalid_object_reference", "作品中的对象地址格式不正确")
                references.add(object_id)

        cls._walk_strings(record, inspect)
        return references

    @classmethod
    def _record_references_object(cls, record, object_id):
        expected = OBJECT_URL_PREFIX + object_id
        found = []

        def inspect(value):
            if not found and value.startswith(expected):
                found.append(True)

        cls._walk_strings(record, inspect)
        return bool(found)

    @staticmethod
    def _created_at_for_new_record(record, now):
        value = record.get("createdAt", record.get("created_at"))
        if value is None:
            return now
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise AuthError(400, "invalid_created_at", "创建时间格式不正确")
        if isinstance(value, float) and not math.isfinite(value):
            raise AuthError(400, "invalid_created_at", "创建时间格式不正确")
        value = int(value)
        # 接受历史作品时间，但不接受负数或明显来自未来的时间。
        if value < 0 or value > now + 24 * 60 * 60 * 1000:
            raise AuthError(400, "invalid_created_at", "创建时间不在合理范围内")
        return value

    @staticmethod
    def _with_server_timestamps(record, created_at, updated_at):
        result = dict(record)
        result["createdAt"] = created_at
        result["updatedAt"] = updated_at
        # 同时兼容直接采用数据库字段命名的调用方，不额外污染现有前端记录。
        if "created_at" in result:
            result["created_at"] = created_at
        if "updated_at" in result:
            result["updated_at"] = updated_at
        return result

    @staticmethod
    def _validate_title(record):
        title = record.get("title", "")
        if not isinstance(title, str) or len(title) > 512:
            raise AuthError(400, "invalid_title", "作品标题需为不超过 512 字符的字符串", "title")
        return title

    def _validate_object_rows(self, connection, user_id, references):
        for object_id in sorted(references):
            if connection.execute(
                "SELECT 1 FROM creation_objects WHERE id = ? AND owner_user_id = ?",
                (object_id, user_id),
            ).fetchone() is None:
                raise AuthError(
                    400, "invalid_object_reference",
                    "作品只能引用当前用户已经上传的对象",
                )

    def list_creations(self, user_id, limit=100):
        user_id = self._user_id(user_id)
        if isinstance(limit, bool) or not isinstance(limit, int) or not 0 <= limit <= 1000:
            raise AuthError(400, "invalid_limit", "作品列表数量需为 0–1000 的整数")
        if limit == 0:
            with self._connection() as connection:
                self._require_user(connection, user_id)
            return []
        with self._connection() as connection:
            self._require_user(connection, user_id)
            rows = connection.execute(
                """
                SELECT record_json FROM creations
                WHERE owner_user_id = ?
                ORDER BY updated_at DESC, rowid DESC LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
        return [json.loads(row["record_json"]) for row in rows]

    def get_creation(self, user_id, creation_id):
        user_id = self._user_id(user_id)
        creation_id = self._creation_id(creation_id)
        with self._connection() as connection:
            row = connection.execute(
                "SELECT record_json, title, kind, created_at, updated_at FROM creations WHERE owner_user_id = ? AND id = ?",
                (user_id, creation_id),
            ).fetchone()
        if row is None:
            raise AuthError(404, "creation_not_found", "用户作品不存在")
        record = json.loads(row["record_json"])
        return {
            "id": creation_id,
            "kind": row["kind"],
            "title": row["title"],
            "record": record,
            "createdAt": row["created_at"],
            "updatedAt": row["updated_at"],
        }

    def admin_list_creations(self, kind="", query="", limit=500):
        """管理员视图：跨账号列出创作记录及归属账号。"""
        if isinstance(limit, bool) or not isinstance(limit, int) or not 0 <= limit <= 1000:
            raise AuthError(400, "invalid_limit", "作品列表数量需为 0–1000 的整数")
        kind = str(kind or "").strip().lower()
        if kind not in ("", "ip", "pack", "video"):
            raise AuthError(400, "invalid_kind", "作品类型无效")
        query = str(query or "").strip().casefold()
        with self._connection() as connection:
            rows = connection.execute(
                """
                SELECT c.owner_user_id, c.id, c.kind, c.title, c.record_json,
                       c.created_at, c.updated_at, u.username, u.email, u.role, u.status
                FROM creations c
                JOIN users u ON u.id = c.owner_user_id
                ORDER BY c.updated_at DESC, c.rowid DESC
                """
            ).fetchall()
        result = []
        for row in rows:
            try:
                record = json.loads(row["record_json"])
            except (TypeError, ValueError):
                continue
            if kind and row["kind"] != kind:
                continue
            owner_name = row["username"] or row["email"] or ("用户 %s" % row["owner_user_id"])
            haystack = " %s %s %s" % (owner_name, row["title"], row["id"])
            if query and query not in haystack.casefold():
                continue
            result.append({
                "id": row["id"],
                "kind": row["kind"],
                "title": row["title"],
                "owner": {
                    "id": row["owner_user_id"],
                    "username": row["username"],
                    "email": row["email"],
                    "displayName": owner_name,
                    "isAdmin": row["role"] == "admin",
                    "status": row["status"],
                },
                "record": record,
                "createdAt": row["created_at"],
                "updatedAt": row["updated_at"],
            })
            if len(result) >= limit:
                break
        return result

    def admin_stats(self):
        with self._connection() as connection:
            row = connection.execute(
                """
                SELECT
                    (SELECT COUNT(*) FROM creations) AS creations,
                    (SELECT COUNT(*) FROM creation_objects) AS objects,
                    COALESCE((SELECT SUM(byte_size) FROM creation_objects), 0) AS bytes,
                    (SELECT COUNT(DISTINCT owner_user_id) FROM creations) AS authors
                """
            ).fetchone()
        return {
            "creations": row["creations"],
            "objects": row["objects"],
            "bytes": row["bytes"],
            "authors": row["authors"],
        }

    def upsert_creation(self, user_id, record):
        user_id = self._user_id(user_id)
        if not isinstance(record, dict):
            raise AuthError(400, "invalid_record", "作品记录必须是 JSON 对象")
        creation_id = self._creation_id(record.get("id"))
        kind = record.get("kind")
        if kind not in ("ip", "pack", "video"):
            raise AuthError(400, "invalid_kind", "作品类型只能是 ip、pack 或 video", "kind")

        # 先经 JSON 编解码取得纯 JSON 副本，不修改调用方对象，也不支持自定义对象钩子。
        normalized = json.loads(self._encode_record(record))
        title = self._validate_title(normalized)
        references = self._object_references(normalized)
        now = self._now()

        with self._connection(write=True) as connection:
            self._require_user(connection, user_id)
            self._validate_object_rows(connection, user_id, references)
            existing = connection.execute(
                "SELECT created_at FROM creations WHERE owner_user_id = ? AND id = ?",
                (user_id, creation_id),
            ).fetchone()
            created_at = (
                existing["created_at"] if existing is not None
                else self._created_at_for_new_record(normalized, now)
            )
            stored = self._with_server_timestamps(normalized, created_at, now)
            record_json = self._encode_record(stored)
            connection.execute(
                """
                INSERT INTO creations (
                    owner_user_id, id, kind, title, record_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(owner_user_id, id) DO UPDATE SET
                    kind = excluded.kind,
                    title = excluded.title,
                    record_json = excluded.record_json,
                    updated_at = excluded.updated_at
                """,
                (user_id, creation_id, kind, title, record_json, created_at, now),
            )
        return stored

    def delete_creation(self, user_id, id):
        user_id = self._user_id(user_id)
        creation_id = self._creation_id(id)
        with self._connection(write=True) as connection:
            self._require_user(connection, user_id)
            rows = connection.execute(
                "SELECT id, kind, record_json FROM creations WHERE owner_user_id = ?",
                (user_id,),
            ).fetchall()
            delete_ids = []
            for row in rows:
                linked_pack = False
                if row["kind"] == "pack":
                    try:
                        linked_pack = json.loads(row["record_json"]).get("ipId") == creation_id
                    except (ValueError, AttributeError):
                        pass
                if row["id"] == creation_id or linked_pack:
                    delete_ids.append(creation_id if row["id"] == creation_id else row["id"])
            connection.executemany(
                "DELETE FROM creations WHERE owner_user_id = ? AND id = ?",
                [(user_id, item_id) for item_id in delete_ids],
            )
            return bool(delete_ids)

    def clear_creations(self, user_id):
        user_id = self._user_id(user_id)
        with self._connection(write=True) as connection:
            self._require_user(connection, user_id)
            cursor = connection.execute(
                "DELETE FROM creations WHERE owner_user_id = ?", (user_id,)
            )
            return cursor.rowcount

    def list_history(self, user_id):
        user_id = self._user_id(user_id)
        with self._connection() as connection:
            self._require_user(connection, user_id)
            rows = connection.execute(
                """
                SELECT id, viewed_at FROM creation_history
                WHERE owner_user_id = ?
                ORDER BY viewed_at DESC, rowid DESC LIMIT ?
                """,
                (user_id, HISTORY_LIMIT),
            ).fetchall()
        return [{"id": row["id"], "viewedAt": row["viewed_at"]} for row in rows]

    def add_history(self, user_id, id):
        user_id = self._user_id(user_id)
        history_id = self._history_id(id)
        now = self._now()
        with self._connection(write=True) as connection:
            self._require_user(connection, user_id)
            # DELETE + INSERT 让相同毫秒内的重复浏览也能按最近访问排序。
            connection.execute(
                "DELETE FROM creation_history WHERE owner_user_id = ? AND id = ?",
                (user_id, history_id),
            )
            connection.execute(
                "INSERT INTO creation_history (owner_user_id, id, viewed_at) VALUES (?, ?, ?)",
                (user_id, history_id, now),
            )
            old_rows = connection.execute(
                """
                SELECT id FROM creation_history WHERE owner_user_id = ?
                ORDER BY viewed_at DESC, rowid DESC LIMIT -1 OFFSET ?
                """,
                (user_id, HISTORY_LIMIT),
            ).fetchall()
            connection.executemany(
                "DELETE FROM creation_history WHERE owner_user_id = ? AND id = ?",
                [(user_id, row["id"]) for row in old_rows],
            )
        return {"id": history_id, "viewedAt": now}

    def clear_history(self, user_id):
        user_id = self._user_id(user_id)
        with self._connection(write=True) as connection:
            self._require_user(connection, user_id)
            cursor = connection.execute(
                "DELETE FROM creation_history WHERE owner_user_id = ?", (user_id,)
            )
            return cursor.rowcount

    @staticmethod
    def _validate_object_input(data, content_type):
        if not isinstance(data, bytes):
            raise AuthError(400, "invalid_object", "上传内容必须是 bytes")
        if not isinstance(content_type, str):
            raise AuthError(415, "unsupported_content_type", "不支持的对象 Content-Type")
        content_type = content_type.strip().lower()
        if content_type not in CONTENT_TYPES:
            raise AuthError(
                415, "unsupported_content_type",
                "只支持 PNG、JPEG、WebP、GIF、MP4 和 WebM",
            )
        if not data:
            raise AuthError(400, "empty_object", "不能上传空文件")
        maximum = MAX_IMAGE_BYTES if content_type.startswith("image/") else MAX_VIDEO_BYTES
        if len(data) > maximum:
            raise AuthError(
                413, "object_too_large",
                "图片不能超过 8MB" if maximum == MAX_IMAGE_BYTES else "视频不能超过 200MB",
            )
        valid_magic = {
            "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
            "image/jpeg": data.startswith(b"\xff\xd8\xff"),
            "image/webp": len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP",
            "image/gif": data.startswith((b"GIF87a", b"GIF89a")),
            "video/mp4": len(data) >= 12 and data[4:8] == b"ftyp",
            "video/webm": data.startswith(b"\x1a\x45\xdf\xa3"),
        }
        if not valid_magic[content_type]:
            raise AuthError(400, "invalid_object_magic", "文件内容与声明的格式不一致")
        return content_type

    @staticmethod
    def _insert_object(connection, user_id, object_id, content_type, data, digest, relative_path, now):
        connection.execute(
            """
            INSERT INTO creation_objects (
                id, owner_user_id, content_type, byte_size, sha256, storage_path, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (object_id, user_id, content_type, len(data), digest, relative_path, now),
        )

    def _safe_object_path(self, object_id, storage_path, must_exist=False):
        expected = object_id[:2] + "/" + object_id
        if not isinstance(storage_path, str) or storage_path != expected:
            raise AuthError(409, "unsafe_object_path", "对象存储路径无效")
        root = os.path.realpath(self.object_root)
        full_path = os.path.realpath(os.path.join(root, object_id[:2], object_id))
        try:
            contained = os.path.commonpath((root, full_path)) == root and full_path != root
        except ValueError:
            contained = False
        if not contained:
            raise AuthError(409, "unsafe_object_path", "对象路径超出存储根目录")
        if must_exist and not os.path.isfile(full_path):
            raise AuthError(404, "object_not_found", "对象文件不存在")
        return full_path

    @staticmethod
    def _discard_file(path):
        if path:
            try:
                os.unlink(path)
            except OSError:
                pass

    def put_object(self, user_id, data, content_type):
        user_id = self._user_id(user_id)
        content_type = self._validate_object_input(data, content_type)
        digest = hashlib.sha256(data).hexdigest()
        now = self._now()
        final_path = None
        temp_path = None
        try:
            with self._connection(write=True) as connection:
                self._require_user(connection, user_id)
                for _ in range(8):
                    object_id = uuid.uuid4().hex
                    relative_path = object_id[:2] + "/" + object_id
                    candidate = self._safe_object_path(object_id, relative_path)
                    exists_in_db = connection.execute(
                        "SELECT 1 FROM creation_objects WHERE id = ?", (object_id,)
                    ).fetchone() is not None
                    if exists_in_db or os.path.lexists(candidate):
                        continue
                    os.makedirs(os.path.dirname(candidate), exist_ok=True)
                    descriptor, temp_path = tempfile.mkstemp(
                        prefix="." + object_id + ".", suffix=".tmp",
                        dir=os.path.dirname(candidate),
                    )
                    with os.fdopen(descriptor, "wb") as handle:
                        handle.write(data)
                        handle.flush()
                        os.fsync(handle.fileno())
                    os.replace(temp_path, candidate)
                    temp_path = None
                    final_path = candidate
                    self._insert_object(
                        connection, user_id, object_id, content_type,
                        data, digest, relative_path, now,
                    )
                    return {
                        "id": object_id,
                        "url": OBJECT_URL_PREFIX + object_id,
                        "size": len(data),
                        "contentType": content_type,
                    }
                raise AuthError(409, "object_id_collision", "无法分配对象 ID，请重试")
        except BaseException:
            self._discard_file(final_path)
            raise
        finally:
            self._discard_file(temp_path)

    def get_object(self, user_id, id):
        user_id = self._user_id(user_id)
        object_id = self._object_id(id)
        with self._connection() as connection:
            self._require_user(connection, user_id)
            row = connection.execute(
                "SELECT * FROM creation_objects WHERE id = ? AND owner_user_id = ?",
                (object_id, user_id),
            ).fetchone()
        if row is None:
            raise AuthError(404, "object_not_found", "对象不存在")
        full_path = self._safe_object_path(object_id, row["storage_path"], must_exist=True)
        return {
            "id": object_id,
            "path": full_path,
            "size": row["byte_size"],
            "contentType": row["content_type"],
        }

    def get_object_any(self, id):
        """管理员读取任意用户的对象；路径校验与普通读取一致。"""
        object_id = self._object_id(id)
        with self._connection() as connection:
            row = connection.execute(
                "SELECT * FROM creation_objects WHERE id = ?", (object_id,)
            ).fetchone()
        if row is None:
            raise AuthError(404, "object_not_found", "对象不存在")
        full_path = self._safe_object_path(object_id, row["storage_path"], must_exist=True)
        return {
            "id": object_id,
            "path": full_path,
            "size": row["byte_size"],
            "contentType": row["content_type"],
        }

    def delete_object(self, user_id, id):
        user_id = self._user_id(user_id)
        object_id = self._object_id(id)
        quarantine_path = None
        original_path = None
        try:
            with self._connection(write=True) as connection:
                self._require_user(connection, user_id)
                row = connection.execute(
                    "SELECT storage_path FROM creation_objects WHERE id = ? AND owner_user_id = ?",
                    (object_id, user_id),
                ).fetchone()
                if row is None:
                    return False
                records = connection.execute(
                    "SELECT record_json FROM creations WHERE owner_user_id = ?", (user_id,)
                ).fetchall()
                for record_row in records:
                    try:
                        record = json.loads(record_row["record_json"])
                    except ValueError:
                        continue
                    if self._record_references_object(record, object_id):
                        raise AuthError(409, "object_in_use", "对象仍被作品引用，请先修改或删除作品")

                original_path = self._safe_object_path(object_id, row["storage_path"])
                if os.path.lexists(original_path):
                    quarantine_path = original_path + ".deleting-" + uuid.uuid4().hex
                    os.replace(original_path, quarantine_path)
                connection.execute(
                    "DELETE FROM creation_objects WHERE id = ? AND owner_user_id = ?",
                    (object_id, user_id),
                )
        except BaseException:
            if quarantine_path is not None and original_path is not None:
                try:
                    os.replace(quarantine_path, original_path)
                except OSError:
                    pass
            raise
        self._discard_file(quarantine_path)
        return True

    def stats(self, user_id):
        user_id = self._user_id(user_id)
        with self._connection() as connection:
            self._require_user(connection, user_id)
            row = connection.execute(
                """
                SELECT
                    (SELECT COUNT(*) FROM creations WHERE owner_user_id = ?) AS creations,
                    (SELECT COUNT(*) FROM creation_objects WHERE owner_user_id = ?) AS objects,
                    COALESCE((SELECT SUM(byte_size) FROM creation_objects
                        WHERE owner_user_id = ?), 0) AS bytes
                """,
                (user_id, user_id, user_id),
            ).fetchone()
        return {"creations": row["creations"], "objects": row["objects"], "bytes": row["bytes"]}
